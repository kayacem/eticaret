import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { COUNTED, loadOps } from "./ops.mjs";
import { loadCatalog } from "./catalog.mjs";
import { loadCampaigns } from "./campaigns.mjs";
import { loadPayments } from "./payments.mjs";
import { catLabel, IN_CATS, loadCash, OUT_CATS } from "./cash.mjs";

const TR_MONTH = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const COST_RATIO = 0.38;

function parseDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function ymd(d) {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${day}`;
}

function weekStart(d) {
  const x = startOfDay(d);
  const day = x.getDay();
  x.setDate(x.getDate() + (day === 0 ? -6 : 1 - day));
  return x;
}

function monthStart(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function custKey(o) {
  return String(o.customer?.phone || o.customer?.email || o.customer?.name || "").trim() || o.id;
}

function sumItems(items) {
  return (items || []).reduce((s, i) => s + i.qty * i.price, 0);
}

function revenueOf(o) {
  return Number(o.total) || sumItems(o.items);
}

function costOf(it, catalog) {
  const p = catalog.products.find((x) => x.slug === it.slug);
  const list = p ? (p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price) : it.price;
  const cost = p && Number(p.cost) > 0 ? Number(p.cost) : Math.round(list * COST_RATIO);
  return cost * it.qty;
}

function inRange(list, from, to) {
  return list.filter((o) => {
    const t = parseDate(o.createdAt);
    return t >= from && t < to;
  });
}

function bucketKey(d, grain) {
  if (grain === "month") return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  if (grain === "week") return ymd(weekStart(d));
  return ymd(d);
}

function bucketLabel(key, grain) {
  if (grain === "month") {
    const [y, m] = key.split("-");
    return `${TR_MONTH[Number(m) - 1]} ${y.slice(2)}`;
  }
  if (grain === "week") {
    const d = parseDate(key);
    return `${d.getDate()} ${TR_MONTH[d.getMonth()]}`;
  }
  const d = parseDate(key);
  return `${d.getDate()} ${TR_MONTH[d.getMonth()]}`;
}

const PAY_ROWS = [
  { id: "cash", label: "Nakit" },
  { id: "card", label: "Kart" },
  { id: "transfer", label: "Havale" },
  { id: "cod", label: "Kapıda ödeme" },
];

export function payBucket(payment) {
  const low = String(payment || "").toLocaleLowerCase("tr");
  if (/nakit|cash/.test(low)) return "cash";
  if (/havale|eft|transfer/.test(low)) return "transfer";
  if (/kapı|kapi|cod/.test(low)) return "cod";
  if (/kart|card|paytr|iyzico|stripe/.test(low)) return "card";
  return "other";
}

function walkBuckets(from, to, grain) {
  const keys = [];
  let cur = grain === "month" ? monthStart(from) : grain === "week" ? weekStart(from) : startOfDay(from);
  const end = startOfDay(to);
  while (cur < end) {
    keys.push(bucketKey(cur, grain));
    if (grain === "month") cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
    else if (grain === "week") cur = addDays(cur, 7);
    else cur = addDays(cur, 1);
  }
  return keys;
}

function matchOrder(o, { pay, status, city, q }) {
  if (status && status !== "all" && o.status !== status) return false;
  if (city && city !== "all") {
    const c = String(o.address?.city || "").toLocaleLowerCase("tr");
    if (c !== city.toLocaleLowerCase("tr")) return false;
  }
  if (pay && pay !== "all" && payBucket(o.payment) !== pay) return false;
  if (q) {
    const s = q.toLocaleLowerCase("tr");
    const blob = `${o.id} ${o.customer?.name || ""} ${o.customer?.phone || ""} ${o.customer?.email || ""} ${(o.items || []).map((i) => i.name).join(" ")} ${o.payment || ""} ${o.address?.city || ""}`.toLocaleLowerCase("tr");
    if (!blob.includes(s)) return false;
  }
  return true;
}

export function computeReports(root, { from, to, grain, pay, status, city, q } = {}) {
  const now = new Date();
  const toD = to ? addDays(startOfDay(parseDate(to)), 1) : addDays(startOfDay(now), 1);
  const fromD = from ? startOfDay(parseDate(from)) : addDays(startOfDay(now), -29);
  const g = grain === "week" || grain === "month" ? grain : "day";
  const span = toD - fromD;
  const prevFrom = new Date(fromD.getTime() - span);
  const prevTo = fromD;

  const ops = loadOps(root);
  const catalog = loadCatalog(root);
  const camps = loadCampaigns(root).campaigns;
  const orders = ops.orders || [];
  const filt = { pay: pay || "all", status: status || "all", city: city || "all", q: String(q || "").trim() };
  const range = inRange(orders, fromD, toD).filter((o) => matchOrder(o, filt));
  const prev = inRange(orders, prevFrom, prevTo).filter((o) => matchOrder(o, filt));
  const live = range.filter((o) => COUNTED.has(o.status));
  const prevLive = prev.filter((o) => COUNTED.has(o.status));
  const returned = range.filter((o) => o.status === "return");
  const cancelled = range.filter((o) => o.status === "cancel");

  const ciro = live.reduce((s, o) => s + revenueOf(o), 0);
  const prevCiro = prevLive.reduce((s, o) => s + revenueOf(o), 0);
  const itemCost = live.reduce((s, o) => s + (o.items || []).reduce((n, it) => n + costOf(it, catalog), 0), 0);
  const net = Math.max(0, ciro - itemCost);
  const prevNet = Math.max(0, prevCiro - prevLive.reduce((s, o) => s + (o.items || []).reduce((n, it) => n + costOf(it, catalog), 0), 0));
  const aov = live.length ? ciro / live.length : 0;
  const denom = live.length + returned.length;
  const returnRate = denom ? (returned.length / denom) * 100 : 0;

  const firstAt = new Map();
  for (const o of [...orders].sort((a, b) => parseDate(a.createdAt) - parseDate(b.createdAt))) {
    const k = custKey(o);
    if (!firstAt.has(k)) firstAt.set(k, parseDate(o.createdAt));
  }
  const seen = new Set();
  let newCust = 0;
  let retCust = 0;
  for (const o of live) {
    const k = custKey(o);
    if (seen.has(k)) continue;
    seen.add(k);
    const first = firstAt.get(k);
    if (first && first >= fromD && first < toD) newCust += 1;
    else retCust += 1;
  }

  const sold = new Map();
  for (const o of live) {
    for (const it of o.items || []) {
      const cur = sold.get(it.slug) || {
        slug: it.slug,
        name: it.name,
        image: it.image || "",
        qty: 0,
        revenue: 0,
        cost: 0,
        orders: 0,
      };
      cur.qty += it.qty;
      cur.revenue += it.qty * it.price;
      cur.cost += costOf(it, catalog);
      cur.orders += 1;
      sold.set(it.slug, cur);
    }
  }
  const products = [...sold.values()].map((p) => ({
    ...p,
    profit: p.revenue - p.cost,
    margin: p.revenue ? Math.round(((p.revenue - p.cost) / p.revenue) * 100) : 0,
  }));
  const top = [...products].sort((a, b) => b.qty - a.qty).slice(0, 8);
  const bottom = [...products].sort((a, b) => a.qty - b.qty).slice(0, 8);
  const byProfit = [...products].sort((a, b) => b.profit - a.profit);

  const keys = walkBuckets(fromD, toD, g);
  const map = Object.fromEntries(keys.map((k) => [k, { key: k, label: bucketLabel(k, g), revenue: 0, orders: 0, net: 0 }]));
  for (const o of live) {
    const k = bucketKey(parseDate(o.createdAt), g);
    if (!map[k]) continue;
    const rev = revenueOf(o);
    const cost = (o.items || []).reduce((n, it) => n + costOf(it, catalog), 0);
    map[k].revenue += rev;
    map[k].orders += 1;
    map[k].net += Math.max(0, rev - cost);
  }
  const series = keys.map((k) => map[k]);

  const paySpark = Object.fromEntries(PAY_ROWS.map((r) => [r.id, Object.fromEntries(keys.map((k) => [k, 0]))]));
  const payTot = Object.fromEntries(PAY_ROWS.map((r) => [r.id, { id: r.id, label: r.label, count: 0, volume: 0 }]));
  let otherPay = { id: "other", label: "Diğer", count: 0, volume: 0 };
  for (const o of live) {
    const bucket = payBucket(o.payment);
    const rev = revenueOf(o);
    const k = bucketKey(parseDate(o.createdAt), g);
    if (payTot[bucket]) {
      payTot[bucket].count += 1;
      payTot[bucket].volume += rev;
      if (paySpark[bucket] && paySpark[bucket][k] != null) paySpark[bucket][k] += rev;
    } else {
      otherPay.count += 1;
      otherPay.volume += rev;
    }
  }
  const payments = PAY_ROWS.map((r) => ({
    ...payTot[r.id],
    spark: keys.map((k) => paySpark[r.id][k] || 0),
  }));
  if (otherPay.count) {
    payments.push({ ...otherPay, spark: keys.map(() => 0) });
  }

  const campaignPerf = camps.map((c) => {
    const code = c.code;
    const hit = live.filter((o) => {
      const blob = `${o.coupon || ""} ${o.note || ""} ${(o.notes || []).map((n) => n.text || n.body || "").join(" ")}`.toUpperCase();
      return blob.includes(code);
    });
    const sales = hit.length ? hit.reduce((s, o) => s + revenueOf(o), 0) : Number(c.sales) || 0;
    const used = hit.length || Number(c.used) || 0;
    return {
      code,
      title: c.title,
      type: c.type,
      used,
      sales,
      active: c.active !== false,
      limit: c.limit,
    };
  }).sort((a, b) => b.sales - a.sales);

  const pct = (nowV, was) => (was ? Math.round(((nowV - was) / was) * 100) : nowV ? 100 : 0);

  const cashPack = cashOf(root, { fromD, toD, g, keys, live, range, filt, catalog, ciro, itemCost });
  const cities = [...new Set(orders.map((o) => strCity(o.address?.city)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));

  return {
    from: ymd(fromD),
    to: ymd(addDays(toD, -1)),
    grain: g,
    totals: {
      ciro,
      net,
      orders: live.length,
      aov,
      perOrder: aov,
      returns: returned.length,
      cancels: cancelled.length,
      returnRate,
      newCustomers: newCust,
      returningCustomers: retCust,
      customers: newCust + retCust,
      volume: live.reduce((s, o) => s + (o.items || []).reduce((n, i) => n + i.qty, 0), 0),
      cost: itemCost,
      campaignSales: campaignPerf.reduce((s, c) => s + c.sales, 0),
    },
    delta: {
      ciro: pct(ciro, prevCiro),
      net: pct(net, prevNet),
      orders: pct(live.length, prevLive.length),
      aov: pct(aov, prevLive.length ? prevCiro / prevLive.length : 0),
      returnRate: pct(returnRate, (() => {
        const pr = prev.filter((o) => o.status === "return").length;
        const pd = prevLive.length + pr;
        return pd ? (pr / pd) * 100 : 0;
      })()),
      newCustomers: pct(newCust, 0),
    },
    series,
    payments,
    top,
    bottom,
    products: byProfit,
    campaigns: campaignPerf,
    acquisition: { new: newCust, returning: retCust },
    cash: cashPack.cash,
    flow: cashPack.flow,
    gelir: cashPack.gelir,
    gider: cashPack.gider,
    pnl: cashPack.pnl,
    moves: cashPack.moves,
    orderRows: live.slice(0, 200).map(orderRow),
    cities,
    filters: filt,
    cats: { in: IN_CATS, out: OUT_CATS },
  };
}

function strCity(v) {
  return String(v || "").trim().slice(0, 40);
}

function orderRow(o) {
  return {
    id: o.id,
    at: o.createdAt,
    name: o.customer?.name || "",
    phone: o.customer?.phone || "",
    city: o.address?.city || "",
    payment: o.payment || "",
    pay: payBucket(o.payment),
    status: o.status,
    paid: !!o.paid,
    total: revenueOf(o),
    items: (o.items || []).map((i) => `${i.qty}× ${i.name}`).join(", "),
  };
}

function cashOf(root, { fromD, toD, g, keys, live, range, filt, catalog, ciro, itemCost }) {
  const paid = live.filter((o) => o.paid);
  const txs = (loadPayments(root).txs || []).filter((t) => {
    const d = parseDate(t.at);
    return d >= fromD && d < toD;
  });
  const refundIds = new Set();
  const moves = [];

  for (const o of paid) {
    const cat = payBucket(o.payment);
    moves.push({
      id: `in-${o.id}`,
      at: o.createdAt,
      dir: "in",
      cat,
      catLabel: catLabel(cat, "in"),
      amount: revenueOf(o),
      method: o.payment || "",
      note: `${o.customer?.name || "Sipariş"} #${o.id}`,
      ref: o.id,
      source: "order",
    });
  }

  for (const t of txs.filter((x) => x.type === "refund")) {
    refundIds.add(String(t.orderId || ""));
    moves.push({
      id: t.id || `rf-${t.orderId}`,
      at: t.at,
      dir: "out",
      cat: "iade",
      catLabel: catLabel("iade", "out"),
      amount: Number(t.amount) || 0,
      method: t.method || "",
      note: t.note || `İade #${t.orderId || ""}`,
      ref: t.orderId || "",
      source: "refund",
    });
  }
  for (const o of range.filter((x) => x.status === "return" && !refundIds.has(String(x.id)))) {
    moves.push({
      id: `ret-${o.id}`,
      at: o.createdAt,
      dir: "out",
      cat: "iade",
      catLabel: catLabel("iade", "out"),
      amount: revenueOf(o),
      method: o.payment || "",
      note: `İade #${o.id}`,
      ref: o.id,
      source: "return",
    });
  }

  for (const t of txs.filter((x) => x.type === "charge" && x.status === "paid" && Number(x.fee) > 0)) {
    moves.push({
      id: `fee-${t.id}`,
      at: t.at,
      dir: "out",
      cat: "komisyon",
      catLabel: catLabel("komisyon", "out"),
      amount: Number(t.fee) || 0,
      method: t.method || "",
      note: `Komisyon #${t.orderId || ""}`,
      ref: t.orderId || "",
      source: "fee",
    });
  }

  for (const m of loadCash(root).movements) {
    const d = parseDate(m.at);
    if (d < fromD || d >= toD) continue;
    if (filt.pay && filt.pay !== "all" && m.dir === "in" && m.cat !== filt.pay && payBucket(m.method) !== filt.pay) continue;
    if (filt.q) {
      const s = filt.q.toLocaleLowerCase("tr");
      if (!`${m.note} ${m.cat} ${m.ref}`.toLocaleLowerCase("tr").includes(s)) continue;
    }
    moves.push({
      ...m,
      catLabel: catLabel(m.cat, m.dir),
    });
  }

  moves.sort((a, b) => String(b.at).localeCompare(String(a.at)));

  const cashIn = moves.filter((m) => m.dir === "in").reduce((s, m) => s + m.amount, 0);
  const cashOut = moves.filter((m) => m.dir === "out").reduce((s, m) => s + m.amount, 0);
  const refunds = moves.filter((m) => m.cat === "iade").reduce((s, m) => s + m.amount, 0);
  const commission = moves.filter((m) => m.cat === "komisyon").reduce((s, m) => s + m.amount, 0);
  const expenses = moves.filter((m) => m.dir === "out" && m.cat !== "iade" && m.cat !== "komisyon").reduce((s, m) => s + m.amount, 0);
  const gross = (ciro || 0) - (itemCost || 0);
  const profit = gross - refunds - commission - expenses;

  const flowMap = Object.fromEntries(keys.map((k) => [k, { key: k, label: "", in: 0, out: 0 }]));
  for (const k of keys) if (flowMap[k]) flowMap[k].label = bucketLabel(k, g);
  for (const m of moves) {
    const k = bucketKey(parseDate(m.at), g);
    if (!flowMap[k]) continue;
    if (m.dir === "in") flowMap[k].in += m.amount;
    else flowMap[k].out += m.amount;
  }

  function group(dir, list) {
    const tot = Object.fromEntries(list.map((c) => [c.id, { ...c, amount: 0, count: 0 }]));
    for (const m of moves.filter((x) => x.dir === dir)) {
      const id = tot[m.cat] ? m.cat : dir === "in" ? "diger-gelir" : "diger-gider";
      if (!tot[id]) continue;
      tot[id].amount += m.amount;
      tot[id].count += 1;
    }
    return list.map((c) => tot[c.id]).filter((c) => c.amount > 0 || ["cash", "card", "transfer", "cod", "iade", "komisyon"].includes(c.id));
  }

  return {
    cash: {
      in: cashIn,
      out: cashOut,
      net: cashIn - cashOut,
      inCount: moves.filter((m) => m.dir === "in").length,
      outCount: moves.filter((m) => m.dir === "out").length,
    },
    flow: keys.map((k) => flowMap[k]),
    gelir: group("in", IN_CATS),
    gider: group("out", OUT_CATS),
    pnl: {
      ciro,
      cost: itemCost,
      gross,
      refunds,
      commission,
      expenses,
      profit,
    },
    moves: moves.slice(0, 400),
  };
}

function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function csvCell(s) {
  const t = String(s ?? "");
  return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

export function reportsCsv(rep) {
  const t = rep.totals || {};
  const c = rep.cash || {};
  const p = rep.pnl || {};
  const lines = [
    ["Rapor", rep.from, rep.to].map(csvCell).join(";"),
    ["Giren", Math.round(c.in || 0)].join(";"),
    ["Çıkan", Math.round(c.out || 0)].join(";"),
    ["Nakit net", Math.round(c.net || 0)].join(";"),
    ["Ciro", Math.round(t.ciro || 0)].join(";"),
    ["Maliyet", Math.round(t.cost || 0)].join(";"),
    ["Brüt kâr", Math.round(p.gross || 0)].join(";"),
    ["İade", Math.round(p.refunds || 0)].join(";"),
    ["Komisyon", Math.round(p.commission || 0)].join(";"),
    ["Gider", Math.round(p.expenses || 0)].join(";"),
    ["Net kâr", Math.round(p.profit || 0)].join(";"),
    "",
    "Tarih;Yön;Kategori;Tutar;Yöntem;Açıklama;Ref",
    ...(rep.moves || []).map((m) =>
      [m.at?.slice(0, 16), m.dir === "in" ? "Giren" : "Çıkan", m.catLabel || m.cat, Math.round(m.amount), m.method, m.note, m.ref].map(csvCell).join(";"),
    ),
    "",
    "Sipariş;Tarih;Müşteri;Şehir;Ödeme;Durum;Tutar;Ürünler",
    ...(rep.orderRows || []).map((o) =>
      [o.id, o.at?.slice(0, 16), o.name, o.city, o.payment, o.status, Math.round(o.total), o.items].map(csvCell).join(";"),
    ),
    "",
    "Ürün;Adet;Ciro;Kâr;Marj",
    ...(rep.products || []).map((x) => [x.name, x.qty, Math.round(x.revenue), Math.round(x.profit), `${x.margin}%`].map(csvCell).join(";")),
  ];
  return "\ufeff" + lines.join("\n");
}

function sheet(name, head, rows) {
  const cells = (arr) => arr.map((v) => `<Cell><Data ss:Type="String">${escXml(v)}</Data></Cell>`).join("");
  const body = [`<Row>${cells(head)}</Row>`, ...rows.map((r) => `<Row>${cells(r)}</Row>`)].join("");
  return `<Worksheet ss:Name="${escXml(name)}"><Table>${body}</Table></Worksheet>`;
}

export function reportsExcel(rep) {
  const t = rep.totals || {};
  const c = rep.cash || {};
  const p = rep.pnl || {};
  const ozet = [
    ["Giren", Math.round(c.in || 0)],
    ["Çıkan", Math.round(c.out || 0)],
    ["Nakit net", Math.round(c.net || 0)],
    ["Ciro", Math.round(t.ciro || 0)],
    ["Maliyet", Math.round(t.cost || 0)],
    ["Brüt kâr", Math.round(p.gross || 0)],
    ["İade", Math.round(p.refunds || 0)],
    ["Komisyon", Math.round(p.commission || 0)],
    ["Gider", Math.round(p.expenses || 0)],
    ["Net kâr", Math.round(p.profit || 0)],
    ["Sipariş", t.orders || 0],
  ];
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${sheet("Ozet", ["Kalem", "Tutar"], ozet)}
${sheet("Nakit", ["Tarih", "Yön", "Kategori", "Tutar", "Yöntem", "Açıklama", "Ref"], (rep.moves || []).map((m) => [m.at?.slice(0, 16), m.dir === "in" ? "Giren" : "Çıkan", m.catLabel || m.cat, Math.round(m.amount), m.method, m.note, m.ref]))}
${sheet("Siparisler", ["No", "Tarih", "Müşteri", "Şehir", "Ödeme", "Durum", "Tutar", "Ürünler"], (rep.orderRows || []).map((o) => [o.id, o.at?.slice(0, 16), o.name, o.city, o.payment, o.status, Math.round(o.total), o.items]))}
${sheet("Urunler", ["Ürün", "Adet", "Ciro", "Kâr", "Marj"], (rep.products || []).map((x) => [x.name, x.qty, Math.round(x.revenue), Math.round(x.profit), `${x.margin}%`]))}
</Workbook>`;
  return xml;
}

export function reportsPrintHtml(rep, brand = "Mağaza") {
  const t = rep.totals || {};
  const c = rep.cash || {};
  const p = rep.pnl || {};
  const money = (n) => `${Math.round(Number(n) || 0).toLocaleString("tr-TR")} ₺`;
  const rows = (rep.moves || [])
    .slice(0, 80)
    .map(
      (m) =>
        `<tr><td>${escXml(m.at?.slice(0, 10))}</td><td>${m.dir === "in" ? "Giren" : "Çıkan"}</td><td>${escXml(m.catLabel)}</td><td>${escXml(money(m.amount))}</td><td>${escXml(m.note)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>Rapor ${escXml(rep.from)} – ${escXml(rep.to)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:24px}
  h1{font-size:22px;margin:0 0 4px}
  .sub{color:#555;margin-bottom:16px}
  .kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}
  .k{border:1px solid #ddd;border-radius:10px;padding:10px}
  .k b{display:block;font-size:18px;margin-top:4px}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th,td{border-bottom:1px solid #eee;padding:6px 4px;text-align:left}
  th{color:#666;font-weight:600}
  @media print{.bar{display:none} body{margin:12px}}
  .bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
  .bar button{padding:8px 14px;border:0;background:#111;color:#fff;border-radius:999px;cursor:pointer}
</style></head><body>
<div class="bar"><span></span><button onclick="window.print()">Yazdır / PDF kaydet</button></div>
<h1>${escXml(brand)} — nakit akışı</h1>
<p class="sub">${escXml(rep.from)} — ${escXml(rep.to)}</p>
<div class="kpis">
  <div class="k">Giren<b>${escXml(money(c.in))}</b></div>
  <div class="k">Çıkan<b>${escXml(money(c.out))}</b></div>
  <div class="k">Nakit net<b>${escXml(money(c.net))}</b></div>
  <div class="k">Ciro<b>${escXml(money(t.ciro))}</b></div>
  <div class="k">Maliyet<b>${escXml(money(t.cost))}</b></div>
  <div class="k">Net kâr<b>${escXml(money(p.profit))}</b></div>
</div>
<h2>Hareketler</h2>
<table><thead><tr><th>Tarih</th><th>Yön</th><th>Kategori</th><th>Tutar</th><th>Açıklama</th></tr></thead><tbody>${rows}</tbody></table>
<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250));</script>
</body></html>`;
}

const CHROME = "/root/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome";

export async function reportsPdf(rep, brand) {
  const html = reportsPrintHtml(rep, brand);
  if (!fs.existsSync(CHROME)) return { html };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rapor-"));
  const htmlFile = path.join(dir, "r.html");
  const pdfFile = path.join(dir, "r.pdf");
  fs.writeFileSync(htmlFile, html);
  try {
    await new Promise((resolve, reject) => {
      const p = spawn(
        CHROME,
        ["--headless=new", "--no-sandbox", "--disable-gpu", `--print-to-pdf=${pdfFile}`, "--no-pdf-header-footer", `file://${htmlFile}`],
        { stdio: "ignore" },
      );
      const t = setTimeout(() => {
        p.kill("SIGKILL");
        reject(new Error("pdf timeout"));
      }, 20000);
      p.on("exit", (code) => {
        clearTimeout(t);
        if (code === 0 && fs.existsSync(pdfFile)) resolve();
        else reject(new Error("pdf"));
      });
      p.on("error", reject);
    });
    return { pdf: fs.readFileSync(pdfFile) };
  } catch {
    return { html };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* */
    }
  }
}
