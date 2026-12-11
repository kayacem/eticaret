import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { loadOps, patchOrder } from "./ops.mjs";
import { loadCatalog } from "./catalog.mjs";
import { moveStock } from "./stock.mjs";

const CARRIERS = ["yurtici", "aras", "mng", "surat", "ptt", "hepsijet"];
const SECRET = ["apiKey", "apiSecret"];
const MASK = "••••";
const SHIP_ST = ["ready", "labeled", "shipped", "in_transit", "delivered", "returned", "error"];
const OFF_KINDS = ["sample", "exchange", "document"];
const KIND_LABEL = { sample: "Numune", exchange: "Değişim", document: "Evrak", order: "Sipariş" };

const TRACK = {
  yurtici: "https://www.yurticikargo.com/tr/online-servisler/gonderi-sorgula?code={code}",
  aras: "https://kargotakip.araskargo.com.tr/mainpage.aspx?code={code}",
  mng: "https://kargotakip.mngkargo.com.tr/?hash={code}",
  surat: "https://www.suratkargo.com.tr/KargoTakip/?kargotakipno={code}",
  ptt: "https://gonderitakip.ptt.gov.tr/Track/Verify?q={code}",
  hepsijet: "https://www.hepsijet.com/gonderi-takibi/{code}",
};

const NAMES = {
  yurtici: "Yurtiçi Kargo",
  aras: "Aras Kargo",
  mng: "MNG Kargo",
  surat: "Sürat Kargo",
  ptt: "PTT Kargo",
  hepsijet: "HepsiJet",
};

const PREFIX = { yurtici: "YK", aras: "AR", mng: "MG", surat: "SR", ptt: "PT", hepsijet: "HJ" };

function str(v, n = 120) {
  return String(v ?? "").trim().slice(0, n);
}

function num(v, d = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

function money(v) {
  return Math.round(num(v) * 100) / 100;
}

function nid(prefix = "sh") {
  return `${prefix}-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

function isMasked(v) {
  return !v || String(v).includes("•");
}

function maskSecret(v) {
  const s = str(v, 200);
  if (!s) return "";
  if (s.length <= 6) return MASK;
  return `${s.slice(0, 3)}${MASK}${s.slice(-3)}`;
}

export function shippingPath(root) {
  return path.join(root, "data", "shipping.json");
}

function emptyCarrier(id) {
  return {
    id,
    name: NAMES[id],
    enabled: true,
    mode: "test",
    customerId: "",
    apiKey: "",
    apiSecret: "",
    trackUrl: TRACK[id],
    prefix: PREFIX[id],
  };
}

function defaultZones() {
  return [
    { id: "marmara", name: "Marmara", cities: "İstanbul, Bursa, Kocaeli, Sakarya, Yalova, Tekirdağ, Edirne, Kırklareli, Balıkesir, Çanakkale, Bilecik", extra: 0, days: "1–2 iş günü", active: true },
    { id: "ege", name: "Ege", cities: "İzmir, Manisa, Aydın, Muğla, Denizli, Uşak, Afyonkarahisar, Kütahya", extra: 15, days: "1–3 iş günü", active: true },
    { id: "akdeniz", name: "Akdeniz", cities: "Antalya, Mersin, Adana, Hatay, Osmaniye, Kahramanmaraş, Isparta, Burdur", extra: 20, days: "2–4 iş günü", active: true },
    { id: "ic", name: "İç Anadolu", cities: "Ankara, Konya, Kayseri, Eskişehir, Kırıkkale, Aksaray, Niğde, Nevşehir, Kırşehir, Yozgat, Sivas, Çankırı, Karaman", extra: 20, days: "2–4 iş günü", active: true },
    { id: "karadeniz", name: "Karadeniz", cities: "Samsun, Trabzon, Ordu, Giresun, Rize, Artvin, Gümüşhane, Tokat, Amasya, Çorum, Sinop, Kastamonu, Bartın, Zonguldak, Karabük, Düzce, Bolu", extra: 25, days: "2–5 iş günü", active: true },
    { id: "dogu", name: "Doğu ve Güneydoğu", cities: "Erzurum, Erzincan, Ağrı, Kars, Ardahan, Iğdır, Van, Bitlis, Muş, Bingöl, Tunceli, Elazığ, Malatya, Diyarbakır, Mardin, Batman, Siirt, Şırnak, Hakkari, Gaziantep, Şanlıurfa, Adıyaman, Kilis", extra: 35, days: "3–6 iş günü", active: true },
  ];
}

function defaultRates() {
  return {
    freeEnabled: true,
    freeOver: 499,
    defaultFee: 49,
    perDesi: 8,
    minDesi: 1,
    defaultDesi: 1,
    defaultKg: 0.25,
  };
}

function normalizeRates(raw = {}) {
  const d = defaultRates();
  const freeOver = Math.max(0, money(raw.freeOver ?? d.freeOver));
  const freeEnabled =
    raw.freeEnabled === false ? false : raw.freeEnabled === true ? true : freeOver > 0;
  return {
    freeEnabled,
    freeOver,
    defaultFee: Math.max(0, money(raw.defaultFee ?? d.defaultFee)),
    perDesi: Math.max(0, money(raw.perDesi ?? d.perDesi)),
    minDesi: Math.max(0.1, num(raw.minDesi, d.minDesi)),
    defaultDesi: Math.max(0.1, num(raw.defaultDesi, d.defaultDesi)),
    defaultKg: Math.max(0.01, num(raw.defaultKg, d.defaultKg)),
  };
}

function normalizeCarrier(id, raw = {}) {
  const base = emptyCarrier(id);
  return {
    ...base,
    ...raw,
    id,
    name: str(raw.name, 40) || base.name,
    enabled: raw.enabled !== false,
    mode: raw.mode === "live" ? "live" : "test",
    customerId: str(raw.customerId, 80),
    apiKey: str(raw.apiKey, 200),
    apiSecret: str(raw.apiSecret, 200),
    trackUrl: str(raw.trackUrl, 240) || base.trackUrl,
    prefix: str(raw.prefix, 8) || base.prefix,
  };
}

function normalizeZone(z, i = 0) {
  return {
    id: str(z?.id, 40) || `z-${i + 1}`,
    name: str(z?.name, 40) || `Bölge ${i + 1}`,
    cities: str(z?.cities, 400),
    extra: Math.max(0, money(z?.extra)),
    days: str(z?.days, 40) || "2–4 iş günü",
    active: z?.active !== false,
  };
}

function isOff(s) {
  return OFF_KINDS.includes(s?.kind);
}

function normalizeItems(list) {
  return (Array.isArray(list) ? list : [])
    .map((it) => ({
      slug: str(it?.slug, 80),
      name: str(it?.name, 120),
      qty: Math.max(1, Math.round(num(it?.qty, 1))),
    }))
    .filter((it) => it.slug || it.name);
}

function normalizeTo(s) {
  const t = s?.to && typeof s.to === "object" ? s.to : {};
  return {
    name: str(t.name || s?.name, 80),
    phone: str(t.phone || s?.phone, 40),
    city: str(t.city || s?.city, 40),
    address: str(t.address || s?.address, 240),
    zip: str(t.zip || s?.zip, 12),
  };
}

function normalizeShip(s) {
  const kind = OFF_KINDS.includes(s?.kind) ? s.kind : "order";
  return {
    id: str(s?.id, 40) || nid(kind === "order" ? "sh" : "ex"),
    at: s?.at || new Date().toISOString(),
    kind,
    orderId: kind === "order" ? str(s?.orderId, 24) : "",
    relatedOrderId: str(s?.relatedOrderId, 24),
    customerId: str(s?.customerId, 40),
    to: normalizeTo(s),
    items: normalizeItems(s?.items),
    contents: str(s?.contents, 400),
    carrier: CARRIERS.includes(s?.carrier) ? s.carrier : "yurtici",
    company: str(s?.company, 40),
    tracking: str(s?.tracking, 40),
    status: SHIP_ST.includes(s?.status) ? s.status : "ready",
    fee: money(s?.fee),
    desi: Math.max(0, num(s?.desi)),
    weight: Math.max(0, num(s?.weight)),
    trackUrl: str(s?.trackUrl, 240),
    zone: str(s?.zone, 40),
    note: str(s?.note, 240),
    deduct: s?.deduct === true,
    by: str(s?.by, 40) || "sistem",
  };
}

function defaultCfg() {
  return {
    carriers: Object.fromEntries(CARRIERS.map((id) => [id, emptyCarrier(id)])),
    rates: defaultRates(),
    zones: defaultZones(),
    packs: {},
    shipments: [],
  };
}

function readFile(root) {
  try {
    return JSON.parse(fs.readFileSync(shippingPath(root), "utf8"));
  } catch {
    return null;
  }
}

function writeCfg(root, cfg) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(shippingPath(root), JSON.stringify(cfg, null, 2) + "\n");
}

function statusFromOrder(o) {
  if (o.status === "complete") return "delivered";
  if (o.status === "return") return "returned";
  if (o.status === "shipping") return o.cargo?.tracking ? "in_transit" : "shipped";
  if (o.status === "packing") return o.cargo?.tracking ? "labeled" : "ready";
  if (o.cargo?.tracking) return "labeled";
  return "ready";
}

function carrierOfName(name) {
  const s = str(name, 40).toLocaleLowerCase("tr");
  if (s.includes("yurtiçi") || s.includes("yurtici")) return "yurtici";
  if (s.includes("aras")) return "aras";
  if (s.includes("mng")) return "mng";
  if (s.includes("sürat") || s.includes("surat")) return "surat";
  if (s.includes("ptt")) return "ptt";
  if (s.includes("hepsi")) return "hepsijet";
  return "yurtici";
}

function trackUrlOf(cfg, carrier, code) {
  const tpl = cfg.carriers[carrier]?.trackUrl || TRACK[carrier] || "";
  if (!code || !tpl) return "";
  return tpl.replace("{code}", encodeURIComponent(code));
}

function seedShips(cfg, root) {
  const orders = loadOps(root).orders || [];
  return orders
    .filter((o) => o.cargo?.company || o.cargo?.tracking || ["packing", "shipping", "complete"].includes(o.status))
    .map((o) => {
      const carrier = carrierOfName(o.cargo?.company);
      const tracking = str(o.cargo?.tracking, 40);
      return normalizeShip({
        id: nid("sh"),
        at: o.createdAt,
        orderId: o.id,
        carrier,
        company: o.cargo?.company || NAMES[carrier],
        tracking,
        status: statusFromOrder(o),
        fee: money(o.cargo?.fee),
        desi: num(o.cargo?.desi) || cfg.rates.minDesi,
        weight: num(o.cargo?.weight),
        trackUrl: tracking ? trackUrlOf(cfg, carrier, tracking) : "",
        by: "sistem",
      });
    });
}

export function ensureShipping(root) {
  const file = shippingPath(root);
  if (!fs.existsSync(file)) {
    const cfg = defaultCfg();
    cfg.shipments = seedShips(cfg, root);
    writeCfg(root, cfg);
  }
  return file;
}

export function loadShipping(root) {
  ensureShipping(root);
  const raw = readFile(root) || defaultCfg();
  const cfg = defaultCfg();
  cfg.carriers = Object.fromEntries(CARRIERS.map((id) => [id, normalizeCarrier(id, raw.carriers?.[id])]));
  cfg.rates = normalizeRates(raw.rates || {});
  cfg.zones = (raw.zones || defaultZones()).map(normalizeZone);
  cfg.packs = raw.packs && typeof raw.packs === "object" ? raw.packs : {};
  cfg.shipments = (raw.shipments || []).map(normalizeShip);
  return cfg;
}

function saveShipping(root, cfg) {
  writeCfg(root, {
    carriers: cfg.carriers,
    rates: cfg.rates,
    zones: cfg.zones,
    packs: cfg.packs,
    shipments: cfg.shipments,
  });
}

function publicCarrier(p) {
  const out = { ...p, ready: !!(p.apiKey && p.apiSecret) };
  if (out.apiKey) out.apiKey = maskSecret(out.apiKey);
  if (out.apiSecret) out.apiSecret = maskSecret(out.apiSecret);
  return out;
}

function packOf(cfg, slug) {
  const p = cfg.packs[slug] || {};
  return {
    desi: Math.max(0, num(p.desi, cfg.rates.defaultDesi)),
    weightKg: Math.max(0, num(p.weightKg, cfg.rates.defaultKg)),
  };
}

function desiOfItems(cfg, items) {
  let desi = 0;
  let weight = 0;
  for (const it of items || []) {
    const qty = Math.max(1, Math.round(num(it.qty, 1)));
    const pack = packOf(cfg, it.slug);
    desi += pack.desi * qty;
    weight += pack.weightKg * qty;
  }
  return { desi: Math.max(cfg.rates.minDesi, Math.round(desi * 10) / 10), weight: Math.round(weight * 1000) / 1000 };
}

function cityKey(s) {
  return str(s, 40)
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

function zoneOf(cfg, city) {
  const key = cityKey(city);
  if (!key) return cfg.zones.find((z) => z.active) || null;
  return (
    cfg.zones.find((z) => z.active && cityKey(z.cities).split(",").map((x) => x.trim()).some((c) => c && (key.includes(c) || c.includes(key)))) ||
    cfg.zones.find((z) => z.active) ||
    null
  );
}

export function quoteShipping(root, { items = [], total = 0, city = "", freeShip = false } = {}) {
  const cfg = loadShipping(root);
  const { desi, weight } = desiOfItems(cfg, items);
  const zone = zoneOf(cfg, city);
  let fee = cfg.rates.defaultFee;
  if (desi > cfg.rates.minDesi) fee += (desi - cfg.rates.minDesi) * cfg.rates.perDesi;
  if (zone) fee += zone.extra;
  fee = money(fee);
  const freeOn = cfg.rates.freeEnabled && cfg.rates.freeOver > 0;
  const free = freeShip || (freeOn && num(total) >= cfg.rates.freeOver);
  if (free) fee = 0;
  return {
    fee,
    free,
    desi,
    weight,
    zone: zone ? { id: zone.id, name: zone.name, days: zone.days, extra: zone.extra } : null,
    freeOver: freeOn ? cfg.rates.freeOver : 0,
    defaultFee: cfg.rates.defaultFee,
    freeEnabled: !!cfg.rates.freeEnabled,
  };
}

function reportOf(cfg, orders) {
  const ships = cfg.shipments.filter((s) => !isOff(s));
  const bySt = {};
  for (const s of SHIP_ST) bySt[s] = ships.filter((x) => x.status === s).length;
  const byCarrier = {};
  for (const s of ships) {
    byCarrier[s.carrier] = byCarrier[s.carrier] || { id: s.carrier, count: 0 };
    byCarrier[s.carrier].count += 1;
  }
  const open = ships.filter((s) => !["delivered", "returned"].includes(s.status)).length;
  const labeled = ships.filter((s) => s.tracking).length;
  return {
    totals: {
      shipments: ships.length,
      open,
      labeled,
      delivered: bySt.delivered || 0,
      inTransit: (bySt.in_transit || 0) + (bySt.shipped || 0),
      packing: orders.filter((o) => o.status === "packing").length,
      shipping: orders.filter((o) => o.status === "shipping").length,
    },
    byStatus: bySt,
    byCarrier: Object.values(byCarrier),
  };
}

export function viewShipping(root) {
  const cfg = loadShipping(root);
  const cat = loadCatalog(root);
  const orders = loadOps(root).orders || [];
  const packs = (cat.products || []).map((p) => {
    const pack = cfg.packs[p.slug] || {};
    return {
      slug: p.slug,
      name: p.name,
      sku: p.sku || "",
      image: (p.images && p.images[0]) || "",
      desi: num(pack.desi, cfg.rates.defaultDesi),
      weightKg: num(pack.weightKg, cfg.rates.defaultKg),
    };
  });
  return {
    carriers: Object.fromEntries(CARRIERS.map((id) => [id, publicCarrier(cfg.carriers[id])])),
    rates: cfg.rates,
    zones: cfg.zones,
    packs,
    shipments: [...cfg.shipments].filter((s) => !isOff(s)).sort((a, b) => String(b.at).localeCompare(String(a.at))),
    offShips: [...cfg.shipments].filter(isOff).sort((a, b) => String(b.at).localeCompare(String(a.at))),
    report: reportOf(cfg, orders),
    names: NAMES,
    kinds: KIND_LABEL,
  };
}

export function publicShipping(root) {
  const cfg = loadShipping(root);
  return {
    freeEnabled: !!cfg.rates.freeEnabled,
    freeOver: cfg.rates.freeEnabled ? cfg.rates.freeOver : 0,
    defaultFee: cfg.rates.defaultFee,
    carriers: CARRIERS.filter((id) => cfg.carriers[id].enabled).map((id) => ({
      id,
      name: cfg.carriers[id].name,
    })),
  };
}

function keepSecret(prev, next) {
  const out = { ...next };
  for (const k of SECRET) {
    if (isMasked(next[k])) out[k] = prev[k] || "";
  }
  return out;
}

export function saveCarriers(root, body) {
  const cfg = loadShipping(root);
  const incoming = body?.carriers || body || {};
  for (const id of CARRIERS) {
    if (!incoming[id]) continue;
    cfg.carriers[id] = normalizeCarrier(id, { ...cfg.carriers[id], ...keepSecret(cfg.carriers[id], incoming[id]) });
  }
  saveShipping(root, cfg);
  return viewShipping(root);
}

export function saveRates(root, body) {
  const cfg = loadShipping(root);
  const r = body?.rates || body || {};
  cfg.rates = normalizeRates({ ...cfg.rates, ...r });
  saveShipping(root, cfg);
  return viewShipping(root);
}

export function saveZones(root, body) {
  const cfg = loadShipping(root);
  const list = Array.isArray(body?.zones) ? body.zones : Array.isArray(body) ? body : cfg.zones;
  cfg.zones = list.map(normalizeZone);
  saveShipping(root, cfg);
  return viewShipping(root);
}

export function savePacks(root, body) {
  const cfg = loadShipping(root);
  const rows = Array.isArray(body?.packs) ? body.packs : [];
  for (const row of rows) {
    const slug = str(row.slug, 80);
    if (!slug) continue;
    cfg.packs[slug] = {
      desi: Math.max(0.1, num(row.desi, cfg.rates.defaultDesi)),
      weightKg: Math.max(0.01, num(row.weightKg, cfg.rates.defaultKg)),
    };
  }
  saveShipping(root, cfg);
  return viewShipping(root);
}

export function testCarrier(root, id) {
  const cfg = loadShipping(root);
  const p = cfg.carriers[id];
  if (!p) return { error: "carrier" };
  if (!p.apiKey || !p.apiSecret || isMasked(p.apiKey) || isMasked(p.apiSecret)) return { ok: false, error: "key" };
  return { ok: true, mode: p.mode };
}

function syncOrderCargo(root, ship, by) {
  if (!ship.orderId) return;
  patchOrder(
    root,
    ship.orderId,
    {
      cargo: {
        company: ship.company,
        tracking: ship.tracking,
        carrier: ship.carrier,
        fee: ship.fee,
        desi: ship.desi,
        weight: ship.weight,
        status: ship.status,
        trackUrl: ship.trackUrl,
      },
    },
    by,
  );
}

function stampTracking(cfg, ship, carrier) {
  const cid = CARRIERS.includes(carrier) ? carrier : ship?.carrier || CARRIERS.find((id) => cfg.carriers[id].enabled) || "yurtici";
  if (!cfg.carriers[cid]?.enabled) return { error: "carrier" };
  const tracking = ship?.tracking || `${cfg.carriers[cid].prefix}${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString("hex").toUpperCase()}`;
  return {
    cid,
    tracking,
    company: cfg.carriers[cid].name,
    trackUrl: trackUrlOf(cfg, cid, tracking),
  };
}

function putShip(cfg, prev, next) {
  if (prev) {
    const i = cfg.shipments.findIndex((s) => s.id === prev.id);
    next.id = prev.id;
    if (i >= 0) cfg.shipments[i] = next;
    else cfg.shipments.unshift(next);
  } else {
    cfg.shipments.unshift(next);
  }
}

export function createLabel(root, { orderId, id, carrier, by = "Yönetici" }) {
  const cfg = loadShipping(root);
  if (id) {
    const ship = cfg.shipments.find((s) => s.id === id);
    if (!ship) return { error: "missing" };
    if (isOff(ship)) {
      const stamped = stampTracking(cfg, ship, carrier);
      if (stamped.error) return stamped;
      const next = normalizeShip({
        ...ship,
        carrier: stamped.cid,
        company: stamped.company,
        tracking: stamped.tracking,
        status: "labeled",
        trackUrl: stamped.trackUrl,
        by: str(by, 40),
      });
      putShip(cfg, ship, next);
      saveShipping(root, cfg);
      return { ok: true, shipment: next };
    }
    orderId = ship.orderId || orderId;
  }
  const order = loadOps(root).orders.find((o) => o.id === orderId);
  if (!order) return { error: "order" };
  const cid = CARRIERS.includes(carrier) ? carrier : CARRIERS.find((id) => cfg.carriers[id].enabled) || "yurtici";
  if (!cfg.carriers[cid]?.enabled) return { error: "carrier" };
  let ship = cfg.shipments.find((s) => s.orderId === orderId && !isOff(s));
  const quote = quoteShipping(root, { items: order.items, total: order.total, city: order.address?.city });
  const tracking = ship?.tracking || `${cfg.carriers[cid].prefix}${orderId}${randomBytes(2).toString("hex").toUpperCase()}`;
  const next = normalizeShip({
    ...(ship || {}),
    orderId,
    carrier: cid,
    company: cfg.carriers[cid].name,
    tracking,
    status: "labeled",
    fee: ship?.fee || quote.fee,
    desi: quote.desi,
    weight: quote.weight,
    trackUrl: trackUrlOf(cfg, cid, tracking),
    zone: quote.zone?.id || "",
    by: str(by, 40),
    at: ship?.at || new Date().toISOString(),
  });
  putShip(cfg, ship, next);
  saveShipping(root, cfg);
  syncOrderCargo(root, next, by);
  return { ok: true, shipment: next };
}

export function createOffShip(root, body, by = "Yönetici") {
  const cfg = loadShipping(root);
  const kind = OFF_KINDS.includes(body?.kind) ? body.kind : "";
  if (!kind) return { error: "kind" };
  const to = normalizeTo(body);
  if (!to.name) return { error: "name" };
  if (!to.address && !to.city) return { error: "address" };
  const cid = CARRIERS.includes(body?.carrier) ? body.carrier : CARRIERS.find((id) => cfg.carriers[id].enabled) || "yurtici";
  if (!cfg.carriers[cid]?.enabled) return { error: "carrier" };
  const cat = loadCatalog(root);
  const rawItems = normalizeItems(body?.items);
  const items = rawItems.map((it) => {
    const p = cat.products.find((x) => x.slug === it.slug);
    return { ...it, name: it.name || p?.name || it.slug };
  });
  const quote = quoteShipping(root, { items, total: 0, city: to.city });
  const ship = normalizeShip({
    kind,
    relatedOrderId: body?.relatedOrderId,
    customerId: body?.customerId,
    to,
    items,
    contents: body?.contents,
    carrier: cid,
    company: cfg.carriers[cid].name,
    status: "ready",
    fee: money(body?.fee) || quote.fee,
    desi: num(body?.desi) || quote.desi,
    weight: num(body?.weight) || quote.weight,
    zone: quote.zone?.id || "",
    note: body?.note,
    by: str(by, 40),
  });
  const warnings = [];
  if (body?.deduct !== false && kind === "sample") {
    for (const it of items) {
      if (!it.slug) continue;
      const r = moveStock(root, { type: "out", slug: it.slug, qty: it.qty, note: `Numune ${ship.id}` });
      if (r?.error) warnings.push(`${it.name || it.slug}: stok düşülemedi`);
      else ship.deduct = true;
    }
  }
  cfg.shipments.unshift(ship);
  saveShipping(root, cfg);
  return { ok: true, shipment: ship, warnings };
}

export function setTracking(root, { id, orderId, tracking, carrier, by = "Yönetici" }) {
  const cfg = loadShipping(root);
  let ship = id ? cfg.shipments.find((s) => s.id === id) : cfg.shipments.find((s) => s.orderId === orderId);
  const code = str(tracking, 40);
  if (!code) return { error: "tracking" };
  const cid = CARRIERS.includes(carrier) ? carrier : ship?.carrier || "yurtici";
  if (!ship) {
    if (!orderId) return { error: "missing" };
    const order = loadOps(root).orders.find((o) => o.id === orderId);
    if (!order) return { error: "order" };
    const quote = quoteShipping(root, { items: order.items, total: order.total, city: order.address?.city });
    ship = normalizeShip({
      orderId,
      carrier: cid,
      company: cfg.carriers[cid]?.name || NAMES[cid],
      tracking: code,
      status: "shipped",
      fee: quote.fee,
      desi: quote.desi,
      weight: quote.weight,
      trackUrl: trackUrlOf(cfg, cid, code),
      by: str(by, 40),
    });
    cfg.shipments.unshift(ship);
  } else {
    ship.tracking = code;
    if (carrier) {
      ship.carrier = cid;
      ship.company = cfg.carriers[cid]?.name || ship.company;
    }
    ship.trackUrl = trackUrlOf(cfg, ship.carrier, code);
    if (ship.status === "ready" || ship.status === "labeled") ship.status = "shipped";
    ship.by = str(by, 40);
  }
  saveShipping(root, cfg);
  syncOrderCargo(root, ship, by);
  return { ok: true, shipment: ship };
}

export function setShipStatus(root, { id, status, by = "Yönetici" }) {
  const cfg = loadShipping(root);
  const ship = cfg.shipments.find((s) => s.id === id);
  if (!ship) return { error: "missing" };
  if (!SHIP_ST.includes(status)) return { error: "status" };
  ship.status = status;
  ship.by = str(by, 40);
  saveShipping(root, cfg);
  const orderMap = { shipped: "shipping", in_transit: "shipping", delivered: "complete", returned: "return", labeled: "packing", ready: "packing" };
  if (ship.orderId && orderMap[status]) patchOrder(root, ship.orderId, { status: orderMap[status], cargo: { company: ship.company, tracking: ship.tracking } }, by);
  else syncOrderCargo(root, ship, by);
  return { ok: true, shipment: ship };
}

export function onOrderCargo(root, prev, next, by = "Yönetici") {
  if (!prev || !next || next.error) return;
  const cfg = loadShipping(root);
  const tracking = str(next.cargo?.tracking, 40);
  const company = str(next.cargo?.company, 40);
  const hasCargo = tracking || company || num(next.cargo?.fee) || num(next.cargo?.desi) || ["packing", "shipping", "complete"].includes(next.status);
  if (!hasCargo && prev.status === next.status) return;
  let ship = cfg.shipments.find((s) => s.orderId === next.id);
  const carrier = next.cargo?.carrier && CARRIERS.includes(next.cargo.carrier) ? next.cargo.carrier : carrierOfName(company);
  if (!ship) {
    if (!tracking && !company && !["packing", "shipping", "complete"].includes(next.status)) return;
    const quote = quoteShipping(root, { items: next.items, total: next.total, city: next.address?.city });
    ship = normalizeShip({
      orderId: next.id,
      carrier,
      company: company || NAMES[carrier],
      tracking,
      status: statusFromOrder(next),
      fee: money(next.cargo?.fee) || quote.fee,
      desi: num(next.cargo?.desi) || quote.desi,
      weight: num(next.cargo?.weight) || quote.weight,
      trackUrl: tracking ? trackUrlOf(cfg, carrier, tracking) : "",
      by: str(by, 40),
      at: next.createdAt,
    });
    cfg.shipments.unshift(ship);
  } else {
    if (company) ship.company = company;
    if (tracking) {
      ship.tracking = tracking;
      ship.carrier = carrier;
      ship.trackUrl = trackUrlOf(cfg, carrier, tracking);
    }
    ship.status = statusFromOrder(next);
    ship.by = str(by, 40);
  }
  saveShipping(root, cfg);
}

export function renderLabel(root, id) {
  const cfg = loadShipping(root);
  const ship = cfg.shipments.find((s) => s.id === id);
  if (!ship) return null;
  const order = ship.orderId ? loadOps(root).orders.find((o) => o.id === ship.orderId) : null;
  if (!order && !isOff(ship)) return null;
  let brand = "Mağaza";
  try {
    brand = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8")).brand?.name || brand;
  } catch {
    /* ignore */
  }
  const kind = KIND_LABEL[ship.kind] || "Gönderi";
  const name = order?.customer?.name || ship.to?.name || "";
  const phone = order?.customer?.phone || ship.to?.phone || "";
  const addr = order
    ? [order.address?.line, order.address?.city, order.address?.zip].filter(Boolean).join(" · ")
    : [ship.to?.address, ship.to?.city, ship.to?.zip].filter(Boolean).join(" · ");
  const items = (order?.items || ship.items || []).map((i) => `${i.qty}× ${i.name}`).join("<br/>") || esc(ship.contents || "");
  const ref = order ? `#${order.id}` : kind;
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>Etiket ${ship.tracking}</title>
<style>
  body{font-family:Arial,sans-serif;margin:16px;color:#111}
  .box{width:380px;border:2px solid #111;border-radius:12px;padding:16px}
  h1{font-size:18px;margin:0 0 8px}
  .code{font-size:22px;font-weight:800;letter-spacing:.08em;margin:12px 0;border:1px dashed #111;padding:8px;text-align:center}
  .m{font-size:13px;margin:4px 0}
  .mute{color:#555}
  @media print{body{margin:0}.box{border-radius:0}}
</style></head><body onload="window.print()">
<div class="box">
  <h1>${esc(brand)}</h1>
  <div class="m">${esc(ship.company)} · ${esc(kind)}</div>
  <div class="code">${esc(ship.tracking || "TAKİP YOK")}</div>
  <div class="m"><b>${esc(ref)}</b> · ${esc(name)}</div>
  <div class="m mute">${esc(phone)}</div>
  <div class="m">${esc(addr || "Adres yok")}</div>
  <div class="m mute">Desi ${ship.desi} · ${ship.weight} kg</div>
  <div class="m" style="margin-top:10px">${items}</div>
</div></body></html>`;
  return html;
}

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export { CARRIERS, NAMES, SHIP_ST, OFF_KINDS, KIND_LABEL };
