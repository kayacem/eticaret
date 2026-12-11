import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog.mjs";
import { featureOn } from "./grow.mjs";
import { maybeNewCustomerFromOrder, onOrder } from "./notify.mjs";
import { addOrder, getOrder, patchOrder } from "./ops.mjs";
import { defaultShareFields, isSharedSlug, normalizeShareFields, normalizeShareSlugs, sharePublic, sharedProducts } from "./share-channel.mjs";
import { applyOrderStatusStock, applyOrderStock, availableOf } from "./stock.mjs";

const OMS = {
  live: "https://oms-external.hepsiburada.com",
  test: "https://oms-external-sit.hepsiburada.com",
};
const LIST = {
  live: "https://listing-external.hepsiburada.com",
  test: "https://listing-external-sit.hepsiburada.com",
};

const HB_STATUS = {
  Opened: "pending",
  Open: "pending",
  PaymentCompleted: "pending",
  AcceptedByMerchant: "packing",
  Accepted: "packing",
  Packaging: "packing",
  InTransit: "shipping",
  Shipped: "shipping",
  Delivered: "complete",
  Cancelled: "cancel",
  Canceled: "cancel",
  Undelivered: "return",
  Returned: "return",
  ClaimCreated: "return",
};

function cfgPath(root) {
  return path.join(root, "data", "hepsiburada.json");
}

function emptyCfg() {
  return {
    enabled: false,
    live: true,
    merchantId: "",
    username: "",
    password: "",
    autoPush: true,
    shareSlugs: null,
    shareFields: defaultShareFields(),
    lastSync: "",
    lastError: "",
    products: {},
    packages: {},
  };
}

export function ensureHepsiburada(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = cfgPath(root);
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(emptyCfg(), null, 2) + "\n");
  return file;
}

export function loadHb(root) {
  ensureHepsiburada(root);
  try {
    return { ...emptyCfg(), ...JSON.parse(fs.readFileSync(cfgPath(root), "utf8")) };
  } catch {
    return emptyCfg();
  }
}

function saveHb(root, cfg) {
  ensureHepsiburada(root);
  fs.writeFileSync(cfgPath(root), JSON.stringify(cfg, null, 2) + "\n");
  return cfg;
}

export function includeHbShare(root, slug) {
  const cfg = loadHb(root);
  if (!slug || !Array.isArray(cfg.shareSlugs)) return cfg;
  if (cfg.shareSlugs.includes(slug)) return cfg;
  cfg.shareSlugs = normalizeShareSlugs([...cfg.shareSlugs, slug]);
  return saveHb(root, cfg);
}

function mask(s) {
  const v = String(s || "");
  if (v.length < 6) return v ? "••••" : "";
  return v.slice(0, 3) + "••••" + v.slice(-2);
}

export function publicHb(root) {
  const c = loadHb(root);
  const on = featureOn(root, "hepsiburada");
  return {
    enabled: !!(c.enabled && on),
    live: c.live !== false,
    merchantId: c.merchantId,
    username: c.username,
    password: c.password ? "••••••••" : "",
    hasKey: !!(c.merchantId && c.username && c.password),
    autoPush: c.autoPush !== false,
    lastSync: c.lastSync || "",
    lastError: c.lastError || "",
    products: c.products || {},
    orderCount: Object.keys(c.packages || {}).length,
    ...sharePublic(c),
  };
}

function ready(root, c = loadHb(root)) {
  return !!(featureOn(root, "hepsiburada") && c.enabled && c.merchantId && c.username && c.password);
}

async function hbFetch(cfg, host, method, pathUrl, body) {
  const auth = Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 20000);
  try {
    const res = await fetch(host + pathUrl, {
      method,
      signal: ac.signal,
      headers: {
        Authorization: `Basic ${auth}`,
        "User-Agent": `${cfg.merchantId} - SelfIntegration`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body != null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text.slice(0, 400) };
    }
    if (!res.ok) {
      const msg = data?.message || data?.Message || data?.title || data?.raw || `HTTP ${res.status}`;
      const err = new Error(String(msg).slice(0, 240));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(t);
  }
}

function oms(cfg) {
  return cfg.live === false ? OMS.test : OMS.live;
}
function listing(cfg) {
  return cfg.live === false ? LIST.test : LIST.live;
}

function skuOf(p) {
  return String(p?.barcode || p?.sku || p?.slug || "")
    .trim()
    .replace(/\s+/g, "")
    .slice(0, 40);
}

function findLocal(catalog, sku, cfg) {
  const keys = [sku].map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
  if (!keys.length) return null;
  const mapped = Object.entries(cfg?.products || {}).find(([, v]) =>
    keys.includes(String(v.sku || v.merchantSku || "").trim().toLowerCase()),
  );
  if (mapped) {
    const hit = catalog.products.find((p) => p.slug === mapped[0]);
    if (hit) return hit;
  }
  return (
    catalog.products.find((p) => {
      const bag = [p.barcode, p.sku, p.slug].map((x) => String(x || "").trim().toLowerCase());
      return keys.some((k) => bag.includes(k));
    }) || null
  );
}

function mapStatus(s) {
  return HB_STATUS[s] || "pending";
}

function counted(status) {
  return status === "pending" || status === "packing" || status === "shipping" || status === "complete";
}

function linesOf(row) {
  const raw = row?.items || row?.orderItems || row?.lines || (row?.merchantSku || row?.sku ? [row] : []);
  return Array.isArray(raw) ? raw : [];
}

export function saveHbSettings(root, body) {
  const prev = loadHb(root);
  const next = {
    ...prev,
    enabled: body.enabled != null ? !!body.enabled : prev.enabled,
    live: body.live != null ? !!body.live : prev.live !== false,
    merchantId: String(body.merchantId ?? prev.merchantId).trim().slice(0, 64),
    username: String(body.username ?? prev.username).trim().slice(0, 80),
    password: String(body.password || "").trim() || prev.password,
    autoPush: body.autoPush != null ? !!body.autoPush : prev.autoPush !== false,
    shareSlugs: body.shareSlugs !== undefined ? normalizeShareSlugs(body.shareSlugs) : prev.shareSlugs ?? null,
    shareFields: body.shareFields ? normalizeShareFields(body.shareFields) : normalizeShareFields(prev.shareFields),
  };
  saveHb(root, next);
  return publicHb(root);
}

export async function testHb(root) {
  const cfg = loadHb(root);
  if (!cfg.merchantId || !cfg.username || !cfg.password) return { ok: false, error: "api" };
  const data = await hbFetch(cfg, oms(cfg), "GET", `/orders/merchantid/${cfg.merchantId}?offset=0&limit=1`);
  cfg.lastError = "";
  saveHb(root, cfg);
  return { ok: true, total: data?.totalCount ?? data?.TotalCount ?? 0 };
}

export async function pushInventory(root, slug) {
  const cfg = loadHb(root);
  if (!ready(root, cfg)) return { ok: false, error: "kapalı" };
  if (!isSharedSlug(cfg, slug)) return { ok: false, error: "secim" };
  const fields = normalizeShareFields(cfg.shareFields);
  if (!fields.stock && !fields.price && !fields.product) return { ok: false, error: "alan" };
  const catalog = loadCatalog(root);
  const p = catalog.products.find((x) => x.slug === slug);
  if (!p) return { ok: false, error: "ürün" };
  const sku = skuOf(cfg.products?.[slug] || {}) || skuOf(p);
  if (!sku) return { ok: false, error: "sku" };
  const qty = Math.max(0, availableOf(root, p.slug).stock | 0);
  const sale = p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
  if (fields.stock) {
    await hbFetch(cfg, listing(cfg), "POST", `/listings/merchantid/${cfg.merchantId}/stock-uploads`, [
      { MerchantSku: sku, AvailableStock: qty },
    ]);
  }
  if (fields.price && sale > 0) {
    try {
      await hbFetch(cfg, listing(cfg), "POST", `/listings/merchantid/${cfg.merchantId}/price-uploads`, [
        { MerchantSku: sku, Price: sale },
      ]);
    } catch {
      /* stok gitti, fiyat endpoint’i satıcıda kapalı olabilir */
    }
  }
  cfg.products = cfg.products || {};
  cfg.products[slug] = {
    ...(cfg.products[slug] || {}),
    sku,
    merchantSku: sku,
    ...(fields.stock ? { qty, stockAt: new Date().toISOString() } : {}),
    ...(fields.price ? { salePrice: sale } : {}),
  };
  saveHb(root, cfg);
  return { ok: true, sku, qty: fields.stock ? qty : cfg.products[slug].qty };
}

export function hbAfterLocalChange(root, slug) {
  const cfg = loadHb(root);
  if (!ready(root, cfg) || cfg.autoPush === false || !slug || !isSharedSlug(cfg, slug)) return;
  const fields = normalizeShareFields(cfg.shareFields);
  if (!fields.stock && !fields.price) return;
  pushInventory(root, slug).catch((e) => {
    const c = loadHb(root);
    c.lastError = e.message;
    saveHb(root, c);
  });
}

function ingestOrder(root, row) {
  const idn = String(row?.orderNumber || row?.id || "");
  if (!idn) return { skip: true };
  const cfg = loadHb(root);
  const catalog = loadCatalog(root);
  const status = mapStatus(row.status || row.orderStatus);
  const localId = `HB-${idn}`;
  const lines = linesOf(row).map((ln) => {
    const sku = ln.merchantSku || ln.MerchantSku || ln.sku || ln.hepsiburadaSku || "";
    const local = findLocal(catalog, sku, cfg);
    return {
      slug: local?.slug || sku || "hb-urun",
      name: ln.productName || ln.name || local?.name || sku,
      qty: Math.max(1, Math.round(Number(ln.quantity || ln.qty || 1))),
      price: Number(ln.price || ln.unitPrice || ln.totalPrice || 0),
      image: local?.images?.[0] || "",
      kind: local?.kind || "",
      barcode: sku,
      lineId: String(ln.id || ln.lineItemId || ln.lineId || ln.Id || "").trim(),
    };
  });
  const total = Number(row.totalPrice || row.orderTotalPrice || lines.reduce((s, i) => s + i.qty * i.price, 0));
  const addr = row.shippingAddress || row.deliveryAddress || row.address || {};
  const name = String(row.customerName || addr.name || addr.fullName || "Hepsiburada").trim();
  const draft = {
    id: localId,
    createdAt: row.orderDate ? new Date(row.orderDate).toISOString() : new Date().toISOString(),
    customer: { name, phone: String(addr.phoneNumber || addr.phone || row.phone || "").replace(/\D/g, "").slice(0, 15), email: "" },
    address: {
      line: String(addr.address || addr.fullAddress || "").slice(0, 160),
      city: String(addr.city || addr.town || "").slice(0, 40),
      zip: String(addr.postalCode || "").slice(0, 12),
    },
    items: lines,
    payment: "Hepsiburada",
    paid: status !== "cancel",
    status,
    total,
    cargo: {
      company: row.cargoCompany || "Hepsiburada",
      tracking: row.barcode || row.trackingNumber || "",
      status: row.status || "",
    },
    note: `Hepsiburada ${idn}`,
    source: "hepsiburada",
    hepsiburada: { orderNumber: idn, status: row.status || "" },
  };
  const prev = getOrder(root, localId);
  const seen = cfg.packages?.[idn] || {};
  if (!prev) {
    const order = addOrder(root, draft);
    if (counted(status)) applyOrderStock(root, order, "sale");
    onOrder(root, order);
    maybeNewCustomerFromOrder(root, order);
    cfg.packages = cfg.packages || {};
    cfg.packages[idn] = {
      orderId: localId,
      status,
      stock: counted(status),
      at: new Date().toISOString(),
      lineIds: lines.map((ln) => ln.lineId).filter(Boolean),
    };
    saveHb(root, cfg);
    for (const ln of lines) if (ln.slug && ln.slug !== "hb-urun") hbAfterLocalChange(root, ln.slug);
    return { created: true, id: localId };
  }
  if (prev.status !== status) {
    const next = patchOrder(root, localId, { status });
    if (next && !next.error) applyOrderStatusStock(root, prev, next);
  }
  cfg.packages = cfg.packages || {};
  cfg.packages[idn] = {
    ...seen,
    orderId: localId,
    status,
    at: new Date().toISOString(),
    lineIds: lines.map((ln) => ln.lineId).filter(Boolean),
  };
  saveHb(root, cfg);
  for (const ln of lines) if (ln.slug && ln.slug !== "hb-urun") hbAfterLocalChange(root, ln.slug);
  return { updated: true, id: localId };
}

function alreadyGone(msg) {
  return /cancel|iptal|already|önceki|onceki/i.test(String(msg || ""));
}

export async function cancelHbOrder(root, order) {
  const cfg = loadHb(root);
  if (!ready(root, cfg)) return { ok: false, skipped: true, error: "kapalı" };
  const orderNumber = String(order.hepsiburada?.orderNumber || "").trim() || String(order.id || "").replace(/^HB-/i, "");
  const ids = [];
  for (const it of order.items || []) {
    const id = String(it.lineId || it.hbLineId || "").trim();
    if (id) ids.push(id);
  }
  if (!ids.length && orderNumber) {
    const stored = cfg.packages?.[orderNumber]?.lineIds;
    if (Array.isArray(stored)) ids.push(...stored.map(String).filter(Boolean));
  }
  if (!ids.length) return { ok: false, error: "kalem" };
  let ok = 0;
  let err = "";
  for (const lineId of ids) {
    try {
      await hbFetch(cfg, oms(cfg), "POST", `/lineitems/merchantid/${cfg.merchantId}/id/${encodeURIComponent(lineId)}/cancelbymerchant`, {
        reasonId: 1,
      });
      ok += 1;
    } catch (e) {
      if (alreadyGone(e.message)) ok += 1;
      else err = e.message;
    }
  }
  if (!ok) {
    cfg.lastError = err || "iptal";
    saveHb(root, cfg);
    return { ok: false, error: err || "iptal" };
  }
  cfg.packages = cfg.packages || {};
  if (cfg.packages[orderNumber]) {
    cfg.packages[orderNumber] = { ...cfg.packages[orderNumber], status: "cancel", cancelledAt: new Date().toISOString() };
  }
  cfg.lastError = "";
  saveHb(root, cfg);
  return { ok: true };
}

function groupRows(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const idn = String(row.orderNumber || row.OrderNumber || row.id || "");
    if (!idn) continue;
    if (!map.has(idn)) map.set(idn, { ...row, orderNumber: idn, items: [] });
    const g = map.get(idn);
    const nested = row.items || row.orderItems;
    if (Array.isArray(nested) && nested.length) g.items.push(...nested);
    else g.items.push(row);
  }
  return [...map.values()];
}

export async function pullHbOrders(root) {
  const cfg = loadHb(root);
  if (!ready(root, cfg)) return { ok: false, error: "kapalı" };
  let offset = 0;
  let created = 0;
  let updated = 0;
  let total = 0;
  while (offset < 200) {
    const data = await hbFetch(cfg, oms(cfg), "GET", `/orders/merchantid/${cfg.merchantId}?offset=${offset}&limit=50`);
    const rows = data?.items || data?.Items || [];
    total = data?.totalCount ?? data?.TotalCount ?? total;
    if (!rows.length) break;
    for (const row of groupRows(rows)) {
      const r = ingestOrder(root, row);
      if (r.created) created += 1;
      else if (r.updated) updated += 1;
    }
    if (rows.length < 50) break;
    offset += 50;
  }
  cfg.lastSync = new Date().toISOString();
  cfg.lastError = "";
  saveHb(root, cfg);
  return { ok: true, created, updated, total, lastSync: cfg.lastSync };
}

export function listHbOrders(root) {
  const cfg = loadHb(root);
  const packs = Object.entries(cfg.packages || {}).map(([orderNumber, v]) => ({
    orderNumber,
    ...v,
    order: getOrder(root, v.orderId) || null,
  }));
  packs.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  return { orders: packs.slice(0, 80), lastSync: cfg.lastSync, lastError: cfg.lastError };
}

export async function pushAllHb(root) {
  const cfg = loadHb(root);
  if (!ready(root, cfg)) return { ok: false, error: "kapalı" };
  const catalog = loadCatalog(root);
  const out = [];
  for (const p of sharedProducts(catalog, cfg)) {
    try {
      out.push({ slug: p.slug, ...(await pushInventory(root, p.slug)) });
    } catch (e) {
      out.push({ slug: p.slug, ok: false, error: e.message });
    }
  }
  return { ok: true, items: out };
}

let pollStarted = false;
export function startHbPoll(root) {
  if (pollStarted) return;
  pollStarted = true;
  const tick = () => {
    if (!ready(root)) return;
    pullHbOrders(root).catch((e) => {
      const c = loadHb(root);
      c.lastError = e.message;
      saveHb(root, c);
    });
  };
  setTimeout(tick, 14000);
  setInterval(tick, 3 * 60 * 1000);
}
