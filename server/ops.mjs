import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));

const TR_MONTH = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const TR_DAY = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const KIND_LABEL = { ucucu: "Uçucu", sabit: "Sabit", karisim: "Karışım" };
export const COUNTED = new Set(["pending", "packing", "shipping", "complete"]);

function parseDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function sumItems(items) {
  return items.reduce((s, i) => s + i.qty * i.price, 0);
}

export function opsPath(root) {
  return path.join(root, "data", "ops.json");
}

export function ensureOps(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = opsPath(root);
  if (!fs.existsSync(file)) {
    const seed = path.join(DIR, "seed-ops.json");
    if (process.env.SEED_MODE === "empty") {
      fs.writeFileSync(file, JSON.stringify({ orders: [], inventory: [], lowStock: [] }, null, 2) + "\n");
    } else {
      fs.copyFileSync(seed, file);
    }
  }
  return file;
}

export const STATUSES = ["pending", "packing", "shipping", "complete", "cancel", "return", "exchange"];
export const CARGO_FIRMS = ["Yurtiçi Kargo", "Aras Kargo", "MNG Kargo", "PTT Kargo", "Sürat Kargo", "HepsiJet"];

export function loadOps(root) {
  const file = ensureOps(root);
  try {
    const ops = JSON.parse(fs.readFileSync(file, "utf8"));
    ops.orders = (ops.orders || []).map(normalizeOrder);
    return ops;
  } catch {
    return { orders: [], inventory: [], lowStock: 8 };
  }
}

export function saveOps(root, ops) {
  const file = ensureOps(root);
  fs.writeFileSync(file, JSON.stringify(ops, null, 2) + "\n");
}

export function normalizeOrder(o) {
  const items = Array.isArray(o.items) ? o.items : [];
  const total = o.total ?? sumItems(items);
  const paid = typeof o.paid === "boolean" ? o.paid : o.payment !== "Kapıda" && o.status !== "cancel";
  return {
    ...o,
    items,
    total,
    paid,
    address: o.address || { line: "", city: "", zip: "" },
    invoice: {
      name: String(o.invoice?.name || o.customer?.name || "").slice(0, 120),
      type: o.invoice?.type === "kurumsal" ? "kurumsal" : "bireysel",
      taxNo: String(o.invoice?.taxNo || "").replace(/\D/g, "").slice(0, 11),
      taxOffice: String(o.invoice?.taxOffice || "").slice(0, 80),
      address: String(o.invoice?.address || "").slice(0, 160),
    },
    cargo: {
      company: o.cargo?.company || "",
      tracking: o.cargo?.tracking || "",
      carrier: o.cargo?.carrier || "",
      fee: Number(o.cargo?.fee) || 0,
      desi: Number(o.cargo?.desi) || 0,
      weight: Number(o.cargo?.weight) || 0,
      status: o.cargo?.status || "",
      trackUrl: o.cargo?.trackUrl || "",
    },
    notes: Array.isArray(o.notes) ? o.notes : [],
    history: Array.isArray(o.history) && o.history.length
      ? o.history
      : [{ at: o.createdAt, action: "created", by: "sistem", to: o.status }],
  };
}

export function getOrder(root, id) {
  return loadOps(root).orders.find((o) => o.id === id) || null;
}

export function patchOrder(root, id, patch, by = "Yönetici") {
  const ops = loadOps(root);
  const i = ops.orders.findIndex((o) => o.id === id);
  if (i < 0) return null;
  const prev = normalizeOrder(ops.orders[i]);
  const next = { ...prev, cargo: { ...prev.cargo }, invoice: { ...prev.invoice }, address: { ...prev.address } };
  const at = new Date().toISOString();
  const hist = [];

  if (patch.status && patch.status !== prev.status) {
    if (!STATUSES.includes(patch.status)) return { error: "durum" };
    next.status = patch.status;
    if (patch.status === "cancel") next.paid = prev.payment === "Kapıda" ? false : prev.paid;
    hist.push({ at, action: "status", from: prev.status, to: patch.status, by });
  }
  if (typeof patch.paid === "boolean" && patch.paid !== prev.paid) {
    next.paid = patch.paid;
    hist.push({ at, action: "paid", from: String(prev.paid), to: String(patch.paid), by });
  }
  if (patch.cargo && typeof patch.cargo === "object") {
    const company = String(patch.cargo.company ?? next.cargo.company);
    const tracking = String(patch.cargo.tracking ?? next.cargo.tracking).slice(0, 40);
    next.cargo = {
      ...next.cargo,
      company,
      tracking,
      carrier: String(patch.cargo.carrier ?? next.cargo.carrier ?? ""),
      fee: Number(patch.cargo.fee ?? next.cargo.fee) || 0,
      desi: Number(patch.cargo.desi ?? next.cargo.desi) || 0,
      weight: Number(patch.cargo.weight ?? next.cargo.weight) || 0,
      status: String(patch.cargo.status ?? next.cargo.status ?? ""),
      trackUrl: String(patch.cargo.trackUrl ?? next.cargo.trackUrl ?? "").slice(0, 240),
    };
    hist.push({ at, action: "cargo", to: `${company} ${tracking}`.trim(), by });
  }
  if (patch.note) {
    const text = String(patch.note).trim().slice(0, 500);
    if (text) {
      next.notes = [...prev.notes, { at, text, by }];
      hist.push({ at, action: "note", to: text.slice(0, 80), by });
    }
  }
  if (patch.invoice && typeof patch.invoice === "object") {
    next.invoice = {
      name: String(patch.invoice.name ?? prev.invoice.name).slice(0, 120),
      type: patch.invoice.type === "kurumsal" ? "kurumsal" : "bireysel",
      taxNo: String(patch.invoice.taxNo ?? prev.invoice.taxNo).replace(/\D/g, "").slice(0, 11),
      taxOffice: String(patch.invoice.taxOffice ?? prev.invoice?.taxOffice ?? "").slice(0, 80),
      address: String(patch.invoice.address ?? prev.invoice.address).slice(0, 160),
    };
    hist.push({ at, action: "invoice", by });
  }
  if (patch.einvoice && typeof patch.einvoice === "object") {
    const ev = { ...(prev.einvoice || {}), ...patch.einvoice };
    next.einvoice = {
      no: String(ev.no || "").slice(0, 48),
      url: String(ev.url || "").slice(0, 500),
      at: String(ev.at || at),
      status: String(ev.status || "").slice(0, 32),
      provider: String(ev.provider || "").slice(0, 24),
      parasutId: String(ev.parasutId || "").slice(0, 32),
      contactId: String(ev.contactId || "").slice(0, 32),
      eDoc: String(ev.eDoc || "").slice(0, 16),
      eDocId: String(ev.eDocId || "").slice(0, 32),
      jobId: String(ev.jobId || "").slice(0, 32),
      refKey: String(ev.refKey || "").slice(0, 48),
      error: String(ev.error || "").slice(0, 240),
    };
    hist.push({ at, action: "einvoice", to: next.einvoice.no || next.einvoice.status, by });
  }
  next.history = [...prev.history, ...hist];
  ops.orders[i] = next;
  saveOps(root, ops);
  return next;
}

export function saveCancelMeta(root, id, stockRestore, marketNotify) {
  const ops = loadOps(root);
  const i = ops.orders.findIndex((o) => o.id === id);
  if (i < 0) return null;
  const at = new Date().toISOString();
  const o = { ...ops.orders[i] };
  o.stockRestore = {
    kind: stockRestore?.kind || "none",
    at,
    lines: Array.isArray(stockRestore?.lines)
      ? stockRestore.lines.map((l) => ({
          slug: String(l.slug || "").slice(0, 64),
          name: String(l.name || l.slug || "").slice(0, 80),
          qty: Math.max(0, Math.round(Number(l.qty) || 0)),
          from: Math.max(0, Math.round(Number(l.from) || 0)),
          to: Math.max(0, Math.round(Number(l.to) || 0)),
        }))
      : [],
  };
  o.marketNotify = Array.isArray(marketNotify)
    ? marketNotify.slice(0, 8).map((m) => ({
        channel: String(m.channel || "").slice(0, 24),
        kind: String(m.kind || "").slice(0, 16),
        ok: !!m.ok,
        skipped: !!m.skipped,
        error: String(m.error || "").slice(0, 160),
      }))
    : [];
  const extra = [];
  if (o.stockRestore.kind === "return" && o.stockRestore.lines.length) {
    extra.push({
      at,
      action: "stock",
      to: o.stockRestore.lines.map((l) => `${l.from} → ${l.to}`).join(", ").slice(0, 80),
      by: "sistem",
    });
  }
  extra.push({
    at,
    action: "market",
    to: o.marketNotify.some((m) => m.ok && !m.skipped) ? "ok" : o.marketNotify.some((m) => m.skipped) ? "skip" : "fail",
    by: "sistem",
  });
  o.history = [...(o.history || []), ...extra];
  ops.orders[i] = o;
  saveOps(root, ops);
  return o;
}

export function nextOrderId(ops) {
  const ids = (ops.orders || []).map((o) => Number(String(o.id).replace(/\D/g, ""))).filter((n) => Number.isFinite(n) && n > 0);
  const max = ids.length ? Math.max(...ids) : 202600;
  return String(max + 1);
}

export function addOrder(root, draft) {
  const ops = loadOps(root);
  const id = strId(draft?.id) || nextOrderId(ops);
  const at = draft?.createdAt || new Date().toISOString();
  const notes = Array.isArray(draft?.notes)
    ? draft.notes
    : draft?.note
      ? [{ at, text: String(draft.note).slice(0, 500), by: "vitrin" }]
      : [];
  const order = normalizeOrder({
    ...draft,
    id,
    createdAt: at,
    status: draft?.status || "pending",
    payment: draft?.payment || "",
    paid: !!draft?.paid,
    notes,
    history: [{ at, action: "created", by: "vitrin", to: draft?.status || "pending" }],
  });
  ops.orders.unshift(order);
  saveOps(root, ops);
  return order;
}

function strId(v) {
  return String(v || "").trim().slice(0, 24);
}

export function computeDashboard(ops, now = new Date()) {
  const orders = Array.isArray(ops.orders) ? ops.orders : [];
  const inventory = Array.isArray(ops.inventory) ? ops.inventory : [];
  const lowAt = Number(ops.lowStock || 8);
  const day0 = startOfDay(now);
  const week0 = new Date(day0);
  week0.setDate(week0.getDate() - 6);
  const month0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonth0 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth1 = new Date(now.getFullYear(), now.getMonth(), 1);

  const live = orders.filter((o) => COUNTED.has(o.status));
  const revenueOf = (list) => list.reduce((s, o) => s + (o.total ?? sumItems(o.items || [])), 0);

  const inRange = (from, to) => live.filter((o) => {
    const t = parseDate(o.createdAt);
    return t >= from && t < to;
  });

  const todayEnd = new Date(day0.getTime() + 86400000);
  const yest0 = new Date(day0);
  yest0.setDate(yest0.getDate() - 1);
  const today = inRange(day0, todayEnd);
  const yesterday = inRange(yest0, day0);
  const week = inRange(week0, todayEnd);
  const month = inRange(month0, new Date(now.getFullYear(), now.getMonth() + 1, 1));
  const prevMonth = inRange(prevMonth0, prevMonth1);

  function pct(nowN, prevN) {
    if (!prevN) return nowN ? 100 : 0;
    return Math.round(((nowN - prevN) / prevN) * 100);
  }

  const sales = revenueOf(live);
  const monthSales = revenueOf(month);
  const prevSales = revenueOf(prevMonth);
  const salesDelta = prevSales ? Math.round(((monthSales - prevSales) / prevSales) * 100) : 0;
  const orderDelta = prevMonth.length
    ? Math.round(((month.length - prevMonth.length) / prevMonth.length) * 100)
    : 0;

  const customers = new Map();
  for (const o of orders) {
    const key = o.customer?.phone || o.customer?.email || o.customer?.name;
    if (!key) continue;
    if (!customers.has(key)) customers.set(key, { ...o.customer, orders: 0, spent: 0 });
    const c = customers.get(key);
    c.orders += 1;
    if (COUNTED.has(o.status)) c.spent += o.total ?? sumItems(o.items || []);
  }

  const sold = new Map();
  for (const o of live) {
    for (const it of o.items || []) {
      const cur = sold.get(it.slug) || {
        slug: it.slug,
        name: it.name,
        image: it.image,
        qty: 0,
        revenue: 0,
        price: it.price,
        kind: it.kind,
      };
      cur.qty += it.qty;
      cur.revenue += it.qty * it.price;
      sold.set(it.slug, cur);
    }
  }
  const topProducts = [...sold.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  for (const p of topProducts) {
    const inv = inventory.find((i) => i.slug === p.slug);
    p.stock = inv ? inv.stock : null;
  }

  const cats = { ucucu: 0, sabit: 0, karisim: 0 };
  const catCount = { ucucu: 0, sabit: 0, karisim: 0 };
  for (const o of live) {
    for (const it of o.items || []) {
      const k = it.kind && cats[it.kind] != null ? it.kind : "ucucu";
      cats[k] += it.qty * it.price;
      catCount[k] += it.qty;
    }
  }
  const categories = Object.entries(cats).map(([id, value]) => ({
    id,
    name: KIND_LABEL[id] || id,
    value,
    count: catCount[id] || 0,
  }));

  const months = [];
  for (let i = 4; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const list = inRange(d, next);
    const revenue = revenueOf(list);
    months.push({
      key: `${d.getFullYear()}-${d.getMonth() + 1}`,
      label: TR_MONTH[d.getMonth()],
      revenue,
      profit: Math.round(revenue * 0.62),
      orders: list.length,
    });
  }

  const weekDays = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(day0);
    d.setDate(d.getDate() - i);
    const next = new Date(d.getTime() + 86400000);
    const list = inRange(d, next);
    weekDays.push({
      label: TR_DAY[d.getDay()],
      revenue: revenueOf(list),
      orders: list.length,
    });
  }

  const recent = [...orders]
    .sort((a, b) => parseDate(b.createdAt) - parseDate(a.createdAt))
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      createdAt: o.createdAt,
      product: o.items?.[0]?.name || "—",
      image: o.items?.[0]?.image || "",
      extra: Math.max(0, (o.items?.length || 1) - 1),
      payment: o.payment || "—",
      total: o.total ?? sumItems(o.items || []),
      status: o.status,
      customer: o.customer?.name || "",
    }));

  const stockAlerts = inventory
    .filter((i) => i.stock <= (i.low ?? lowAt))
    .sort((a, b) => a.stock - b.stock);

  const firstAt = new Map();
  for (const o of orders) {
    const key = o.customer?.phone || o.customer?.email || o.customer?.name;
    if (!key) continue;
    const t = parseDate(o.createdAt);
    const prev = firstAt.get(key);
    if (!prev || t < prev) firstAt.set(key, t);
  }
  function newCust(from, to) {
    let n = 0;
    for (const t of firstAt.values()) if (t >= from && t < to) n += 1;
    return n;
  }

  const hours = [];
  let peakSales = { h: 12, sales: 0, orders: 0 };
  let peakOrders = { h: 12, sales: 0, orders: 0 };
  for (let h = 0; h < 24; h += 2) {
    const from = new Date(day0.getTime() + h * 3600000);
    const to = new Date(from.getTime() + 2 * 3600000);
    const list = inRange(from, to);
    const salesH = revenueOf(list);
    const row = { h, label: `${String(h).padStart(2, "0")}:00`, sales: salesH, orders: list.length };
    hours.push(row);
    if (salesH >= peakSales.sales) peakSales = { h, sales: salesH, orders: list.length };
    if (list.length >= peakOrders.orders) peakOrders = { h, sales: salesH, orders: list.length };
  }

  const sparks = { sales: [], orders: [], customers: [], aov: [] };
  for (let i = 6; i >= 0; i--) {
    const d = new Date(day0);
    d.setDate(d.getDate() - i);
    const next = new Date(d.getTime() + 86400000);
    const list = inRange(d, next);
    const rev = revenueOf(list);
    sparks.sales.push(rev);
    sparks.orders.push(list.length);
    sparks.customers.push(newCust(d, next));
    sparks.aov.push(list.length ? Math.round(rev / list.length) : 0);
  }

  const aovToday = today.length ? Math.round(revenueOf(today) / today.length) : 0;
  const aovYest = yesterday.length ? Math.round(revenueOf(yesterday) / yesterday.length) : 0;
  const completeN = orders.filter((o) => o.status === "complete").length;
  const pendingN = orders.filter((o) => o.status === "pending").length;
  const packingN = orders.filter((o) => o.status === "packing").length;
  const shippingN = orders.filter((o) => o.status === "shipping").length;
  const cancelN = orders.filter((o) => o.status === "cancel").length;
  const prepN = packingN + shippingN;
  const statusTotal = completeN + prepN + pendingN + cancelN;

  return {
    totals: {
      sales,
      salesDelta,
      orders: live.length,
      orderDelta,
      volume: live.reduce((s, o) => s + (o.items || []).reduce((n, i) => n + i.qty, 0), 0),
      customers: customers.size,
      pending: pendingN,
      ship: packingN,
      shipping: shippingN,
      complete: completeN,
      returns: orders.filter((o) => o.status === "return").length,
      cancels: cancelN,
      lowStock: stockAlerts.length,
      aov: live.length ? Math.round(sales / live.length) : 0,
    },
    vsYesterday: {
      sales: pct(revenueOf(today), revenueOf(yesterday)),
      orders: pct(today.length, yesterday.length),
      customers: pct(newCust(day0, todayEnd), newCust(yest0, day0)),
      aov: pct(aovToday, aovYest),
    },
    todayNew: newCust(day0, todayEnd),
    hours,
    sparks,
    peak: {
      salesHour: peakSales.h,
      sales: peakSales.sales,
      ordersHour: peakOrders.h,
      orders: peakOrders.orders,
    },
    status: {
      complete: completeN,
      preparing: prepN,
      pending: pendingN,
      cancel: cancelN,
      total: statusTotal,
    },
    periods: {
      day: { sales: revenueOf(today), orders: today.length },
      week: { sales: revenueOf(week), orders: week.length },
      month: { sales: monthSales, orders: month.length },
    },
    months,
    categories,
    weekDays,
    recent,
    topProducts,
    stockAlerts,
    customers: [...customers.values()].sort((a, b) => b.spent - a.spent),
    orders,
    inventory,
    lowStockAt: lowAt,
  };
}

function orderRow(o) {
  const n = normalizeOrder(o);
  const urun = (n.items || []).map((i) => `${i.qty}x ${i.name}`).join("; ");
  const addr = [n.address?.line, n.address?.city, n.address?.zip].filter(Boolean).join(" ");
  return [
    n.id,
    n.createdAt,
    n.customer?.name || "",
    n.customer?.phone || "",
    urun,
    String((n.items || []).reduce((s, i) => s + i.qty, 0)),
    String(n.total ?? ""),
    n.payment || "",
    n.paid ? "Evet" : "Hayır",
    addr,
    n.status,
    n.cargo?.company || "",
    n.cargo?.tracking || "",
  ];
}

export function ordersCsv(orders) {
  const head = ["id", "tarih", "musteri", "telefon", "urunler", "adet", "tutar", "odeme", "odendi", "adres", "durum", "kargo", "takip"];
  const lines = [head.join(",")];
  for (const o of orders) lines.push(orderRow(o).map(csv).join(","));
  return lines.join("\n") + "\n";
}

export function ordersExcel(orders) {
  const head = ["No", "Tarih", "Müşteri", "Telefon", "Ürünler", "Adet", "Tutar", "Ödeme", "Ödendi", "Adres", "Durum", "Kargo", "Takip"];
  const cells = (arr) => arr.map((v) => `<Cell><Data ss:Type="String">${escXml(v)}</Data></Cell>`).join("");
  const rows = [`<Row>${cells(head)}</Row>`];
  for (const o of orders) rows.push(`<Row>${cells(orderRow(o))}</Row>`);
  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Siparisler"><Table>${rows.join("")}</Table></Worksheet>
</Workbook>`;
}

function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function csv(s) {
  const t = String(s ?? "");
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
