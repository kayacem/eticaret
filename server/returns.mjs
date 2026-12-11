import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getOrder, patchOrder } from "./ops.mjs";
import { applyOrderStatusStock } from "./stock.mjs";
import { onOrderPatched } from "./payments.mjs";
import { onOrderCargo } from "./shipping.mjs";
import { onReturn } from "./notify.mjs";

const WINDOW_DAYS = 14;
const ELIGIBLE = new Set(["pending", "packing", "shipping", "complete"]);
const OPEN = new Set(["requested", "review", "approved", "in_transit", "received"]);
const SHIPPED = new Set(["shipping", "complete"]);

export const RETURN_ST = ["requested", "review", "approved", "in_transit", "received", "refunded", "rejected", "cancelled"];
export const REASONS = {
  changed: "Vazgeçtim",
  wrong: "Yanlış / eksik ürün",
  damaged: "Hasarlı geldi",
  defect: "Kusurlu",
  other: "Diğer",
};

function str(v, n = 160) {
  return String(v ?? "").trim().slice(0, n);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function nid() {
  return `rt-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

function phoneOk(order, phone) {
  const want = String(phone || "").replace(/\D/g, "");
  const have = String(order.customer?.phone || "").replace(/\D/g, "");
  if (want.length < 10 || !have) return false;
  return have.endsWith(want.slice(-10));
}

function deliveredAt(order) {
  const hit = [...(order.history || [])].reverse().find((h) => h.action === "status" && h.to === "complete");
  return hit?.at || order.createdAt;
}

export function returnPath(root) {
  return path.join(root, "data", "returns.json");
}

function emptyFile() {
  return { returns: [] };
}

function readFile(root) {
  try {
    return JSON.parse(fs.readFileSync(returnPath(root), "utf8"));
  } catch {
    return emptyFile();
  }
}

function writeFile(root, data) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(returnPath(root), JSON.stringify(data, null, 2) + "\n");
}

export function ensureReturns(root) {
  const file = returnPath(root);
  if (!fs.existsSync(file)) writeFile(root, emptyFile());
  return file;
}

function normalizeItems(list, order) {
  const catalog = new Map((order.items || []).map((i) => [i.slug, i]));
  const raw = Array.isArray(list) && list.length ? list : (order.items || []).map((i) => ({ slug: i.slug, qty: i.qty }));
  const out = [];
  for (const it of raw) {
    const src = catalog.get(str(it.slug, 80)) || (order.items || []).find((x) => x.name === str(it.name, 120));
    if (!src) continue;
    const max = Math.max(1, Math.round(num(src.qty) || 1));
    const qty = Math.min(max, Math.max(1, Math.round(num(it.qty) || max)));
    out.push({
      slug: src.slug,
      name: src.name,
      qty,
      price: num(src.price),
      image: src.image || "",
    });
  }
  return out;
}

function normalizeReturn(r, order) {
  const items = normalizeItems(r.items, order || { items: r.items || [] });
  const amount = items.reduce((s, i) => s + i.qty * i.price, 0) || num(r.amount);
  const reason = REASONS[r.reason] ? r.reason : "other";
  return {
    id: str(r.id, 40) || nid(),
    at: r.at || new Date().toISOString(),
    orderId: str(r.orderId, 24),
    status: RETURN_ST.includes(r.status) ? r.status : "requested",
    reason,
    reasonLabel: REASONS[reason],
    note: str(r.note, 400),
    rejectReason: str(r.rejectReason, 400),
    items,
    amount: Math.round(amount * 100) / 100,
    cargo: {
      company: str(r.cargo?.company, 40),
      tracking: str(r.cargo?.tracking, 40),
      trackUrl: str(r.cargo?.trackUrl, 240),
    },
    windowDays: WINDOW_DAYS,
    deadline: r.deadline || "",
    by: str(r.by, 40) || "müşteri",
    history: Array.isArray(r.history) ? r.history : [],
  };
}

export function loadReturns(root) {
  ensureReturns(root);
  const raw = readFile(root);
  return (raw.returns || []).map((r) => normalizeReturn(r, { items: r.items || [] }));
}

function saveReturns(root, list) {
  writeFile(root, { returns: list });
}

function openOf(list, orderId, exceptId) {
  return list.find((r) => r.orderId === orderId && OPEN.has(r.status) && r.id !== exceptId);
}

export function eligibility(root, order) {
  if (!order) return { ok: false, error: "yok" };
  if (!ELIGIBLE.has(order.status)) return { ok: false, error: "durum", status: order.status };
  const start = new Date(deliveredAt(order)).getTime();
  const deadline = new Date(start + WINDOW_DAYS * 86400000);
  if (Date.now() > deadline.getTime()) return { ok: false, error: "sure", deadline: deadline.toISOString() };
  const list = loadReturns(root);
  const open = openOf(list, order.id);
  if (open) return { ok: false, error: "acik", request: publicRequest(open), deadline: deadline.toISOString() };
  return {
    ok: true,
    deadline: deadline.toISOString(),
    windowDays: WINDOW_DAYS,
    needsShip: SHIPPED.has(order.status),
  };
}

function publicRequest(r) {
  if (!r) return null;
  return {
    id: r.id,
    status: r.status,
    reason: r.reason,
    reasonLabel: r.reasonLabel,
    note: r.note,
    rejectReason: r.rejectReason,
    items: r.items,
    amount: r.amount,
    cargo: r.cargo,
    at: r.at,
    deadline: r.deadline,
  };
}

export function publicTrack(root, order) {
  if (!order) return null;
  const list = loadReturns(root);
  const last = list.filter((r) => r.orderId === order.id).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  const el = eligibility(root, order);
  return {
    eligible: el.ok,
    eligibility: el.error || "",
    deadline: el.deadline || last?.deadline || "",
    windowDays: WINDOW_DAYS,
    needsShip: SHIPPED.has(order.status),
    request: publicRequest(last),
    reasons: Object.entries(REASONS).map(([id, label]) => ({ id, label })),
  };
}

export function lookupReturn(root, { id, phone }) {
  const order = getOrder(root, str(id, 24));
  if (!order || !phoneOk(order, phone)) return { error: "yok" };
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
    },
    return: publicTrack(root, order),
  };
}

export function requestReturn(root, { id, phone, items, reason, note }) {
  const order = getOrder(root, str(id, 24));
  if (!order || !phoneOk(order, phone)) return { error: "yok" };
  const el = eligibility(root, order);
  if (!el.ok) return { error: el.error, request: el.request, deadline: el.deadline };
  const row = normalizeReturn(
    {
      orderId: order.id,
      reason,
      note,
      items,
      deadline: el.deadline,
      by: "müşteri",
      history: [{ at: new Date().toISOString(), action: "requested", by: "müşteri" }],
    },
    order,
  );
  if (!row.items.length) return { error: "urun" };
  const list = loadReturns(root);
  list.unshift(row);
  saveReturns(root, list);
  patchOrder(root, order.id, { note: `İade talebi: ${row.reasonLabel}${row.note ? ` — ${row.note}` : ""}` }, "müşteri");
  onReturn(root, { orderId: order.id, amount: row.amount, customer: order.customer, note: row.reasonLabel });
  return { ok: true, request: publicRequest(row) };
}

export function customerTrackCargo(root, { id, phone, tracking, company }) {
  const order = getOrder(root, str(id, 24));
  if (!order || !phoneOk(order, phone)) return { error: "yok" };
  const list = loadReturns(root);
  const row = openOf(list, order.id);
  if (!row) return { error: "yok" };
  if (row.status !== "approved" && row.status !== "in_transit") return { error: "durum" };
  const code = str(tracking, 40);
  if (!code) return { error: "tracking" };
  row.cargo = { company: str(company, 40) || row.cargo.company, tracking: code, trackUrl: row.cargo.trackUrl };
  row.status = "in_transit";
  row.history.push({ at: new Date().toISOString(), action: "in_transit", by: "müşteri", to: code });
  saveReturns(root, list);
  return { ok: true, request: publicRequest(row) };
}

function finishOrder(root, order, row, by) {
  const prev = getOrder(root, order.id);
  const next = patchOrder(root, order.id, { status: "return", note: `İade tamamlandı (${row.id})` }, by);
  if (!next || next.error) return next;
  applyOrderStatusStock(root, prev, next);
  onOrderPatched(root, prev, next, by);
  onOrderCargo(root, prev, next, by);
  return next;
}

export function actReturn(root, { id, action, note, rejectReason, tracking, company, by = "Yönetici" }) {
  const list = loadReturns(root);
  const row = list.find((r) => r.id === id);
  if (!row) return { error: "missing" };
  const order = getOrder(root, row.orderId);
  if (!order) return { error: "order" };
  const at = new Date().toISOString();
  const act = str(action, 20);

  if (act === "review" && row.status === "requested") {
    row.status = "review";
  } else if (act === "approve" && ["requested", "review"].includes(row.status)) {
    row.status = "approved";
    if (!SHIPPED.has(order.status)) {
      const done = finishOrder(root, order, row, by);
      if (done?.error) return done;
      row.status = "refunded";
    }
  } else if (act === "reject" && ["requested", "review", "approved"].includes(row.status)) {
    row.status = "rejected";
    row.rejectReason = str(rejectReason || note, 400);
  } else if (act === "ship" && ["approved", "in_transit"].includes(row.status)) {
    const code = str(tracking, 40);
    if (!code) return { error: "tracking" };
    row.cargo = { company: str(company, 40) || row.cargo.company, tracking: code, trackUrl: row.cargo.trackUrl };
    row.status = "in_transit";
  } else if (act === "receive" && ["approved", "in_transit"].includes(row.status)) {
    row.status = "received";
    const done = finishOrder(root, order, row, by);
    if (done?.error) return done;
    row.status = done.paid === false || done.status === "return" ? "refunded" : "received";
    if (done.status === "return") row.status = "refunded";
  } else if (act === "cancel" && OPEN.has(row.status) && row.status !== "received") {
    row.status = "cancelled";
  } else {
    return { error: "status" };
  }

  if (note) row.history.push({ at, action: act, by, to: str(note, 160) });
  else row.history.push({ at, action: row.status, by });
  saveReturns(root, list);
  if (["approve", "reject", "receive"].includes(act)) {
    onReturn(root, {
      orderId: order.id,
      amount: row.amount,
      customer: order.customer,
      note: act === "reject" ? row.rejectReason : row.reasonLabel,
    });
  }
  return { ok: true, request: row, ...viewReturns(root) };
}

export function viewReturns(root) {
  const list = loadReturns(root).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const open = list.filter((r) => OPEN.has(r.status));
  const bySt = {};
  for (const s of RETURN_ST) bySt[s] = list.filter((r) => r.status === s).length;
  return {
    returns: list.map((r) => {
      const o = getOrder(root, r.orderId);
      return {
        ...r,
        orderStatus: o?.status || "",
        customer: o?.customer || {},
        paid: !!o?.paid,
        payment: o?.payment || "",
      };
    }),
    totals: {
      all: list.length,
      open: open.length,
      requested: bySt.requested + bySt.review,
      approved: bySt.approved,
      in_transit: bySt.in_transit,
      received: bySt.received,
      refunded: bySt.refunded,
      rejected: bySt.rejected,
    },
    reasons: REASONS,
  };
}

export function returnsOfOrder(root, orderId) {
  return loadReturns(root).filter((r) => r.orderId === orderId);
}

export { WINDOW_DAYS, ELIGIBLE };
