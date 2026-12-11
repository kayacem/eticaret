import fs from "node:fs";
import path from "node:path";
import { loadCatalog, saveCatalog } from "./catalog.mjs";
import { COUNTED } from "./ops.mjs";

export const MODES = ["in_stock", "out", "preorder"];
export const MOVE_TYPES = ["in", "out", "transfer", "sale", "return", "adjust", "count"];

export function stockPath(root) {
  return path.join(root, "data", "inventory.json");
}

function str(v, n = 160) {
  return String(v ?? "").trim().slice(0, n);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function slugId(s, fallback = "id") {
  const v = str(s, 40)
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return v || fallback;
}

function nid(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`;
}

function emptyInv() {
  return {
    warehouses: [
      { id: "ana", name: "Ana depo", city: "Bursa", address: "Nilüfer OSB", active: true },
      { id: "magaza", name: "Mağaza", city: "Bursa", address: "Nilüfer", active: true },
    ],
    suppliers: [
      {
        id: "bio-tedarik",
        name: "Bio Tedarik",
        phone: "0224 000 00 00",
        email: "tedarik@example.com",
        city: "Bursa",
        note: "Sabit yağlar ve taşıyıcılar",
      },
      {
        id: "anadolu-ucucu",
        name: "Anadolu Uçucu",
        phone: "0246 000 00 00",
        email: "ucucu@example.com",
        city: "Isparta",
        note: "Gül, lavanta ve uçucu yağlar",
      },
    ],
    items: {},
    moves: [],
    counts: [],
  };
}

function normalizeWh(w, i = 0) {
  return {
    id: slugId(w?.id || w?.name, `depo-${i + 1}`),
    name: str(w?.name, 80) || `Depo ${i + 1}`,
    city: str(w?.city, 60),
    address: str(w?.address, 160),
    active: w?.active !== false,
  };
}

function normalizeSup(s, i = 0) {
  return {
    id: slugId(s?.id || s?.name, `tedarik-${i + 1}`),
    name: str(s?.name, 80) || `Tedarikçi ${i + 1}`,
    phone: str(s?.phone, 24),
    email: str(s?.email, 80),
    city: str(s?.city, 60),
    note: str(s?.note, 200),
  };
}

export function qtyOf(item) {
  const by = item?.byWh || {};
  return Object.values(by).reduce((s, n) => s + Math.max(0, Math.round(Number(n) || 0)), 0);
}

function defaultWh(inv) {
  const live = (inv.warehouses || []).filter((w) => w.active !== false);
  return live[0]?.id || inv.warehouses[0]?.id || "ana";
}

function writeStock(root, inv) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const copy = {
    warehouses: inv.warehouses || [],
    suppliers: inv.suppliers || [],
    items: inv.items || {},
    moves: (inv.moves || []).slice(0, 500),
    counts: (inv.counts || []).slice(0, 40),
  };
  fs.writeFileSync(stockPath(root), JSON.stringify(copy, null, 2) + "\n");
}

function addQty(item, qty, toId) {
  if (!toId || qty <= 0) return;
  item.byWh = item.byWh || {};
  item.byWh[toId] = Math.max(0, Math.round(item.byWh[toId] || 0)) + qty;
}

function takeQty(item, qty, preferId) {
  item.byWh = item.byWh || {};
  let left = qty;
  const keys = [preferId, ...Object.keys(item.byWh)].filter(Boolean);
  const seen = new Set();
  for (const id of keys) {
    if (seen.has(id) || left <= 0) continue;
    seen.add(id);
    const have = Math.max(0, Math.round(item.byWh[id] || 0));
    const n = Math.min(have, left);
    item.byWh[id] = have - n;
    left -= n;
  }
  return qty - left;
}

function applyAutoMode(item, prevQty) {
  const q = qtyOf(item);
  if (q <= 0 && item.mode === "in_stock") item.mode = "out";
  if ((prevQty ?? 1) <= 0 && q > 0 && item.mode === "out") item.mode = "in_stock";
  return q;
}

function pushCatalog(root, inv, slugs) {
  const set = [...new Set(slugs.filter(Boolean))];
  if (!set.length) return;
  const cat = loadCatalog(root);
  let changed = false;
  for (const slug of set) {
    const p = cat.products.find((x) => x.slug === slug);
    const item = inv.items[slug];
    if (!p || !item) continue;
    const qty = qtyOf(item);
    if (p.stock !== qty || p.stockMode !== item.mode) {
      p.stock = qty;
      p.stockMode = item.mode;
      changed = true;
    }
  }
  if (changed) saveCatalog(root, cat);
}

function moveRow({ type, slug, qty, from = "", to = "", note = "", ref = "", cost = 0 }) {
  return {
    id: nid("m"),
    at: new Date().toISOString(),
    type,
    slug,
    qty: Math.max(0, Math.round(qty)),
    from,
    to,
    note: str(note, 160),
    ref: str(ref, 40),
    cost: Math.max(0, num(cost)),
  };
}

function seedItem(p, inv) {
  const qty = Math.max(0, Math.round(p.stock || 0));
  const a = defaultWh(inv);
  const b = (inv.warehouses || []).map((w) => w.id).find((id) => id !== a);
  const ana = b ? Math.ceil(qty * 0.7) : qty;
  const byWh = { [a]: ana };
  if (b) byWh[b] = qty - ana;
  const price = p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
  const mode = MODES.includes(p.stockMode)
    ? p.stockMode
    : qty <= 0
      ? "out"
      : "in_stock";
  return {
    cost: Math.max(0, Math.round(num(p.cost) || price * 0.42)),
    mode,
    supplierId: p.categoryId === "ucucu" ? "anadolu-ucucu" : "bio-tedarik",
    byWh,
  };
}

function bootstrapItems(inv, catalog, withMoves) {
  const now = new Date().toISOString();
  const a = defaultWh(inv);
  let added = 0;
  for (const p of catalog.products || []) {
    if (inv.items[p.slug]) continue;
    const item = seedItem(p, inv);
    inv.items[p.slug] = item;
    added += 1;
    if (withMoves && qtyOf(item) > 0) {
      inv.moves.push({
        id: nid("m"),
        at: now,
        type: "in",
        slug: p.slug,
        qty: qtyOf(item),
        from: "",
        to: a,
        note: "Açılış bakiyesi",
        ref: "",
        cost: item.cost,
      });
    }
  }
  return added;
}

export function ensureStock(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = stockPath(root);
  if (!fs.existsSync(file)) {
    const inv = emptyInv();
    bootstrapItems(inv, loadCatalog(root), true);
    writeStock(root, inv);
  }
  return file;
}

export function loadStock(root) {
  const file = ensureStock(root);
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const base = emptyInv();
    const inv = {
      warehouses: Array.isArray(raw.warehouses) && raw.warehouses.length ? raw.warehouses.map(normalizeWh) : base.warehouses,
      suppliers: Array.isArray(raw.suppliers) ? raw.suppliers.map(normalizeSup) : base.suppliers,
      items: raw.items && typeof raw.items === "object" ? raw.items : {},
      moves: Array.isArray(raw.moves) ? raw.moves : [],
      counts: Array.isArray(raw.counts) ? raw.counts : [],
    };
    if (bootstrapItems(inv, loadCatalog(root), true)) writeStock(root, inv);
    return inv;
  } catch {
    return emptyInv();
  }
}

function uniqueWh(inv, id, except) {
  let s = slugId(id, "depo");
  if (!inv.warehouses.some((w) => w.id === s && w.id !== except)) return s;
  let i = 2;
  while (inv.warehouses.some((w) => w.id === `${s}-${i}` && w.id !== except)) i += 1;
  return `${s}-${i}`;
}

function uniqueSup(inv, id, except) {
  let s = slugId(id, "tedarik");
  if (!inv.suppliers.some((x) => x.id === s && x.id !== except)) return s;
  let i = 2;
  while (inv.suppliers.some((x) => x.id === `${s}-${i}` && x.id !== except)) i += 1;
  return `${s}-${i}`;
}

export function viewStock(root) {
  const inv = loadStock(root);
  const cat = loadCatalog(root);
  const bySlug = Object.fromEntries(cat.products.map((p) => [p.slug, p]));
  const items = Object.entries(inv.items).map(([slug, raw]) => {
    const p = bySlug[slug];
    const item = {
      cost: Math.max(0, num(raw.cost)),
      mode: MODES.includes(raw.mode) ? raw.mode : "in_stock",
      supplierId: str(raw.supplierId, 40),
      byWh: raw.byWh || {},
    };
    const stock = qtyOf(item);
    const low = p?.low ?? 8;
    return {
      slug,
      name: p?.name || slug,
      sku: p?.sku || "",
      image: p?.images?.[0] || "",
      price: p ? (p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price) : 0,
      low,
      stock,
      alert: stock <= low,
      missing: !p,
      ...item,
      supplier: inv.suppliers.find((s) => s.id === item.supplierId)?.name || "",
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  const alerts = items.filter((i) => i.alert);
  const value = items.reduce((s, i) => s + i.stock * i.cost, 0);
  return {
    warehouses: inv.warehouses,
    suppliers: inv.suppliers,
    items,
    moves: [...inv.moves].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    counts: inv.counts,
    totals: {
      products: items.length,
      units: items.reduce((s, i) => s + i.stock, 0),
      alerts: alerts.length,
      out: items.filter((i) => i.mode === "out" || i.stock <= 0).length,
      preorder: items.filter((i) => i.mode === "preorder").length,
      value,
    },
  };
}

export function stockLevel(root, slug) {
  const inv = loadStock(root);
  const p = loadCatalog(root).products.find((x) => x.slug === slug);
  const item = inv.items[slug];
  const stock = item ? qtyOf(item) : p?.stock || 0;
  const low = p?.low ?? 8;
  return {
    slug,
    name: p?.name || slug,
    image: p?.images?.[0] || "",
    stock,
    low,
    alert: stock <= low,
  };
}

export function availableOf(root, slug) {
  const inv = loadStock(root);
  const item = inv.items[slug];
  if (!item) {
    const p = loadCatalog(root).products.find((x) => x.slug === slug);
    return { stock: p?.stock || 0, mode: p?.stockMode || "in_stock" };
  }
  return { stock: qtyOf(item), mode: item.mode || "in_stock" };
}

export function moveStock(root, body) {
  const type = MOVE_TYPES.includes(body?.type) ? body.type : "";
  if (!type || type === "sale" || type === "return") return { error: "type" };
  const slug = str(body?.slug, 64);
  const qty = Math.max(1, Math.round(num(body?.qty)));
  const inv = loadStock(root);
  const item = inv.items[slug];
  if (!item) return { error: "product" };
  const prevQty = qtyOf(item);
  const from = str(body?.from, 40);
  const to = str(body?.to, 40);
  const def = defaultWh(inv);
  const note = str(body?.note, 160);
  if (typeof body?.cost === "number" && body.cost >= 0) item.cost = Math.round(body.cost);

  if (type === "in") {
    const dest = to || def;
    if (!inv.warehouses.some((w) => w.id === dest)) return { error: "warehouse" };
    addQty(item, qty, dest);
    inv.moves.unshift(moveRow({ type, slug, qty, to: dest, note: note || "Stok girişi", cost: item.cost }));
  } else if (type === "out" || type === "adjust") {
    const src = from || def;
    if (type === "out") {
      const have = Math.max(0, Math.round(item.byWh?.[src] || 0));
      if (have < qty) return { error: "stock" };
      item.byWh[src] = have - qty;
      inv.moves.unshift(moveRow({ type: "out", slug, qty, from: src, note: note || "Stok çıkışı", cost: item.cost }));
    } else {
      const signed = num(body?.qty);
      const n = Math.round(Math.abs(signed)) || qty;
      if (signed < 0) {
        const taken = takeQty(item, n, src);
        if (taken < n) return { error: "stock" };
        inv.moves.unshift(moveRow({ type: "adjust", slug, qty: n, from: src, note: note || "Düzeltme", cost: item.cost }));
      } else {
        addQty(item, n, to || src || def);
        inv.moves.unshift(moveRow({ type: "adjust", slug, qty: n, to: to || src || def, note: note || "Düzeltme", cost: item.cost }));
      }
    }
  } else if (type === "transfer") {
    if (!from || !to || from === to) return { error: "same" };
    if (!inv.warehouses.some((w) => w.id === from) || !inv.warehouses.some((w) => w.id === to)) {
      return { error: "warehouse" };
    }
    const have = Math.max(0, Math.round(item.byWh?.[from] || 0));
    if (have < qty) return { error: "stock" };
    item.byWh[from] = have - qty;
    addQty(item, qty, to);
    inv.moves.unshift(moveRow({ type, slug, qty, from, to, note: note || "Depo transferi", cost: item.cost }));
  } else if (type === "count") {
    return { error: "type" };
  }

  if (body?.mode && MODES.includes(body.mode)) item.mode = body.mode;
  if (body?.supplierId) item.supplierId = str(body.supplierId, 40);
  applyAutoMode(item, prevQty);
  writeStock(root, inv);
  pushCatalog(root, inv, [slug]);
  return { ok: true, item: { slug, ...item, stock: qtyOf(item) } };
}

export function patchStockItem(root, slug, patch) {
  const inv = loadStock(root);
  const item = inv.items[slug];
  if (!item) return null;
  if (typeof patch.cost === "number") item.cost = Math.max(0, Math.round(patch.cost));
  if (MODES.includes(patch.mode)) item.mode = patch.mode;
  if (patch.supplierId !== undefined) item.supplierId = str(patch.supplierId, 40);
  writeStock(root, inv);
  pushCatalog(root, inv, [slug]);
  if (typeof patch.low === "number") {
    const cat = loadCatalog(root);
    const p = cat.products.find((x) => x.slug === slug);
    if (p) {
      p.low = Math.max(0, Math.round(patch.low));
      saveCatalog(root, cat);
    }
  }
  return { slug, ...item, stock: qtyOf(item) };
}

export function upsertWarehouse(root, body, oldId) {
  const inv = loadStock(root);
  const except = oldId || body?.id;
  const prev = inv.warehouses.find((w) => w.id === except);
  const draft = normalizeWh({ ...prev, ...body, id: body?.id || prev?.id || body?.name });
  if (!draft.name) return { error: "name" };
  draft.id = uniqueWh(inv, draft.id, except);
  if (except && except !== draft.id) {
    for (const item of Object.values(inv.items)) {
      if (item.byWh && item.byWh[except] != null) {
        item.byWh[draft.id] = (item.byWh[draft.id] || 0) + item.byWh[except];
        delete item.byWh[except];
      }
    }
    for (const m of inv.moves) {
      if (m.from === except) m.from = draft.id;
      if (m.to === except) m.to = draft.id;
    }
  }
  inv.warehouses = inv.warehouses.filter((w) => w.id !== except);
  inv.warehouses.push(draft);
  writeStock(root, inv);
  return { warehouse: draft };
}

export function deleteWarehouse(root, id) {
  const inv = loadStock(root);
  if (inv.warehouses.length <= 1) return { error: "last" };
  const used = Object.values(inv.items).some((item) => Math.round(item.byWh?.[id] || 0) > 0);
  if (used) return { error: "stock" };
  const n = inv.warehouses.length;
  inv.warehouses = inv.warehouses.filter((w) => w.id !== id);
  if (inv.warehouses.length === n) return { error: "missing" };
  writeStock(root, inv);
  return { ok: true };
}

export function upsertSupplier(root, body, oldId) {
  const inv = loadStock(root);
  const except = oldId || body?.id;
  const prev = inv.suppliers.find((s) => s.id === except);
  const draft = normalizeSup({ ...prev, ...body, id: body?.id || prev?.id || body?.name });
  if (!draft.name) return { error: "name" };
  draft.id = uniqueSup(inv, draft.id, except);
  if (except && except !== draft.id) {
    for (const item of Object.values(inv.items)) {
      if (item.supplierId === except) item.supplierId = draft.id;
    }
  }
  inv.suppliers = inv.suppliers.filter((s) => s.id !== except);
  inv.suppliers.push(draft);
  writeStock(root, inv);
  return { supplier: draft };
}

export function deleteSupplier(root, id) {
  const inv = loadStock(root);
  const n = inv.suppliers.length;
  inv.suppliers = inv.suppliers.filter((s) => s.id !== id);
  if (inv.suppliers.length === n) return { error: "missing" };
  for (const item of Object.values(inv.items)) {
    if (item.supplierId === id) item.supplierId = "";
  }
  writeStock(root, inv);
  return { ok: true };
}

export function startCount(root, warehouseId) {
  const inv = loadStock(root);
  const wh = inv.warehouses.find((w) => w.id === warehouseId);
  if (!wh) return { error: "warehouse" };
  const lines = Object.entries(inv.items).map(([slug, item]) => {
    const expected = Math.max(0, Math.round(item.byWh?.[warehouseId] || 0));
    return { slug, expected, counted: expected };
  });
  const count = {
    id: nid("c"),
    at: new Date().toISOString(),
    warehouseId,
    status: "open",
    lines,
  };
  inv.counts.unshift(count);
  writeStock(root, inv);
  return { count };
}

export function finishCount(root, id, lines) {
  const inv = loadStock(root);
  const c = inv.counts.find((x) => x.id === id);
  if (!c) return { error: "missing" };
  if (c.status === "done") return { error: "done" };
  const nextLines = Array.isArray(lines) ? lines : c.lines;
  c.lines = nextLines.map((l) => ({
    slug: str(l.slug, 64),
    expected: Math.max(0, Math.round(num(l.expected))),
    counted: Math.max(0, Math.round(num(l.counted))),
  }));
  c.status = "done";
  c.closedAt = new Date().toISOString();
  const slugs = [];
  for (const line of c.lines) {
    const item = inv.items[line.slug];
    if (!item) continue;
    const prevQty = qtyOf(item);
    const expected = Math.max(0, Math.round(item.byWh?.[c.warehouseId] || 0));
    const counted = line.counted;
    const diff = counted - expected;
    if (diff === 0) continue;
    item.byWh = item.byWh || {};
    item.byWh[c.warehouseId] = counted;
    applyAutoMode(item, prevQty);
    inv.moves.unshift(
      moveRow({
        type: "count",
        slug: line.slug,
        qty: Math.abs(diff),
        from: diff < 0 ? c.warehouseId : "",
        to: diff > 0 ? c.warehouseId : "",
        note: `Sayım farkı ${diff > 0 ? "+" : ""}${diff}`,
        ref: c.id,
        cost: item.cost,
      }),
    );
    slugs.push(line.slug);
  }
  writeStock(root, inv);
  pushCatalog(root, inv, slugs);
  return { count: c };
}

export function applyOrderStock(root, order, kind) {
  const inv = loadStock(root);
  const def = defaultWh(inv);
  const slugs = [];
  for (const it of order.items || []) {
    const slug = str(it.slug, 64);
    if (!slug) continue;
    if (!inv.items[slug]) {
      const p = loadCatalog(root).products.find((x) => x.slug === slug);
      if (!p) continue;
      inv.items[slug] = seedItem(p, inv);
    }
    const item = inv.items[slug];
    const prevQty = qtyOf(item);
    const qty = Math.max(1, Math.round(num(it.qty) || 1));
    if (kind === "sale") {
      takeQty(item, qty, def);
      inv.moves.unshift(
        moveRow({
          type: "sale",
          slug,
          qty,
          from: def,
          note: `Sipariş ${order.id}`,
          ref: order.id,
          cost: item.cost,
        }),
      );
    } else {
      addQty(item, qty, def);
      inv.moves.unshift(
        moveRow({
          type: "return",
          slug,
          qty,
          to: def,
          note: `Sipariş ${order.id}`,
          ref: order.id,
          cost: item.cost,
        }),
      );
    }
    applyAutoMode(item, prevQty);
    slugs.push(slug);
  }
  writeStock(root, inv);
  pushCatalog(root, inv, slugs);
  return slugs;
}

export function applyOrderStatusStock(root, prev, next) {
  if (!next) return { kind: "none", slugs: [], lines: [] };
  const was = COUNTED.has(prev?.status);
  const now = COUNTED.has(next.status);
  if (was === now) return { kind: "none", slugs: [], lines: [] };
  const kind = !was && now ? "sale" : "return";
  const before = {};
  const qtyBy = {};
  const nameBy = {};
  for (const it of next.items || []) {
    const slug = String(it.slug || "").trim();
    if (!slug) continue;
    if (!(slug in before)) before[slug] = availableOf(root, slug).stock | 0;
    qtyBy[slug] = (qtyBy[slug] || 0) + Math.max(1, Math.round(Number(it.qty) || 1));
    if (!nameBy[slug]) nameBy[slug] = String(it.name || slug).slice(0, 80);
  }
  const slugs = [...new Set(applyOrderStock(root, next, kind))];
  const lines = slugs.map((slug) => ({
    slug,
    name: nameBy[slug] || slug,
    qty: qtyBy[slug] || 0,
    from: before[slug] ?? 0,
    to: availableOf(root, slug).stock | 0,
  }));
  return { kind, slugs, lines };
}

export function syncProductInventory(root, product, oldSlug) {
  if (!product?.slug) return;
  const inv = loadStock(root);
  const slug = product.slug;
  if (oldSlug && oldSlug !== slug && inv.items[oldSlug]) {
    inv.items[slug] = inv.items[oldSlug];
    delete inv.items[oldSlug];
    for (const m of inv.moves) if (m.slug === oldSlug) m.slug = slug;
    for (const c of inv.counts) {
      for (const l of c.lines || []) if (l.slug === oldSlug) l.slug = slug;
    }
  }
  const def = defaultWh(inv);
  if (!inv.items[slug]) {
    inv.items[slug] = seedItem(product, inv);
    writeStock(root, inv);
    pushCatalog(root, inv, [slug]);
    return;
  }
  const item = inv.items[slug];
  const have = qtyOf(item);
  if (MODES.includes(product.stockMode)) item.mode = product.stockMode;
  const want = Math.max(0, Math.round(num(product.stock)));
  if (want !== have) {
    const diff = want - have;
    if (diff > 0) addQty(item, diff, def);
    else {
      const taken = takeQty(item, -diff, def);
      if (taken < -diff) {
        item.byWh[def] = Math.max(0, Math.round(item.byWh[def] || 0) + (want - qtyOf(item)));
      }
    }
    inv.moves.unshift(
      moveRow({
        type: "adjust",
        slug,
        qty: Math.abs(want - have),
        to: diff > 0 ? def : "",
        from: diff < 0 ? def : "",
        note: "Ürün kartından düzeltme",
        cost: item.cost,
      }),
    );
  }
  applyAutoMode(item, have);
  writeStock(root, inv);
  pushCatalog(root, inv, [slug]);
}

export function removeStockItem(root, slug) {
  const inv = loadStock(root);
  if (!inv.items[slug]) return false;
  delete inv.items[slug];
  writeStock(root, inv);
  return true;
}
