import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog.mjs";
import { loadSettings, sendEmail, sendSms } from "./notify.mjs";
import { getOrder } from "./ops.mjs";
import { publicTrack } from "./returns.mjs";

function str(v, n = 120) {
  return String(v ?? "").trim().slice(0, n);
}

function emailOk(v) {
  const e = str(v, 80).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : "";
}

function phoneOk(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = "90" + d.slice(1);
  if (d.length === 10 && d.startsWith("5")) d = "90" + d;
  return d.length >= 12 ? d.slice(0, 15) : "";
}

function nid(prefix) {
  return `${prefix}-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

export function growPath(root) {
  return path.join(root, "data", "grow.json");
}

export const FEATURE_KEYS = [
  "whatsapp",
  "popup",
  "newsletter",
  "favorites",
  "related",
  "stockAlert",
  "abandonCart",
  "orderTrack",
  "bulkDiscount",
  "hepsiburada",
  "einvoice",
  "members",
];

export function emptyFeatures() {
  return {
    whatsapp: true,
    popup: true,
    newsletter: true,
    favorites: true,
    related: true,
    stockAlert: true,
    abandonCart: true,
    orderTrack: true,
    bulkDiscount: true,
    hepsiburada: false,
    einvoice: true,
    members: true,
  };
}

function emptyGrow() {
  const empty = process.env.SEED_MODE === "empty";
  return {
    newsletter: [],
    alerts: [],
    carts: [],
    popup: {
      enabled: !empty,
      title: empty ? "" : "İlk siparişe özel",
      text: empty ? "" : "Bültene katıl, yeni yağlar ve indirim kodları gelsin.",
      coupon: empty ? "" : "PURE20",
      delaySec: 8,
    },
    features: { ...emptyFeatures(), popup: !empty },
  };
}

export function ensureGrow(root) {
  const file = growPath(root);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(emptyGrow(), null, 2) + "\n");
  }
  return file;
}

export function loadGrow(root) {
  ensureGrow(root);
  try {
    const raw = JSON.parse(fs.readFileSync(growPath(root), "utf8"));
    const base = emptyGrow();
    return {
      ...base,
      ...raw,
      popup: { ...base.popup, ...(raw.popup || {}) },
      features: { ...emptyFeatures(), ...(raw.features || {}) },
    };
  } catch {
    return emptyGrow();
  }
}

export function featureOn(root, key) {
  const f = loadGrow(root).features || emptyFeatures();
  return f[key] !== false;
}

function saveGrow(root, data) {
  ensureGrow(root);
  fs.writeFileSync(growPath(root), JSON.stringify(data, null, 2) + "\n");
}

function shopName(root) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
    return str(c.brand?.name || c.shop?.name, 40) || "Mağaza";
  } catch {
    return "Mağaza";
  }
}

export function publicPopup(root) {
  const g = loadGrow(root);
  const popupOn = g.features.popup !== false && g.popup.enabled !== false;
  return {
    ok: true,
    popup: { ...g.popup, enabled: popupOn },
    features: { ...emptyFeatures(), ...g.features },
  };
}

export function addNewsletter(root, emailRaw) {
  if (!featureOn(root, "newsletter") && !featureOn(root, "popup")) return { error: "kapalı" };
  const email = emailOk(emailRaw);
  if (!email) return { error: "email" };
  const g = loadGrow(root);
  if (g.newsletter.some((x) => x.email === email)) return { ok: true, exists: true };
  g.newsletter.unshift({ email, at: new Date().toISOString() });
  g.newsletter = g.newsletter.slice(0, 5000);
  saveGrow(root, g);
  return { ok: true };
}

export function addStockAlert(root, { slug, email, phone }) {
  if (!featureOn(root, "stockAlert")) return { error: "kapalı" };
  const s = str(slug, 64);
  if (!s) return { error: "urun" };
  const em = emailOk(email);
  const ph = phoneOk(phone);
  if (!em && !ph) return { error: "iletisim" };
  const p = loadCatalog(root).products.find((x) => x.slug === s);
  if (!p) return { error: "urun" };
  const g = loadGrow(root);
  const dup = g.alerts.some((a) => a.slug === s && !a.sent && ((em && a.email === em) || (ph && a.phone === ph)));
  if (dup) return { ok: true, exists: true };
  g.alerts.unshift({
    id: nid("al"),
    slug: s,
    name: p.name,
    email: em,
    phone: ph,
    at: new Date().toISOString(),
    sent: false,
  });
  g.alerts = g.alerts.slice(0, 4000);
  saveGrow(root, g);
  return { ok: true };
}

export function saveAbandonedCart(root, body) {
  if (!featureOn(root, "abandonCart")) return { ok: true, skipped: true };
  const items = Array.isArray(body?.items) ? body.items.slice(0, 40).map((i) => ({
    slug: str(i.slug, 64),
    name: str(i.name, 80),
    qty: Math.max(1, Math.round(Number(i.qty) || 1)),
    price: Math.round((Number(i.price) || 0) * 100) / 100,
  })).filter((i) => i.slug) : [];
  if (!items.length) return { error: "sepet" };
  const email = emailOk(body?.email);
  const phone = phoneOk(body?.phone);
  if (!email && !phone) return { error: "iletisim" };
  const g = loadGrow(root);
  const key = email || phone;
  const existing = g.carts.find((c) => !c.reminded && ((email && c.email === email) || (phone && c.phone === phone)));
  const row = {
    id: existing?.id || nid("ab"),
    email,
    phone,
    items,
    total: items.reduce((s, i) => s + i.qty * i.price, 0),
    at: new Date().toISOString(),
    reminded: false,
    key,
  };
  if (existing) {
    Object.assign(existing, row, { id: existing.id });
  } else {
    g.carts.unshift(row);
  }
  g.carts = g.carts.slice(0, 2000);
  saveGrow(root, g);
  return { ok: true, id: row.id };
}

export function trackOrder(root, { id, phone }) {
  if (!featureOn(root, "orderTrack")) return { error: "kapalı" };
  const order = getOrder(root, str(id, 24));
  if (!order) return { error: "yok" };
  const want = String(phone || "").replace(/\D/g, "");
  const have = String(order.customer?.phone || "").replace(/\D/g, "");
  if (want.length < 10 || !have.endsWith(want.slice(-10))) return { error: "yok" };
  return {
    ok: true,
    id: order.id,
    status: order.status,
    payment: order.payment,
    paid: !!order.paid,
    total: order.total,
    createdAt: order.createdAt,
    items: (order.items || []).map((i) => ({ slug: i.slug, name: i.name, qty: i.qty, price: i.price, image: i.image || "" })),
    cargo: {
      company: order.cargo?.company || "",
      tracking: order.cargo?.tracking || "",
      trackUrl: order.cargo?.trackUrl || "",
      fee: order.cargo?.fee || 0,
    },
    return: publicTrack(root, order),
  };
}

export function viewGrow(root) {
  const g = loadGrow(root);
  return {
    features: { ...emptyFeatures(), ...g.features },
    popup: g.popup,
    newsletter: g.newsletter.slice(0, 200),
    newsletterCount: g.newsletter.length,
    alerts: g.alerts.filter((a) => !a.sent).slice(0, 200),
    alertCount: g.alerts.filter((a) => !a.sent).length,
    carts: g.carts.filter((c) => !c.reminded).slice(0, 200),
    cartCount: g.carts.filter((c) => !c.reminded).length,
  };
}

export function savePopup(root, body) {
  const g = loadGrow(root);
  const p = body?.popup || body || {};
  g.popup = {
    enabled: p.enabled !== false,
    title: str(p.title, 80) || g.popup.title,
    text: str(p.text, 240) || g.popup.text,
    coupon: str(p.coupon, 24),
    delaySec: Math.max(3, Math.min(60, Number(p.delaySec) || 8)),
  };
  saveGrow(root, g);
  return viewGrow(root);
}

export function saveFeatures(root, body) {
  const g = loadGrow(root);
  const raw = body?.features || body || {};
  const next = { ...emptyFeatures(), ...g.features };
  for (const k of FEATURE_KEYS) {
    if (raw[k] != null) next[k] = !!raw[k];
  }
  g.features = next;
  saveGrow(root, g);
  return viewGrow(root);
}

export async function remindCart(root, id) {
  if (!featureOn(root, "abandonCart")) return { error: "kapalı" };
  const g = loadGrow(root);
  const cart = g.carts.find((c) => c.id === id);
  if (!cart) return { error: "yok" };
  const name = shopName(root);
  const lines = cart.items.map((i) => `${i.qty}× ${i.name}`).join("\n");
  const origin = (process.env.SHOP_ORIGIN || "https://www.biointense.com.tr").replace(/\/$/, "");
  const text = `${name} sepetinde ürünlerin bekliyor:\n${lines}\nToplam ${Math.round(cart.total)} ₺\n${origin}/sepet`;
  let sent = false;
  if (cart.email) {
    const r = await sendEmail(loadSettings(root), {
      to: cart.email,
      subject: `${name} — sepetiniz sizi bekliyor`,
      text,
    });
    if (r.ok) sent = true;
  }
  if (cart.phone && !sent) {
    const r = await sendSms(loadSettings(root), { to: cart.phone, text: text.slice(0, 240) });
    if (r.ok) sent = true;
  }
  cart.reminded = true;
  cart.remindedAt = new Date().toISOString();
  saveGrow(root, g);
  return { ok: true, sent };
}

export async function fireStockAlerts(root, slugs) {
  if (!featureOn(root, "stockAlert")) return;
  const set = [...new Set((slugs || []).filter(Boolean))];
  if (!set.length) return;
  const cat = loadCatalog(root);
  const g = loadGrow(root);
  const name = shopName(root);
  const cfg = loadSettings(root);
  let changed = false;
  for (const slug of set) {
    const p = cat.products.find((x) => x.slug === slug);
    if (!p) continue;
    const inStock = p.stockMode !== "out" && (p.stockMode === "preorder" || p.stock > 0);
    if (!inStock) continue;
    for (const a of g.alerts) {
      if (a.slug !== slug || a.sent) continue;
      const origin = (process.env.SHOP_ORIGIN || "https://www.biointense.com.tr").replace(/\/$/, "");
      const text = `${name}: ${p.name} tekrar stokta. ${origin}/urun/${slug}`;
      if (a.email) await sendEmail(cfg, { to: a.email, subject: `${p.name} stokta`, text });
      else if (a.phone) await sendSms(cfg, { to: a.phone, text: text.slice(0, 240) });
      a.sent = true;
      a.sentAt = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) saveGrow(root, g);
}

export { emailOk, phoneOk };
