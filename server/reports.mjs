import { COUNTED, loadOps } from "./ops.mjs";
import { loadCatalog } from "./catalog.mjs";
import { loadCampaigns } from "./campaigns.mjs";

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

export function computeReports(root, { from, to, grain } = {}) {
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
  const range = inRange(orders, fromD, toD);
  const prev = inRange(orders, prevFrom, prevTo);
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
  };
}
