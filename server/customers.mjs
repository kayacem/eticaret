import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadOps } from "./ops.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const COUNTED = new Set(["pending", "packing", "shipping", "complete"]);
export const SEGMENTS = ["yeni", "duzenli", "kurumsal", "toptan"];

export function customersPath(root) {
  return path.join(root, "data", "customers.json");
}

export function ensureCustomers(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = customersPath(root);
  if (!fs.existsSync(file)) {
    const seed = path.join(DIR, "seed-customers.json");
    if (process.env.SEED_MODE === "empty" || !fs.existsSync(seed)) {
      fs.writeFileSync(file, JSON.stringify({ customers: [] }, null, 2) + "\n");
    } else {
      fs.copyFileSync(seed, file);
    }
  }
  return file;
}

function str(v, n = 120) {
  return String(v ?? "").trim().slice(0, n);
}

function digits(v) {
  return String(v ?? "").replace(/\D/g, "").slice(0, 15);
}

export function customerId(c) {
  const phone = digits(c?.phone);
  if (phone) return phone;
  const email = str(c?.email, 80).toLowerCase();
  if (email) return email.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return str(c?.name, 40)
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "musteri";
}

function splitName(name) {
  const p = str(name, 80).split(/\s+/).filter(Boolean);
  if (!p.length) return { firstName: "", lastName: "" };
  if (p.length === 1) return { firstName: p[0], lastName: "" };
  return { firstName: p.slice(0, -1).join(" "), lastName: p.at(-1) };
}

function emptyCrm() {
  return {
    id: "",
    firstName: "",
    lastName: "",
    name: "",
    email: "",
    phone: "",
    vip: false,
    active: true,
    segment: "",
    addresses: [],
    notes: [],
  };
}

function normalizeAddress(a, i = 0) {
  return {
    id: str(a?.id, 40) || `adr-${i + 1}`,
    label: str(a?.label, 30) || (i === 0 ? "Teslimat" : "Adres"),
    line: str(a?.line, 160),
    city: str(a?.city, 80),
    zip: str(a?.zip, 12),
  };
}

export function normalizeCrm(c) {
  const base = emptyCrm();
  const name = str(c?.name, 80) || [c?.firstName, c?.lastName].filter(Boolean).join(" ");
  const parts = splitName(name);
  return {
    ...base,
    ...c,
    id: customerId(c),
    firstName: str(c?.firstName, 40) || parts.firstName,
    lastName: str(c?.lastName, 40) || parts.lastName,
    name: name || `${str(c?.firstName)} ${str(c?.lastName)}`.trim(),
    email: str(c?.email, 80).toLowerCase(),
    phone: digits(c.phone),
    vip: !!c?.vip,
    active: c?.active !== false,
    segment: SEGMENTS.includes(c?.segment) ? c.segment : "",
    addresses: Array.isArray(c?.addresses) ? c.addresses.map(normalizeAddress).filter((a) => a.line || a.city) : [],
    notes: Array.isArray(c?.notes)
      ? c.notes
          .map((n) => ({ at: str(n?.at, 40), text: str(n?.text, 400), by: str(n?.by, 40) || "Yönetici" }))
          .filter((n) => n.text)
      : [],
  };
}

export function loadCrm(root) {
  const file = ensureCustomers(root);
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return { customers: (raw.customers || []).map(normalizeCrm) };
  } catch {
    return { customers: [] };
  }
}

export function saveCrm(root, crm) {
  const file = ensureCustomers(root);
  const customers = (crm.customers || []).map(normalizeCrm);
  fs.writeFileSync(file, JSON.stringify({ customers }, null, 2) + "\n");
  return { customers };
}

function orderSpend(o) {
  if (!COUNTED.has(o.status)) return 0;
  return o.total ?? (o.items || []).reduce((s, i) => s + i.qty * i.price, 0);
}

function autoSegment(spent, orders, vip) {
  if (vip) return "duzenli";
  if (orders <= 1) return "yeni";
  return "duzenli";
}

export function hydrateCustomers(root) {
  const crm = loadCrm(root);
  const ops = loadOps(root);
  const byId = new Map(crm.customers.map((c) => [c.id, c]));
  const buckets = new Map();

  for (const o of ops.orders || []) {
    const raw = o.customer || {};
    const id = customerId(raw);
    if (!id) continue;
    if (!buckets.has(id)) {
      buckets.set(id, { orders: [], products: new Map() });
    }
    const b = buckets.get(id);
    b.orders.push(o);
    for (const it of o.items || []) {
      const cur = b.products.get(it.slug) || {
        slug: it.slug,
        name: it.name,
        image: it.image,
        qty: 0,
        spent: 0,
      };
      cur.qty += it.qty;
      if (COUNTED.has(o.status)) cur.spent += it.qty * it.price;
      b.products.set(it.slug, cur);
    }
    if (!byId.has(id)) {
      const addr = o.address
        ? [normalizeAddress({ label: "Teslimat", ...o.address }, 0)].filter((a) => a.line || a.city)
        : [];
      byId.set(id, normalizeCrm({ ...raw, id, addresses: addr }));
    } else {
      const prev = byId.get(id);
      if (!prev.addresses.length && o.address) {
        prev.addresses = [normalizeAddress({ label: "Teslimat", ...o.address }, 0)];
      }
    }
  }

  const list = [...byId.values()].map((c) => {
    const b = buckets.get(c.id) || { orders: [], products: new Map() };
    const spent = b.orders.reduce((s, o) => s + orderSpend(o), 0);
    const orderCount = b.orders.length;
    const last = [...b.orders].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    const segment = c.segment || autoSegment(spent, orderCount, c.vip);
    return {
      ...c,
      segment,
      orders: orderCount,
      spent,
      lastOrderAt: last?.createdAt || "",
      lastOrderId: last?.id || "",
      products: [...b.products.values()].sort((a, b) => b.spent - a.spent),
    };
  });

  list.sort((a, b) => b.spent - a.spent || a.name.localeCompare(b.name, "tr"));
  return list;
}

export function listCustomers(root) {
  return hydrateCustomers(root).map(({ products, ...row }) => ({
    ...row,
    productCount: products.length,
  }));
}

export function getCustomer(root, id) {
  const all = hydrateCustomers(root);
  const c = all.find((x) => x.id === id);
  if (!c) return null;
  const ops = loadOps(root);
  const history = (ops.orders || [])
    .filter((o) => customerId(o.customer || {}) === id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return { ...c, history };
}

export function upsertCustomer(root, body, oldId) {
  const crm = loadCrm(root);
  const prev = crm.customers.find((c) => c.id === (oldId || body.id));
  const draft = normalizeCrm({ ...prev, ...body });
  if (!draft.name && !draft.phone && !draft.email) return { error: "identity" };
  if (!draft.id) draft.id = customerId(draft);
  const except = oldId || prev?.id;
  crm.customers = crm.customers.filter((c) => c.id !== except);
  if (crm.customers.some((c) => c.id === draft.id) && draft.id !== except) {
    return { error: "exists" };
  }
  crm.customers.push(draft);
  saveCrm(root, crm);
  return { customer: getCustomer(root, draft.id) };
}

export function patchCustomer(root, id, patch) {
  const crm = loadCrm(root);
  let i = crm.customers.findIndex((c) => c.id === id);
  if (i < 0) {
    const live = getCustomer(root, id);
    if (!live) return null;
    crm.customers.push(normalizeCrm(live));
    i = crm.customers.length - 1;
  }
  const prev = crm.customers[i];
  const next = { ...prev };
  if (patch.firstName != null || patch.lastName != null) {
    next.firstName = str(patch.firstName ?? prev.firstName, 40);
    next.lastName = str(patch.lastName ?? prev.lastName, 40);
    next.name = `${next.firstName} ${next.lastName}`.trim();
  }
  if (patch.name != null) {
    next.name = str(patch.name, 80);
    const p = splitName(next.name);
    next.firstName = p.firstName;
    next.lastName = p.lastName;
  }
  if (patch.email != null) next.email = str(patch.email, 80).toLowerCase();
  if (patch.phone != null) next.phone = digits(patch.phone);
  if (typeof patch.vip === "boolean") next.vip = patch.vip;
  if (typeof patch.active === "boolean") next.active = patch.active;
  if (patch.segment != null) next.segment = SEGMENTS.includes(patch.segment) ? patch.segment : prev.segment;
  if (Array.isArray(patch.addresses)) next.addresses = patch.addresses.map(normalizeAddress);
  if (patch.note) {
    next.notes = [
      ...(prev.notes || []),
      { at: new Date().toISOString(), text: str(patch.note, 400), by: "Yönetici" },
    ];
  }
  next.id = id;
  crm.customers[i] = { ...normalizeCrm(next), id };
  saveCrm(root, crm);
  return getCustomer(root, id);
}
