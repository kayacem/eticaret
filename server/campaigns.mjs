import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "./catalog.mjs";
import { featureOn } from "./grow.mjs";
import { availableOf } from "./stock.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const TYPES = ["percent", "fixed", "product", "category", "free_ship", "first", "bulk", "gift"];

export function campaignsPath(root) {
  return path.join(root, "data", "campaigns.json");
}

export function ensureCampaigns(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = campaignsPath(root);
  if (!fs.existsSync(file)) {
    const seed = path.join(DIR, "seed-campaigns.json");
    if (process.env.SEED_MODE === "empty" || !fs.existsSync(seed)) {
      fs.writeFileSync(file, JSON.stringify({ campaigns: [] }, null, 2) + "\n");
    } else {
      fs.copyFileSync(seed, file);
    }
  }
  return file;
}

function str(v, n = 80) {
  return String(v ?? "").trim().slice(0, n);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function codeOf(s) {
  return str(s, 24)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function emptyCampaign() {
  return {
    code: "",
    title: "",
    type: "percent",
    valueKind: "percent",
    value: 10,
    minCart: 0,
    productSlugs: [],
    categoryIds: [],
    start: "",
    end: "",
    limit: 0,
    used: 0,
    sales: 0,
    active: true,
    firstOrder: false,
    autoApply: false,
    tiers: [
      { qty: 2, value: 10 },
      { qty: 3, value: 15 },
    ],
  };
}

function normalizeTiers(raw) {
  const rows = Array.isArray(raw) ? raw : [];
  const out = [];
  for (const t of rows) {
    const qty = Math.max(2, Math.round(num(t?.qty) || 0));
    const value = Math.max(1, Math.min(90, num(t?.value)));
    if (!qty || !value) continue;
    out.push({ qty, value });
  }
  out.sort((a, b) => a.qty - b.qty);
  const uniq = [];
  for (const t of out) {
    if (uniq.some((x) => x.qty === t.qty)) continue;
    uniq.push(t);
  }
  return uniq.slice(0, 8);
}

export function normalizeCampaign(c) {
  const base = emptyCampaign();
  const type = TYPES.includes(c?.type) ? c.type : "percent";
  const valueKind = c?.valueKind === "fixed" || type === "fixed" ? "fixed" : "percent";
  return {
    ...base,
    ...c,
    code: codeOf(c?.code),
    title: str(c?.title, 80),
    type,
    valueKind: type === "free_ship" ? "percent" : valueKind,
    value: Math.max(0, num(c?.value)),
    minCart: Math.max(0, num(c?.minCart)),
    productSlugs: Array.isArray(c?.productSlugs)
      ? c.productSlugs.map((s) => str(s, 64)).filter(Boolean).slice(0, type === "gift" ? 1 : 40)
      : [],
    categoryIds: Array.isArray(c?.categoryIds) ? c.categoryIds.map((s) => str(s, 64)).filter(Boolean).slice(0, 20) : [],
    start: str(c?.start, 16),
    end: str(c?.end, 16),
    limit: Math.max(0, Math.round(num(c?.limit))),
    used: Math.max(0, Math.round(num(c?.used))),
    sales: Math.max(0, num(c?.sales)),
    active: c?.active !== false,
    firstOrder: type === "first" ? true : !!c?.firstOrder,
    autoApply: type === "gift" ? true : type === "bulk" ? c?.autoApply !== false : !!c?.autoApply,
    tiers: type === "bulk" ? (normalizeTiers(c?.tiers).length ? normalizeTiers(c?.tiers) : emptyCampaign().tiers) : [],
  };
}

export function loadCampaigns(root) {
  const file = ensureCampaigns(root);
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return { campaigns: (raw.campaigns || []).map(normalizeCampaign).filter((c) => c.code) };
  } catch {
    return { campaigns: [] };
  }
}

export function saveCampaigns(root, data) {
  const file = ensureCampaigns(root);
  const campaigns = (data.campaigns || []).map(normalizeCampaign).filter((c) => c.code);
  fs.writeFileSync(file, JSON.stringify({ campaigns }, null, 2) + "\n");
  return { campaigns };
}

export function upsertCampaign(root, body, oldCode) {
  const store = loadCampaigns(root);
  const prev = store.campaigns.find((c) => c.code === codeOf(oldCode || body.code));
  const draft = normalizeCampaign({ ...prev, ...body });
  if (!draft.code) return { error: "code" };
  const except = codeOf(oldCode || prev?.code);
  store.campaigns = store.campaigns.filter((c) => c.code !== except);
  if (store.campaigns.some((c) => c.code === draft.code)) return { error: "exists" };
  store.campaigns.unshift(draft);
  saveCampaigns(root, store);
  return { campaign: draft };
}

export function patchCampaign(root, code, patch) {
  const store = loadCampaigns(root);
  const i = store.campaigns.findIndex((c) => c.code === codeOf(code));
  if (i < 0) return null;
  store.campaigns[i] = normalizeCampaign({ ...store.campaigns[i], ...patch, code: store.campaigns[i].code });
  saveCampaigns(root, store);
  return store.campaigns[i];
}

export function deleteCampaign(root, code) {
  const store = loadCampaigns(root);
  const n = store.campaigns.length;
  store.campaigns = store.campaigns.filter((c) => c.code !== codeOf(code));
  if (store.campaigns.length === n) return false;
  saveCampaigns(root, store);
  return true;
}

function inWindow(c, now = new Date()) {
  const t = now.toISOString().slice(0, 10);
  if (c.start && t < c.start) return false;
  if (c.end && t > c.end) return false;
  return true;
}

function lineCat(p, slugMap) {
  return slugMap.get(p.slug) || p.categoryId || p.kind || "";
}

function applyCampaign(c, items, body, root) {
  if (!c.active) return { ok: false, error: "pasif" };
  if (!inWindow(c)) return { ok: false, error: "süre" };
  if (c.limit > 0 && c.used >= c.limit) return { ok: false, error: "limit" };
  if (c.firstOrder && body?.firstOrder === false) return { ok: false, error: "ilk" };
  if (c.type === "bulk" && !featureOn(root, "bulkDiscount")) return { ok: false, error: "kapalı" };

  const cat = loadCatalog(root);
  const slugMap = new Map(cat.products.map((p) => [p.slug, p.categoryId || p.kind]));
  const subtotal = items.reduce((s, i) => s + Math.max(0, Number(i.price) || 0) * Math.max(0, Number(i.qty) || 0), 0);
  if (c.minCart > 0 && subtotal < c.minCart) {
    return { ok: false, error: "min", minCart: c.minCart, subtotal };
  }

  if (c.type === "gift") {
    const gift = giftFromCampaign(root, c, items);
    if (!gift.ok) return gift;
    return {
      ok: true,
      code: c.code,
      type: "gift",
      discount: 0,
      freeShip: false,
      auto: true,
      gift: gift.gift,
      label: describeCampaign(c),
      total: subtotal,
    };
  }

  let eligibleItems = items;
  if ((c.type === "product" || c.type === "bulk") && c.productSlugs.length) {
    eligibleItems = items.filter((i) => c.productSlugs.includes(i.slug));
    if (!eligibleItems.length) return { ok: false, error: "ürün" };
  }
  if (c.type === "category" && c.categoryIds.length) {
    eligibleItems = items.filter((i) => c.categoryIds.includes(lineCat(i, slugMap)));
    if (!eligibleItems.length) return { ok: false, error: "kategori" };
  }
  let eligible = eligibleItems.reduce((s, i) => s + Math.max(0, Number(i.price) || 0) * Math.max(0, Number(i.qty) || 0), 0);
  if (c.type !== "product" && c.type !== "category" && c.type !== "bulk") eligible = subtotal;

  let discount = 0;
  let freeShip = c.type === "free_ship";
  if (c.type === "bulk") {
    const qty = eligibleItems.reduce((s, i) => s + Math.max(0, Number(i.qty) || 0), 0);
    const tier = [...(c.tiers || [])].reverse().find((t) => qty >= t.qty);
    if (!tier) return { ok: false, error: "adet", need: c.tiers?.[0]?.qty || 2 };
    discount = Math.round((eligible * tier.value) / 100);
  } else if (c.type !== "free_ship") {
    if (c.valueKind === "fixed" || c.type === "fixed") discount = Math.min(c.value, eligible);
    else discount = Math.round((eligible * c.value) / 100);
  }
  discount = Math.max(0, Math.min(discount, subtotal));
  return {
    ok: true,
    code: c.code,
    type: c.type,
    discount,
    freeShip,
    auto: !!c.autoApply,
    label: describeCampaign(c),
    total: Math.max(0, subtotal - discount),
  };
}

export function checkCoupon(root, body) {
  const code = codeOf(body?.code);
  if (!code) return { ok: false, error: "kod" };
  const c = loadCampaigns(root).campaigns.find((x) => x.code === code);
  if (!c) return { ok: false, error: "bulunamadı" };
  const items = Array.isArray(body?.items) ? body.items : [];
  return applyCampaign(c, items, body, root);
}

export function checkAutoDeals(root, body) {
  if (!featureOn(root, "bulkDiscount")) return { ok: false, error: "kapalı" };
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!items.length) return { ok: false, error: "sepet" };
  let best = null;
  for (const c of loadCampaigns(root).campaigns) {
    if (!c.autoApply || c.type !== "bulk") continue;
    const r = applyCampaign(c, items, body, root);
    if (!r.ok) continue;
    if (!best || r.discount > best.discount) best = r;
  }
  return best || { ok: false, error: "yok" };
}

export function redeemCoupon(root, code, amount) {
  const store = loadCampaigns(root);
  const i = store.campaigns.findIndex((c) => c.code === codeOf(code));
  if (i < 0) return null;
  store.campaigns[i] = {
    ...store.campaigns[i],
    used: store.campaigns[i].used + 1,
    sales: store.campaigns[i].sales + Math.max(0, Number(amount) || 0),
  };
  saveCampaigns(root, store);
  return store.campaigns[i];
}

function catalogProduct(root, slug) {
  return loadCatalog(root).products.find((p) => p.slug === slug && p.status === "published") || null;
}

function giftLine(p) {
  return {
    slug: p.slug,
    name: p.name,
    image: (p.images && p.images[0]) || "",
    kind: p.kind || "",
    price: 0,
  };
}

function paidSubtotal(items, giftSlugs) {
  return (items || []).reduce((s, i) => {
    if (giftSlugs.has(i.slug) && (i.gift || Number(i.price) === 0)) return s;
    return s + Math.max(0, Number(i.price) || 0) * Math.max(0, Number(i.qty) || 0);
  }, 0);
}

function stockAllowsGift(root, slug, alreadyQty) {
  const avail = availableOf(root, slug);
  if (avail.mode === "out") return false;
  if (avail.mode === "preorder") return true;
  return avail.stock >= alreadyQty + 1;
}

function giftFromCampaign(root, c, items) {
  const slug = (c.productSlugs || [])[0];
  if (!slug) return { ok: false, error: "ürün" };
  const p = catalogProduct(root, slug);
  if (!p) return { ok: false, error: "ürün" };
  const already = (items || []).filter((i) => i.slug === slug && !i.gift && Number(i.price) !== 0).reduce((s, i) => s + Math.max(0, Number(i.qty) || 0), 0);
  if (!stockAllowsGift(root, slug, already)) return { ok: false, error: "stok" };
  const subtotal = paidSubtotal(items, new Set([slug]));
  if (c.minCart > 0 && subtotal < c.minCart) {
    return { ok: false, error: "min", minCart: c.minCart, subtotal, remain: Math.max(0, c.minCart - subtotal), gift: giftLine(p) };
  }
  return { ok: true, gift: giftLine(p), minCart: c.minCart, subtotal };
}

export function checkGift(root, body) {
  const items = Array.isArray(body?.items) ? body.items : [];
  const camps = loadCampaigns(root).campaigns
    .filter((c) => c.type === "gift" && c.active && inWindow(c) && (c.productSlugs || [])[0])
    .sort((a, b) => b.minCart - a.minCart);
  if (!camps.length) return { ok: false, error: "yok" };
  let hint = null;
  for (const c of camps) {
    const r = giftFromCampaign(root, c, items);
    if (r.ok) {
      return {
        ok: true,
        code: c.code,
        type: "gift",
        label: describeCampaign(c),
        minCart: c.minCart,
        gift: r.gift,
      };
    }
    if (r.error === "min" && r.remain != null && (!hint || r.minCart < hint.minCart)) {
      hint = { minCart: r.minCart, remain: r.remain, name: r.gift?.name || "", code: c.code };
    }
  }
  return hint ? { ok: false, error: "min", ...hint } : { ok: false, error: "yok" };
}

export function attachGift(root, items) {
  const r = checkGift(root, { items });
  if (!r.ok || !r.gift) return { items, note: "", code: "" };
  const g = r.gift;
  if ((items || []).some((i) => i.gift && i.slug === g.slug)) return { items, note: `Hediye: ${g.name}`, code: r.code };
  return {
    items: [...items, { ...g, qty: 1, gift: true }],
    note: `Hediye: ${g.name}`,
    code: r.code,
  };
}

export function describeCampaign(c) {
  const min = c.minCart ? ` (min. ${c.minCart} ₺)` : "";
  if (c.type === "gift") {
    return c.minCart ? `${c.minCart} ₺ üzeri sepete hediye` : "Sepete hediye ürün";
  }
  if (c.type === "bulk") {
    const t = (c.tiers || []).map((x) => `${x.qty}+ %${x.value}`).join(" · ");
    return `Çok al az öde${t ? ` (${t})` : ""}${c.autoApply ? " · otomatik" : ""}${min}`;
  }
  if (c.type === "free_ship") return `Ücretsiz kargo${min}`;
  if (c.type === "first") {
    return c.valueKind === "fixed" ? `İlk alışverişte ${c.value} ₺${min}` : `İlk alışverişte %${c.value}${min}`;
  }
  if (c.type === "product") {
    return c.valueKind === "fixed" ? `Seçili ürünlerde ${c.value} ₺${min}` : `Seçili ürünlerde %${c.value}${min}`;
  }
  if (c.type === "category") {
    return c.valueKind === "fixed" ? `Kategoride ${c.value} ₺${min}` : `Kategoride %${c.value}${min}`;
  }
  if (c.type === "fixed" || c.valueKind === "fixed") return `${c.value} ₺ sepet indirimi${min}`;
  return `%${c.value} sepet indirimi${min}`;
}
