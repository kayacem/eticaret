import { createHash, randomBytes, randomInt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { featureOn } from "./grow.mjs";
import { adjustMemberCredit, walletRefundedAlready } from "./members.mjs";
import { loadSettings, sendSms } from "./notify.mjs";
import { loadOps, patchOrder } from "./ops.mjs";

const PROVIDERS = ["iyzico", "paytr", "stripe"];
const METHODS = ["card", "transfer", "cod", "wallet"];
const SECRET_KEYS = {
  iyzico: ["apiKey", "secretKey"],
  paytr: ["merchantKey", "merchantSalt"],
  stripe: ["secretKey", "webhookSecret"],
};
const MASK = "••••";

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

function nid(prefix = "tx") {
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

export function paymentsPath(root) {
  return path.join(root, "data", "payments.json");
}

function emptyProvider(id) {
  const base = {
    id,
    enabled: false,
    mode: "test",
    feePct: id === "paytr" ? 2.49 : 2.99,
    feeFixed: id === "stripe" ? 1.5 : 0,
  };
  if (id === "iyzico") return { ...base, apiKey: "", secretKey: "", merchantId: "" };
  if (id === "paytr") return { ...base, merchantId: "", merchantKey: "", merchantSalt: "" };
  return { ...base, publishableKey: "", secretKey: "", webhookSecret: "" };
}

function emptyMethods() {
  return {
    card: {
      enabled: false,
      provider: "iyzico",
      title: "Kredi kartı",
      installment: false,
    },
    transfer: {
      enabled: false,
      title: "Havale / EFT",
      fee: 0,
      iban: "",
      accountName: "",
      bank: "",
      instruction: "Açıklamaya sipariş numarasını yazın.",
    },
    cod: {
      enabled: false,
      title: "Kapıda ödeme",
      fee: 0,
      cash: true,
      cardOnDelivery: false,
      waToken: "",
      waPhoneId: "",
    },
    wallet: {
      enabled: false,
      title: "Bakiyeyle öde",
    },
  };
}

function parsePay(payment) {
  const s = str(payment, 40);
  const low = s.toLocaleLowerCase("tr");
  if (low.includes("nakit") || low.includes("cash")) return { method: "cash", provider: "manual", label: "Nakit" };
  if (low.includes("bakiye") || low.includes("wallet")) return { method: "wallet", provider: "manual", label: "Bakiye" };
  if (low.includes("havale") || low.includes("eft")) return { method: "transfer", provider: "manual", label: "Havale" };
  if (low.includes("kapı") || low.includes("kapi")) return { method: "cod", provider: "manual", label: "Kapıda" };
  if (low.includes("paytr")) return { method: "card", provider: "paytr", label: "PayTR" };
  if (low.includes("stripe")) return { method: "card", provider: "stripe", label: "Stripe" };
  if (low.includes("iyzico")) return { method: "card", provider: "iyzico", label: "iyzico" };
  if (low.includes("kart") || low.includes("card")) return { method: "card", provider: "iyzico", label: "Kart" };
  if (low.includes("whats")) return { method: "whatsapp", provider: "manual", label: "WhatsApp" };
  return { method: "other", provider: "manual", label: s || "Diğer" };
}

function feeOf(cfg, provider, amount) {
  if (!provider || provider === "manual") return 0;
  const p = cfg.providers?.[provider];
  if (!p) return 0;
  return money(amount * (num(p.feePct) / 100) + num(p.feeFixed));
}

function txFromOrder(cfg, o) {
  const info = parsePay(o.payment);
  const amount = money(o.total);
  const failed = o.status === "cancel" && !o.paid && info.method === "card";
  const status = failed ? "failed" : o.paid ? "paid" : "pending";
  const type = failed ? "fail" : "charge";
  const fee = status === "paid" && info.method === "card" ? feeOf(cfg, info.provider, amount) : 0;
  return {
    id: nid("tx"),
    at: o.createdAt,
    type,
    status,
    method: info.method,
    provider: info.provider,
    orderId: o.id,
    amount,
    fee,
    net: money(amount - fee),
    currency: "TRY",
    providerRef: "",
    last4: "",
    brand: "",
    error: failed ? "Ödeme tamamlanmadı" : "",
    note: "",
    by: "sistem",
  };
}

function refundFromOrder(o) {
  if (o.status !== "return" || !o.paid) return null;
  const info = parsePay(o.payment);
  const amount = money(o.total);
  return {
    id: nid("rf"),
    at: o.createdAt,
    type: "refund",
    status: "refunded",
    method: info.method,
    provider: info.provider,
    orderId: o.id,
    amount,
    fee: 0,
    net: money(-amount),
    currency: "TRY",
    providerRef: "",
    last4: "",
    brand: "",
    error: "",
    note: "Sipariş iadesi",
    by: "sistem",
  };
}

function normalizeProvider(id, raw = {}) {
  const base = emptyProvider(id);
  const next = { ...base, ...raw, id };
  next.enabled = !!raw.enabled;
  next.mode = raw.mode === "live" ? "live" : "test";
  next.feePct = Math.max(0, num(raw.feePct, base.feePct));
  next.feeFixed = Math.max(0, money(raw.feeFixed ?? base.feeFixed));
  for (const k of Object.keys(base)) {
    if (typeof base[k] === "string" && k !== "id" && k !== "mode") next[k] = str(raw[k], 200);
  }
  return next;
}

function normalizeMethods(raw = {}) {
  const base = emptyMethods();
  return {
    card: {
      ...base.card,
      ...(raw.card || {}),
      enabled: !!(raw.card || {}).enabled,
      provider: PROVIDERS.includes((raw.card || {}).provider) ? raw.card.provider : "iyzico",
      title: str((raw.card || {}).title, 40) || base.card.title,
      installment: !!(raw.card || {}).installment,
    },
    transfer: {
      ...base.transfer,
      ...(raw.transfer || {}),
      enabled: (raw.transfer || {}).enabled !== false,
      title: str((raw.transfer || {}).title, 40) || base.transfer.title,
      fee: Math.max(0, money((raw.transfer || {}).fee)),
      iban: str((raw.transfer || {}).iban, 34).replace(/\s+/g, "").toUpperCase(),
      accountName: str((raw.transfer || {}).accountName, 80),
      bank: str((raw.transfer || {}).bank, 60),
      instruction: str((raw.transfer || {}).instruction, 240) || base.transfer.instruction,
    },
    cod: {
      ...base.cod,
      ...(raw.cod || {}),
      enabled: (raw.cod || {}).enabled !== false,
      title: str((raw.cod || {}).title, 40) || base.cod.title,
      fee: Math.max(0, money((raw.cod || {}).fee)),
      cash: (raw.cod || {}).cash !== false,
      cardOnDelivery: !!(raw.cod || {}).cardOnDelivery,
      waToken: str((raw.cod || {}).waToken, 800),
      waPhoneId: str((raw.cod || {}).waPhoneId, 40).replace(/\D/g, ""),
    },
    wallet: {
      ...base.wallet,
      ...(raw.wallet || {}),
      enabled: !!(raw.wallet || {}).enabled,
      title: str((raw.wallet || {}).title, 40) || base.wallet.title,
    },
  };
}

function normalizeTx(t) {
  return {
    id: str(t?.id, 40) || nid("tx"),
    at: t?.at || new Date().toISOString(),
    type: ["charge", "fail", "refund", "commission", "confirm"].includes(t?.type) ? t.type : "charge",
    status: ["pending", "paid", "failed", "refunded"].includes(t?.status) ? t.status : "pending",
    method: str(t?.method, 20) || "other",
    provider: str(t?.provider, 20) || "manual",
    orderId: str(t?.orderId, 24),
    amount: money(t?.amount),
    fee: money(t?.fee),
    net: money(t?.net ?? num(t?.amount) - num(t?.fee)),
    currency: "TRY",
    providerRef: str(t?.providerRef, 80),
    last4: str(t?.last4, 4).replace(/\D/g, "").slice(-4),
    brand: str(t?.brand, 20),
    error: str(t?.error, 160),
    note: str(t?.note, 240),
    by: str(t?.by, 40) || "sistem",
  };
}

function defaultCfg() {
  return {
    providers: Object.fromEntries(PROVIDERS.map((id) => [id, emptyProvider(id)])),
    methods: emptyMethods(),
    txs: [],
  };
}

function readFile(root) {
  const file = paymentsPath(root);
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function writeCfg(root, cfg) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(paymentsPath(root), JSON.stringify(cfg, null, 2) + "\n");
}

function seedTxs(cfg, root) {
  const orders = loadOps(root).orders || [];
  const txs = [];
  for (const o of orders) {
    txs.push(txFromOrder(cfg, o));
    const rf = refundFromOrder(o);
    if (rf) txs.push(rf);
  }
  return txs;
}

export function ensurePayments(root) {
  const file = paymentsPath(root);
  if (!fs.existsSync(file)) {
    const cfg = defaultCfg();
    cfg.txs = process.env.SEED_MODE === "empty" ? [] : seedTxs(cfg, root);
    writeCfg(root, cfg);
  }
  return file;
}

export function loadPayments(root) {
  ensurePayments(root);
  const raw = readFile(root) || defaultCfg();
  const cfg = defaultCfg();
  cfg.providers = Object.fromEntries(PROVIDERS.map((id) => [id, normalizeProvider(id, raw.providers?.[id])]));
  cfg.methods = normalizeMethods(raw.methods);
  cfg.txs = (raw.txs || []).map(normalizeTx);
  return cfg;
}

function savePayments(root, cfg) {
  writeCfg(root, {
    providers: cfg.providers,
    methods: cfg.methods,
    txs: cfg.txs,
  });
}

function publicProvider(p) {
  const out = { ...p };
  for (const k of SECRET_KEYS[p.id] || []) {
    if (out[k]) out[k] = maskSecret(out[k]);
  }
  out.ready = providerReady(p);
  return out;
}

function providerReady(p) {
  if (!p) return false;
  if (p.id === "iyzico") return !!(p.apiKey && p.secretKey);
  if (p.id === "paytr") return !!(p.merchantId && p.merchantKey && p.merchantSalt);
  if (p.id === "stripe") return !!(p.secretKey && (p.secretKey.startsWith("sk_") || p.secretKey.includes("•")));
  return false;
}

function providerReadyRaw(p) {
  if (!p) return false;
  if (p.id === "iyzico") return !!(p.apiKey && p.secretKey && !isMasked(p.apiKey) && !isMasked(p.secretKey));
  if (p.id === "paytr") return !!(p.merchantId && p.merchantKey && p.merchantSalt && !isMasked(p.merchantKey));
  if (p.id === "stripe") return !!(p.secretKey && p.secretKey.startsWith("sk_"));
  return false;
}

export function publicMethods(root) {
  const cfg = loadPayments(root);
  const cardProv = cfg.providers[cfg.methods.card.provider];
  return {
    card: {
      enabled: cfg.methods.card.enabled && !!cardProv?.enabled && providerReady(cardProv),
      title: cfg.methods.card.title,
      provider: cfg.methods.card.provider,
      providerLabel: cfg.methods.card.provider === "paytr" ? "PayTR" : cfg.methods.card.provider === "stripe" ? "Stripe" : "iyzico",
      installment: cfg.methods.card.installment,
    },
    transfer: {
      enabled: cfg.methods.transfer.enabled && !!String(cfg.methods.transfer.iban || "").trim(),
      title: cfg.methods.transfer.title,
      fee: cfg.methods.transfer.fee,
      iban: cfg.methods.transfer.iban,
      accountName: cfg.methods.transfer.accountName,
      bank: cfg.methods.transfer.bank,
      instruction: cfg.methods.transfer.instruction,
    },
    cod: {
      enabled: cfg.methods.cod.enabled,
      title: cfg.methods.cod.title,
      fee: cfg.methods.cod.fee,
      cash: cfg.methods.cod.cash,
      cardOnDelivery: cfg.methods.cod.cardOnDelivery,
    },
    wallet: {
      enabled: cfg.methods.wallet.enabled && featureOn(root, "members"),
      title: cfg.methods.wallet.title,
      members: featureOn(root, "members"),
    },
  };
}

function liveFlags(root, cfg) {
  const m = cfg.methods;
  const cardProv = cfg.providers[m.card.provider];
  return {
    card: !!(m.card.enabled && cardProv?.enabled && providerReady(cardProv)),
    transfer: !!(m.transfer.enabled && String(m.transfer.iban || "").trim()),
    cod: !!m.cod.enabled,
    wallet: !!(m.wallet.enabled && featureOn(root, "members")),
  };
}

function anyLive(root, cfg) {
  const f = liveFlags(root, cfg);
  return f.card || f.transfer || f.cod || f.wallet;
}

function anyOn(methods) {
  return !!(methods.card.enabled || methods.transfer.enabled || methods.cod.enabled || methods.wallet.enabled);
}

function reportOf(cfg) {
  const txs = cfg.txs;
  const paid = txs.filter((t) => t.type === "charge" && t.status === "paid");
  const pending = txs.filter((t) => t.status === "pending");
  const failed = txs.filter((t) => t.status === "failed" || t.type === "fail");
  const refunds = txs.filter((t) => t.type === "refund");
  const volume = paid.reduce((s, t) => s + t.amount, 0);
  const commission = paid.reduce((s, t) => s + t.fee, 0);
  const refunded = refunds.reduce((s, t) => s + t.amount, 0);
  const byMethod = {};
  const byProvider = {};
  for (const t of paid) {
    byMethod[t.method] = byMethod[t.method] || { id: t.method, count: 0, volume: 0, fee: 0 };
    byMethod[t.method].count += 1;
    byMethod[t.method].volume += t.amount;
    byMethod[t.method].fee += t.fee;
    byProvider[t.provider] = byProvider[t.provider] || { id: t.provider, count: 0, volume: 0, fee: 0 };
    byProvider[t.provider].count += 1;
    byProvider[t.provider].volume += t.amount;
    byProvider[t.provider].fee += t.fee;
  }
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const inM = (t) => {
      const x = new Date(t.at);
      return x >= d && x < to;
    };
    const vol = paid.filter(inM).reduce((s, t) => s + t.amount, 0);
    const fee = paid.filter(inM).reduce((s, t) => s + t.fee, 0);
    const rf = refunds.filter(inM).reduce((s, t) => s + t.amount, 0);
    months.push({
      label: d.toLocaleDateString("tr-TR", { month: "short" }),
      volume: money(vol),
      fee: money(fee),
      refund: money(rf),
    });
  }
  return {
    totals: {
      volume: money(volume),
      pending: pending.length,
      failed: failed.length,
      refunded: money(refunded),
      refundCount: refunds.length,
      commission: money(commission),
      net: money(volume - commission - refunded),
      paidCount: paid.length,
      txCount: txs.length,
    },
    byMethod: Object.values(byMethod).map((x) => ({ ...x, volume: money(x.volume), fee: money(x.fee) })),
    byProvider: Object.values(byProvider).map((x) => ({ ...x, volume: money(x.volume), fee: money(x.fee) })),
    months,
  };
}

function withOrderInfo(root, txs) {
  const orders = loadOps(root).orders || [];
  const byId = Object.fromEntries(orders.map((o) => [String(o.id), o]));
  return txs.map((t) => {
    const o = byId[String(t.orderId)];
    if (!o) return t;
    const line = str(o.address?.line, 80);
    const city = str(o.address?.city, 40);
    return {
      ...t,
      customer: str(o.customer?.name, 80),
      phone: str(o.customer?.phone, 20),
      address: [line, city].filter(Boolean).join(" · "),
      receipt: str(o.receipt, 160),
      invoiceType: o.invoice?.type === "kurumsal" ? "kurumsal" : "bireysel",
      company: str(o.invoice?.name, 80),
      taxNo: str(o.invoice?.taxNo, 11),
      taxOffice: str(o.invoice?.taxOffice, 80),
    };
  });
}

export function viewPayments(root) {
  const cfg = loadPayments(root);
  const methods = {
    ...cfg.methods,
    cod: { ...cfg.methods.cod, waToken: cfg.methods.cod.waToken ? MASK : "" },
  };
  return {
    providers: Object.fromEntries(PROVIDERS.map((id) => [id, publicProvider(cfg.providers[id])])),
    methods,
    members: featureOn(root, "members"),
    live: liveFlags(root, cfg),
    txs: withOrderInfo(root, [...cfg.txs].sort((a, b) => String(b.at).localeCompare(String(a.at)))),
    report: reportOf(cfg),
  };
}

function keepSecret(prev, next, keys) {
  const out = { ...next };
  for (const k of keys) {
    if (isMasked(next[k])) out[k] = prev[k] || "";
  }
  return out;
}

export function saveProviders(root, body) {
  const cfg = loadPayments(root);
  const incoming = body?.providers || body || {};
  for (const id of PROVIDERS) {
    if (!incoming[id]) continue;
    const merged = keepSecret(cfg.providers[id], incoming[id], SECRET_KEYS[id]);
    cfg.providers[id] = normalizeProvider(id, { ...cfg.providers[id], ...merged, id });
  }
  savePayments(root, cfg);
  return viewPayments(root);
}

export function saveMethods(root, body) {
  const cfg = loadPayments(root);
  const incoming = body?.methods || body || {};
  if (incoming.cod && isMasked(incoming.cod.waToken)) {
    incoming.cod = { ...incoming.cod, waToken: cfg.methods.cod.waToken };
  }
  const next = normalizeMethods({
    ...cfg.methods,
    ...incoming,
    card: { ...cfg.methods.card, ...(incoming.card || {}) },
    transfer: { ...cfg.methods.transfer, ...(incoming.transfer || {}) },
    cod: { ...cfg.methods.cod, ...(incoming.cod || {}) },
    wallet: { ...cfg.methods.wallet, ...(incoming.wallet || {}) },
  });
  if (!anyOn(next)) return { error: "one" };
  if (next.card.enabled) {
    const p = cfg.providers[next.card.provider];
    if (!p?.enabled) return { error: "provider" };
  }
  const trial = { ...cfg, methods: next };
  if (!anyLive(root, trial)) return { error: "live" };
  cfg.methods = next;
  savePayments(root, cfg);
  return viewPayments(root);
}

export async function testProvider(root, id) {
  const cfg = loadPayments(root);
  const p = cfg.providers[id];
  if (!p) return { error: "provider" };
  if (id === "stripe") {
    if (!p.secretKey || isMasked(p.secretKey)) return { ok: false, error: "key" };
    if (!p.secretKey.startsWith("sk_")) return { ok: false, error: "format" };
    return { ok: true, mode: p.secretKey.startsWith("sk_test") ? "test" : "live" };
  }
  if (id === "iyzico") {
    if (!p.apiKey || !p.secretKey || isMasked(p.secretKey)) return { ok: false, error: "key" };
    return { ok: true, mode: p.mode };
  }
  if (id === "paytr") {
    const { testPaytr } = await import("./paytr.mjs");
    return testPaytr(root);
  }
  return { error: "provider" };
}

function addTx(cfg, tx) {
  cfg.txs.unshift(normalizeTx(tx));
}

function orderTxs(cfg, orderId) {
  return cfg.txs.filter((t) => t.orderId === orderId);
}

export function recordCheckout(root, order, method, extra = {}) {
  const cfg = loadPayments(root);
  const map = {
    card: { method: "card", provider: cfg.methods.card.provider, label: "Kart" },
    transfer: { method: "transfer", provider: "manual", label: "Havale" },
    cod: { method: "cod", provider: "manual", label: "Kapıda" },
    wallet: { method: "wallet", provider: "manual", label: "Bakiye" },
    whatsapp: { method: "whatsapp", provider: "manual", label: "WhatsApp" },
  };
  const info = map[method] || parsePay(order.payment);
  const amount = money(order.total);
  const pendingCard = info.method === "card";
  const tx = normalizeTx({
    id: nid("tx"),
    at: order.createdAt,
    type: pendingCard ? "charge" : "charge",
    status: order.paid ? "paid" : "pending",
    method: info.method,
    provider: info.provider,
    orderId: order.id,
    amount,
    fee: order.paid ? feeOf(cfg, info.provider, amount) : 0,
    net: amount,
    last4: str(extra.last4, 4).replace(/\D/g, "").slice(-4),
    brand: str(extra.brand, 20),
    providerRef: str(extra.providerRef, 80),
    note: extra.note || "",
    by: "vitrin",
  });
  addTx(cfg, tx);
  savePayments(root, cfg);
  return tx;
}

export function checkoutPlan(root, method, itemsTotal) {
  const cfg = loadPayments(root);
  const pub = publicMethods(root);
  const m = METHODS.includes(method) ? method : "";
  if (!m) return { error: "method" };
  if (!pub[m]?.enabled) return { error: "method" };
  if (m === "wallet") {
    return {
      ok: true,
      method: m,
      fee: 0,
      total: money(itemsTotal),
      payment: "Bakiye",
      paid: true,
    };
  }
  if (m === "card") {
    const p = cfg.providers[cfg.methods.card.provider];
    if (!p?.enabled) return { error: "provider" };
    const label = cfg.methods.card.provider === "paytr" ? "PayTR" : cfg.methods.card.provider === "stripe" ? "Stripe" : "Kart";
    return {
      ok: true,
      method: m,
      fee: 0,
      total: money(itemsTotal),
      payment: label,
      paid: false,
      provider: cfg.methods.card.provider,
      waitProvider: !providerReadyRaw(p),
      installment: !!cfg.methods.card.installment,
    };
  }
  if (m === "transfer") {
    return {
      ok: true,
      method: m,
      fee: money(cfg.methods.transfer.fee),
      total: money(itemsTotal + cfg.methods.transfer.fee),
      payment: "Havale",
      paid: false,
      bank: {
        iban: cfg.methods.transfer.iban,
        accountName: cfg.methods.transfer.accountName,
        bank: cfg.methods.transfer.bank,
        instruction: cfg.methods.transfer.instruction,
      },
    };
  }
  return {
    ok: true,
    method: m,
    fee: money(cfg.methods.cod.fee),
    total: money(itemsTotal + cfg.methods.cod.fee),
    payment: "Kapıda",
    paid: false,
  };
}

export function confirmPayment(root, { orderId, txId, by = "Yönetici" }) {
  const cfg = loadPayments(root);
  let tx = txId ? cfg.txs.find((t) => t.id === txId) : null;
  if (!tx && orderId) {
    tx = orderTxs(cfg, orderId).find((t) => t.type === "charge" && t.status === "pending");
  }
  if (!tx) return { error: "missing" };
  if (tx.status === "paid") return { error: "paid" };
  tx.status = "paid";
  tx.type = "charge";
  tx.fee = feeOf(cfg, tx.provider, tx.amount);
  tx.net = money(tx.amount - tx.fee);
  tx.by = str(by, 40);
  tx.note = tx.note || "Manuel onay";
  savePayments(root, cfg);
  if (tx.orderId) patchOrder(root, tx.orderId, { paid: true }, by);
  return { ok: true, tx };
}

export function failPayment(root, { orderId, txId, error, by = "Yönetici" }) {
  const cfg = loadPayments(root);
  let tx = txId ? cfg.txs.find((t) => t.id === txId) : null;
  if (!tx && orderId) tx = orderTxs(cfg, orderId).find((t) => t.type === "charge");
  if (!tx) return { error: "missing" };
  tx.status = "failed";
  tx.type = "fail";
  tx.error = str(error, 160) || "Ödeme başarısız";
  tx.by = str(by, 40);
  savePayments(root, cfg);
  if (tx.orderId) patchOrder(root, tx.orderId, { paid: false }, by);
  return { ok: true, tx };
}

export function refundPayment(root, { orderId, amount, note, by = "Yönetici" }) {
  const cfg = loadPayments(root);
  const charges = orderTxs(cfg, orderId).filter((t) => t.type === "charge" && t.status === "paid");
  if (!charges.length) return { error: "unpaid" };
  const already = orderTxs(cfg, orderId).filter((t) => t.type === "refund").reduce((s, t) => s + t.amount, 0);
  const paid = charges.reduce((s, t) => s + t.amount, 0);
  const want = amount == null || amount === "" ? paid - already : money(amount);
  if (want <= 0) return { error: "amount" };
  if (want > money(paid - already) + 0.009) return { error: "over" };
  const src = charges[0];
  const tx = normalizeTx({
    id: nid("rf"),
    type: "refund",
    status: "refunded",
    method: src.method,
    provider: src.provider,
    orderId,
    amount: want,
    fee: 0,
    net: money(-want),
    last4: src.last4,
    brand: src.brand,
    providerRef: src.providerRef,
    note: str(note, 240) || "İade",
    by: str(by, 40),
  });
  addTx(cfg, tx);
  savePayments(root, cfg);
  creditWalletRefund(root, orderId, want, by);
  if (money(already + want) >= paid - 0.009) {
    patchOrder(root, orderId, { paid: false, status: "return" }, by);
  }
  return { ok: true, tx };
}

function creditWalletRefund(root, orderId, amount, by) {
  const order = (loadOps(root).orders || []).find((o) => o.id === orderId);
  if (!order?.memberId || money(amount) <= 0) return;
  const info = parsePay(order.payment);
  if (info.method !== "wallet") return;
  if (walletRefundedAlready(root, order.memberId, orderId)) return;
  adjustMemberCredit(root, order.memberId, amount, {
    note: "Sipariş iadesi",
    orderId,
    by: str(by, 40) || "Yönetici",
  });
}

export function onOrderPatched(root, prev, next, by = "Yönetici") {
  if (!prev || !next || next.error) return;
  const cfg = loadPayments(root);
  const charges = orderTxs(cfg, next.id).filter((t) => t.type === "charge" || t.type === "fail");
  let changed = false;
  if (typeof next.paid === "boolean" && next.paid !== prev.paid) {
    let tx = charges.find((t) => t.status === (next.paid ? "pending" : "paid")) || charges[0];
    if (!tx) {
      addTx(cfg, txFromOrder(cfg, next));
      changed = true;
    } else {
      tx.status = next.paid ? "paid" : "pending";
      if (next.paid) {
        tx.type = "charge";
        tx.fee = feeOf(cfg, tx.provider, tx.amount);
        tx.net = money(tx.amount - tx.fee);
      }
      tx.by = str(by, 40);
      changed = true;
    }
  }
  if (next.status === "return" && prev.status !== "return" && (next.paid || prev.paid)) {
    if (!orderTxs(cfg, next.id).some((t) => t.type === "refund")) {
      addTx(cfg, refundFromOrder(next) || {
        type: "refund",
        status: "refunded",
        method: parsePay(next.payment).method,
        provider: parsePay(next.payment).provider,
        orderId: next.id,
        amount: next.total,
        note: "Sipariş iadesi",
        by,
      });
      changed = true;
    }
    creditWalletRefund(root, next.id, next.total, by);
  }
  if (changed) savePayments(root, cfg);
}

export function rejectCardPayload(body) {
  if (!body || typeof body !== "object") return false;
  const keys = Object.keys(body).map((k) => k.toLowerCase().replace(/[^a-z]/g, ""));
  const ban = ["cardnumber", "cardno", "pan", "cvv", "cvc", "ccv", "cardcvc", "expiry", "expmonth", "expyear", "ccnumber"];
  return keys.some((k) => ban.includes(k));
}

const otpByPhone = new Map();
const otpByIp = new Map();

export function trPhone(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = "90" + d.slice(1);
  if (d.length === 10 && d.startsWith("5")) d = "90" + d;
  return d.slice(0, 15);
}

function shopName(root) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
    return str(c.brand?.name || c.shop?.name, 40) || "Mağaza";
  } catch {
    return "Mağaza";
  }
}

function pruneOtp() {
  const now = Date.now();
  for (const [k, rec] of otpByPhone) {
    if (rec.exp < now && rec.verifiedUntil < now) otpByPhone.delete(k);
  }
  for (const [k, rec] of otpByIp) {
    if (now - rec.t > 3600000) otpByIp.delete(k);
  }
}

export function otpFlood(ip) {
  const now = Date.now();
  const rec = otpByIp.get(ip) || { n: 0, t: now };
  if (now - rec.t > 3600000) {
    rec.n = 0;
    rec.t = now;
  }
  rec.n += 1;
  otpByIp.set(ip, rec);
  return rec.n > 30;
}

async function sendWhatsAppText(token, phoneId, to, text) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: false, body: text },
    }),
    signal: AbortSignal.timeout(12000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) return { ok: false, error: str(j.error?.message, 160) || `wa ${r.status}` };
  return { ok: true };
}

async function deliverOtp(root, phone, code) {
  const cfg = loadPayments(root);
  const name = shopName(root);
  const text = `${name} kapıda ödeme onay kodunuz: ${code}. 5 dakika geçerlidir. Bu kodu kimseyle paylaşmayın.`;
  const token = cfg.methods.cod.waToken;
  const phoneId = cfg.methods.cod.waPhoneId;
  if (token && phoneId) {
    const wa = await sendWhatsAppText(token, phoneId, phone, text);
    if (wa.ok) return { via: "whatsapp" };
  }
  try {
    const smsCfg = loadSettings(root);
    const sms = await sendSms(smsCfg, { to: phone, text });
    if (sms.ok) return { via: "sms" };
  } catch {
    /* */
  }
  return { via: "fail" };
}

export async function sendCheckoutOtp(root, phoneRaw) {
  pruneOtp();
  const phone = trPhone(phoneRaw);
  if (phone.length < 12) return { error: "phone" };
  const prev = otpByPhone.get(phone);
  if (prev?.sentAt && Date.now() - prev.sentAt < 45000) return { error: "wait" };
  const hourSends = (prev?.sends || []).filter((t) => Date.now() - t < 3600000);
  if (hourSends.length >= 8) return { error: "limit" };
  const code = String(randomInt(100000, 999999));
  const salt = randomBytes(8).toString("hex");
  const hash = createHash("sha256").update(`${code}:${salt}`).digest("hex");
  otpByPhone.set(phone, {
    hash,
    salt,
    exp: Date.now() + 5 * 60 * 1000,
    tries: 0,
    sentAt: Date.now(),
    verifiedUntil: 0,
    sends: [...hourSends, Date.now()],
  });
  const delivered = await deliverOtp(root, phone, code);
  if (delivered.via === "fail") {
    otpByPhone.delete(phone);
    return { error: "deliver" };
  }
  return { ok: true, via: delivered.via };
}

export function verifyCheckoutOtp(root, phoneRaw, codeRaw) {
  const phone = trPhone(phoneRaw);
  const rec = otpByPhone.get(phone);
  if (!rec || rec.exp < Date.now() || !rec.hash) return { error: "expired" };
  if (rec.tries >= 5) return { error: "tries" };
  rec.tries += 1;
  const hash = createHash("sha256").update(`${String(codeRaw || "").replace(/\D/g, "").slice(0, 6)}:${rec.salt}`).digest("hex");
  if (hash !== rec.hash) return { error: "code" };
  rec.hash = "";
  rec.verifiedUntil = Date.now() + 15 * 60 * 1000;
  return { ok: true };
}

export function consumeCodOtp(phoneRaw) {
  const phone = trPhone(phoneRaw);
  const rec = otpByPhone.get(phone);
  if (!rec || rec.verifiedUntil < Date.now()) return { error: "otp" };
  rec.verifiedUntil = 0;
  return { ok: true };
}

export function saveHavaleReceipt(root, body) {
  const raw = String(body?.receipt || body?.receiptData || "");
  if (!raw) return { error: "receipt" };
  const b64 = raw.includes(",") ? raw.split(",")[1] : raw;
  let buf;
  try {
    buf = Buffer.from(b64, "base64");
  } catch {
    return { error: "receipt" };
  }
  if (buf.length < 64 || buf.length > 5 * 1024 * 1024) return { error: "boyut" };
  const orig = String(body?.receiptName || "dekont.jpg").toLowerCase();
  const ext = orig.endsWith(".png")
    ? "png"
    : orig.endsWith(".webp")
      ? "webp"
      : orig.endsWith(".pdf")
        ? "pdf"
        : orig.endsWith(".jpeg") || orig.endsWith(".jpg")
          ? "jpg"
          : "";
  if (!ext) return { error: "type" };
  const name = `havale-${Date.now()}.${ext}`;
  const dir = path.join(root, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), buf);
  return { url: `/uploads/${name}` };
}

export { METHODS, PROVIDERS };
