import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const IN_CATS = [
  { id: "cash", label: "Nakit satış" },
  { id: "card", label: "Kart satış" },
  { id: "transfer", label: "Havale satış" },
  { id: "cod", label: "Kapıda satış" },
  { id: "other", label: "Diğer satış" },
  { id: "diger-gelir", label: "Diğer gelir" },
];

export const OUT_CATS = [
  { id: "iade", label: "İade" },
  { id: "komisyon", label: "Komisyon" },
  { id: "kargo", label: "Kargo" },
  { id: "reklam", label: "Reklam" },
  { id: "kira", label: "Kira" },
  { id: "tedarik", label: "Tedarik" },
  { id: "maas", label: "Maaş" },
  { id: "diger-gider", label: "Diğer gider" },
];

const IN_IDS = new Set(IN_CATS.map((c) => c.id));
const OUT_IDS = new Set(OUT_CATS.map((c) => c.id));

export function cashPath(root) {
  return path.join(root, "data", "cash.json");
}

export function ensureCash(root) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  const file = cashPath(root);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify({ movements: [] }, null, 2) + "\n");
  }
  return file;
}

function str(v, n = 80) {
  return String(v ?? "").trim().slice(0, n);
}

function money(n) {
  const x = Number(n);
  return Number.isFinite(x) ? Math.round(x) : 0;
}

function nid() {
  return `k-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

export function loadCash(root) {
  ensureCash(root);
  try {
    const raw = JSON.parse(fs.readFileSync(cashPath(root), "utf8"));
    return { movements: Array.isArray(raw.movements) ? raw.movements.map(normMove).filter(Boolean) : [] };
  } catch {
    return { movements: [] };
  }
}

function writeCash(root, data) {
  ensureCash(root);
  const tmp = cashPath(root) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, cashPath(root));
}

function normMove(m) {
  if (!m) return null;
  const dir = m.dir === "out" ? "out" : "in";
  const cat = str(m.cat, 24);
  const ok = dir === "in" ? IN_IDS.has(cat) : OUT_IDS.has(cat);
  return {
    id: str(m.id, 40) || nid(),
    at: m.at || new Date().toISOString(),
    dir,
    cat: ok ? cat : dir === "in" ? "diger-gelir" : "diger-gider",
    amount: Math.max(0, money(m.amount)),
    method: str(m.method, 40),
    note: str(m.note, 200),
    ref: str(m.ref, 40),
    by: str(m.by, 40) || "Yönetici",
    source: "manual",
  };
}

export function addCash(root, body, by = "Yönetici") {
  const dir = body?.dir === "out" ? "out" : "in";
  const amount = money(body?.amount);
  if (amount <= 0) return { error: "tutar" };
  const cat = str(body?.cat, 24);
  const allowed = dir === "in" ? IN_IDS : OUT_IDS;
  const store = loadCash(root);
  const row = normMove({
    id: nid(),
    at: body?.at || new Date().toISOString(),
    dir,
    cat: allowed.has(cat) ? cat : dir === "in" ? "diger-gelir" : "diger-gider",
    amount,
    method: body?.method,
    note: body?.note,
    ref: body?.ref,
    by,
  });
  store.movements.unshift(row);
  store.movements = store.movements.slice(0, 4000);
  writeCash(root, store);
  return { ok: true, movement: row };
}

export function deleteCash(root, id) {
  const store = loadCash(root);
  const next = store.movements.filter((m) => m.id !== id);
  if (next.length === store.movements.length) return { error: "yok" };
  writeCash(root, { movements: next });
  return { ok: true };
}

export function catLabel(id, dir) {
  const list = dir === "out" ? OUT_CATS : IN_CATS;
  return list.find((c) => c.id === id)?.label || id;
}
