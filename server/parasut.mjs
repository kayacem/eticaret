import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { loadEi, saveEi } from "./einvoice.mjs";
import { patchOrder } from "./ops.mjs";

const AUTH = "https://id.parasut.com/realms/parasut/protocol/openid-connect/auth";
const TOKEN = "https://id.parasut.com/realms/parasut/protocol/openid-connect/token";
const API = "https://api.parasut.com/v4";

let refreshLock = null;

function origin() {
  return String(process.env.SHOP_ORIGIN || "").replace(/\/$/, "");
}

export function parasutRedirectUri() {
  return `${origin()}/api/einvoice/parasut/callback`;
}

function b64url(buf) {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function verifier() {
  return b64url(randomBytes(32));
}

function challenge(v) {
  return b64url(createHash("sha256").update(v).digest());
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function ymd(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function errOf(json, status) {
  const e = json?.errors;
  if (Array.isArray(e) && e.length) {
    const first = e[0];
    if (typeof first === "string") return first;
    return String(first?.detail || first?.title || "parasut").slice(0, 240);
  }
  if (json?.error_description) return String(json.error_description).slice(0, 240);
  if (json?.error) return String(json.error).slice(0, 80);
  return `http-${status}`;
}

function dataList(json) {
  const d = json?.data;
  if (Array.isArray(d)) return d;
  if (d) return [d];
  return [];
}

async function tokenPost(body) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 20000);
  try {
    const res = await fetch(TOKEN, {
      method: "POST",
      signal: ac.signal,
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams(body).toString(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: errOf(json, res.status) };
    return json;
  } catch (e) {
    return { error: e.message || "ağ" };
  } finally {
    clearTimeout(t);
  }
}

function saveTokens(root, cfg, tok) {
  const next = {
    ...cfg,
    accessToken: String(tok.access_token || ""),
    refreshToken: String(tok.refresh_token || cfg.refreshToken || ""),
    accessExp: Date.now() + Math.max(60, Number(tok.expires_in) || 300) * 1000,
    lastError: "",
  };
  saveEi(root, next);
  return next;
}

async function doRefresh(root) {
  const cfg = loadEi(root);
  if (!cfg.clientId || !cfg.refreshToken) return { error: "bağla" };
  const tok = await tokenPost({
    grant_type: "refresh_token",
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    refresh_token: cfg.refreshToken,
  });
  if (tok.error) {
    saveEi(root, { ...cfg, lastError: tok.error, accessToken: "", accessExp: 0 });
    return { error: "oauth" };
  }
  return { cfg: saveTokens(root, cfg, tok) };
}

async function accessCfg(root) {
  let cfg = loadEi(root);
  if (cfg.accessToken && cfg.accessExp && Date.now() < cfg.accessExp - 25000) return { cfg };
  if (!cfg.refreshToken) return { error: "bağla" };
  if (!refreshLock) refreshLock = doRefresh(root).finally(() => { refreshLock = null; });
  return refreshLock;
}

async function api(root, method, pth, body, retried = false) {
  const got = await accessCfg(root);
  if (got.error) return { error: got.error };
  let cfg = got.cfg;
  const company = String(cfg.companyId || "").replace(/\D/g, "");
  const url = pth.startsWith("/me") ? `${API}${pth}` : `${API}/${company}${pth}`;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 25000);
  let res;
  try {
    res = await fetch(url, {
      method,
      signal: ac.signal,
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    return { error: e.message || "ağ" };
  } finally {
    clearTimeout(t);
  }
  if (res.status === 204) return { ok: true, status: 204, json: {} };
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && !retried) {
    refreshLock = doRefresh(root).finally(() => { refreshLock = null; });
    const again = await refreshLock;
    if (again.error) return { error: again.error, status: 401, json };
    return api(root, method, pth, body, true);
  }
  if (!res.ok) return { error: errOf(json, res.status), status: res.status, json };
  return { ok: true, status: res.status, json };
}

export function connected(cfg) {
  return !!(cfg?.clientId && cfg?.refreshToken && cfg?.companyId);
}

export async function startParasutOAuth(root) {
  const cfg = loadEi(root);
  if (!cfg.clientId || !cfg.clientSecret) return { error: "api" };
  const redir = parasutRedirectUri();
  if (!redir.startsWith("https://")) return { error: "https" };
  const v = verifier();
  const state = randomBytes(16).toString("hex");
  saveEi(root, {
    ...cfg,
    oauth: { state, verifier: v, at: Date.now() },
    lastError: "",
  });
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redir,
    response_type: "code",
    scope: "openid offline_access",
    state,
    code_challenge: challenge(v),
    code_challenge_method: "S256",
    kc_idp_hint: "parasut",
  });
  return { ok: true, url: `${AUTH}?${q}` };
}

function pickCompany(me, preferred) {
  const want = String(preferred || "").replace(/\D/g, "");
  const rel = me?.data?.relationships?.companies?.data;
  const ids = Array.isArray(rel) ? rel.map((x) => String(x.id)) : rel?.id ? [String(rel.id)] : [];
  const inc = (me?.included || []).filter((x) => x.type === "companies");
  const list = (inc.length ? inc : ids.map((id) => ({ id, attributes: {} }))).map((c) => ({
    id: String(c.id),
    name: String(c.attributes?.name || c.attributes?.legal_name || c.id),
  }));
  if (want && list.some((c) => c.id === want)) return list.find((c) => c.id === want);
  return list[0] || null;
}

export async function finishParasutOAuth(root, query) {
  const cfg = loadEi(root);
  const q = query || {};
  if (q.error) {
    saveEi(root, { ...cfg, oauth: null, lastError: String(q.error_description || q.error).slice(0, 240) });
    return { error: "oauth" };
  }
  const pending = cfg.oauth || {};
  if (!pending.state || pending.state !== String(q.state || "") || !pending.verifier) {
    return { error: "state" };
  }
  if (pending.at && Date.now() - pending.at > 15 * 60 * 1000) {
    saveEi(root, { ...cfg, oauth: null, lastError: "OAuth süresi doldu" });
    return { error: "sure" };
  }
  const tok = await tokenPost({
    grant_type: "authorization_code",
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code: String(q.code || ""),
    redirect_uri: parasutRedirectUri(),
    code_verifier: pending.verifier,
  });
  if (tok.error) {
    saveEi(root, { ...cfg, oauth: null, lastError: tok.error });
    return { error: tok.error };
  }
  let next = saveTokens(root, { ...cfg, oauth: null }, tok);
  const me = await api(root, "GET", "/me?include=companies");
  if (me.error) {
    saveEi(root, { ...loadEi(root), lastError: me.error });
    return { error: me.error };
  }
  const firm = pickCompany(me.json, next.companyId);
  if (!firm) {
    saveEi(root, { ...loadEi(root), lastError: "Firma bulunamadı" });
    return { error: "firma" };
  }
  next = loadEi(root);
  saveEi(root, {
    ...next,
    provider: "parasut",
    enabled: true,
    companyId: firm.id,
    companyName: firm.name,
    lastError: "",
  });
  return { ok: true, companyName: firm.name };
}

export function disconnectParasut(root) {
  const cfg = loadEi(root);
  saveEi(root, {
    ...cfg,
    accessToken: "",
    refreshToken: "",
    accessExp: 0,
    oauth: null,
    companyName: cfg.companyName,
    lastError: "",
  });
}

export async function testParasut(root) {
  const cfg = loadEi(root);
  if (!cfg.clientId || !cfg.refreshToken) return { error: "bağla" };
  const me = await api(root, "GET", "/me?include=companies");
  if (me.error) return { error: me.error };
  const firm = pickCompany(me.json, cfg.companyId);
  if (firm && (firm.id !== cfg.companyId || firm.name !== cfg.companyName)) {
    saveEi(root, { ...loadEi(root), companyId: firm.id, companyName: firm.name, lastError: "" });
  } else {
    saveEi(root, { ...loadEi(root), lastError: "" });
  }
  return { ok: true, companyName: firm?.name || cfg.companyName, companyId: firm?.id || cfg.companyId };
}

async function findFirst(root, pth) {
  const out = await api(root, "GET", pth);
  if (out.error) return out;
  const row = dataList(out.json)[0];
  return row ? { id: String(row.id), row } : { id: "" };
}

async function ensureContact(root, order) {
  const cfg = loadEi(root);
  const inv = order.invoice || {};
  const tax = String(inv.taxNo || "").replace(/\D/g, "");
  const email = String(order.customer?.email || "").trim().toLowerCase();
  const name = String(inv.name || order.customer?.name || "Müşteri").slice(0, 120);
  const key = tax || email || String(order.customer?.phone || name).slice(0, 40);
  if (cfg.contacts?.[key]) return { id: cfg.contacts[key] };
  if (tax) {
    const hit = await findFirst(root, `/contacts?filter[tax_number]=${encodeURIComponent(tax)}&page[size]=25`);
    if (hit.error) return hit;
    if (hit.id) {
      saveEi(root, { ...loadEi(root), contacts: { ...loadEi(root).contacts, [key]: hit.id } });
      return { id: hit.id };
    }
  }
  if (email) {
    const hit = await findFirst(root, `/contacts?filter[email]=${encodeURIComponent(email)}&page[size]=25`);
    if (hit.error) return hit;
    if (hit.id) {
      saveEi(root, { ...loadEi(root), contacts: { ...loadEi(root).contacts, [key]: hit.id } });
      return { id: hit.id };
    }
  }
  const created = await api(root, "POST", "/contacts", {
    data: {
      type: "contacts",
      attributes: {
        name,
        account_type: "customer",
        contact_type: inv.type === "kurumsal" ? "company" : "person",
        ...(email ? { email } : {}),
        ...(tax ? { tax_number: tax } : {}),
        ...(inv.taxOffice ? { tax_office: String(inv.taxOffice).slice(0, 80) } : {}),
        ...(order.address?.city ? { city: String(order.address.city).slice(0, 40) } : {}),
      },
    },
  });
  if (created.error) return created;
  const id = String(created.json?.data?.id || "");
  if (!id) return { error: "cari" };
  const cur = loadEi(root);
  saveEi(root, { ...cur, contacts: { ...(cur.contacts || {}), [key]: id } });
  return { id };
}

async function ensureProduct(root, code, name, vat, unitPrice) {
  const cfg = loadEi(root);
  const key = String(code || name).slice(0, 40);
  if (cfg.products?.[key]) return { id: cfg.products[key] };
  const hit = await findFirst(root, `/products?filter[code]=${encodeURIComponent(key)}&page[size]=25`);
  if (hit.error) return hit;
  if (hit.id) {
    const cur = loadEi(root);
    saveEi(root, { ...cur, products: { ...(cur.products || {}), [key]: hit.id } });
    return { id: hit.id };
  }
  const created = await api(root, "POST", "/products", {
    data: {
      type: "products",
      attributes: {
        name: String(name || key).slice(0, 120),
        code: key,
        vat_rate: vat,
        unit: "Adet",
        list_price: unitPrice,
        currency: "TRL",
        inventory_tracking: false,
      },
    },
  });
  if (created.error) return created;
  const id = String(created.json?.data?.id || "");
  if (!id) return { error: "ürün" };
  const cur = loadEi(root);
  saveEi(root, { ...cur, products: { ...(cur.products || {}), [key]: id } });
  return { id };
}

function netPrice(gross, vat, inclusive) {
  const g = Number(gross) || 0;
  if (!inclusive) return round2(g);
  const rate = Number(vat) || 0;
  if (rate <= 0) return round2(g);
  return round2(g / (1 + rate / 100));
}

async function pollJob(root, jobId) {
  const id = String(jobId || "");
  if (!id) return { error: "iş" };
  for (let i = 0; i < 8; i += 1) {
    await sleep(i === 0 ? 800 : 1400);
    const out = await api(root, "GET", `/trackable_jobs/${encodeURIComponent(id)}`);
    if (out.error) {
      if (out.status === 404 && i < 3) continue;
      return out;
    }
    const st = out.json?.data?.attributes?.status;
    if (st === "done") return { ok: true };
    if (st === "error") {
      const errs = out.json?.data?.attributes?.errors;
      return { error: Array.isArray(errs) && errs[0] ? String(errs[0]) : "e-belge" };
    }
  }
  return { pending: true, jobId: id };
}

async function inboxAddress(root, tax, issueDate) {
  const vkn = String(tax || "").replace(/\D/g, "");
  if (vkn.length < 10) return { eArchive: true };
  const out = await api(
    root,
    "GET",
    `/e_invoice_inbox_checks?tax_number=${encodeURIComponent(vkn)}&issue_date=${encodeURIComponent(issueDate)}`,
  );
  if (out.status === 503) return { error: "gib" };
  if (out.status === 422) return { error: out.error || "mükellef" };
  if (out.error) return out;
  const row = dataList(out.json)[0];
  if (!row) return { eArchive: true, warning: out.json?.meta?.warning };
  const to = row.attributes?.e_invoice_address || row.attributes?.e_invoice_inboxes || "";
  return { to: String(to || ""), warning: out.json?.meta?.warning };
}

async function formalize(root, invoiceId, tax, issueDate) {
  const box = await inboxAddress(root, tax, issueDate);
  if (box.error) return box;
  let created;
  if (box.to) {
    created = await api(root, "POST", "/e_invoices", {
      data: {
        type: "e_invoices",
        attributes: { scenario: "commercial", to: box.to },
        relationships: { invoice: { data: { type: "sales_invoices", id: String(invoiceId) } } },
      },
    });
  } else {
    created = await api(root, "POST", "/e_archives", {
      data: {
        type: "e_archives",
        relationships: { sales_invoice: { data: { type: "sales_invoices", id: String(invoiceId) } } },
      },
    });
  }
  if (created.error) return created;
  const jobId = String(created.json?.data?.id || "");
  const kind = box.to ? "einvoice" : "earchive";
  if (created.status === 202 && jobId) {
    const job = await pollJob(root, jobId);
    if (job.error) return { ...job, kind, jobId };
    if (job.pending) return { pending: true, kind, jobId };
  }
  const inv = await api(root, "GET", `/sales_invoices/${encodeURIComponent(invoiceId)}?include=active_e_document`);
  const rel = inv.json?.data?.relationships?.active_e_document?.data;
  const eDocId = rel?.id ? String(rel.id) : "";
  const eType = rel?.type === "e_invoices" ? "einvoice" : rel?.type === "e_archives" ? "earchive" : kind;
  return { ok: true, kind: eType, eDocId, jobId, warning: box.warning };
}

async function savePdf(root, orderId, kind, eDocId) {
  if (!eDocId) return "";
  const pth = kind === "einvoice" ? `/e_invoices/${eDocId}/pdf` : `/e_archives/${eDocId}/pdf`;
  const out = await api(root, "GET", pth);
  if (out.status === 204 || out.error) return "";
  const url = out.json?.data?.attributes?.url || out.json?.url || "";
  if (!url) return "";
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 20000);
    const res = await fetch(url, { signal: ac.signal });
    clearTimeout(t);
    if (!res.ok) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 80) return "";
    const dir = path.join(root, "uploads");
    fs.mkdirSync(dir, { recursive: true });
    const name = `efatura-${orderId}.pdf`;
    fs.writeFileSync(path.join(dir, name), buf);
    return `/uploads/${name}`;
  } catch {
    return "";
  }
}

export async function sendParasutInvoice(root, order) {
  const cfg = loadEi(root);
  if (!connected(cfg)) return { error: "bağla" };
  if (order.einvoice?.parasutId && order.einvoice?.status !== "pending" && order.einvoice?.status !== "error") {
    return { ok: true, exists: true, einvoice: order.einvoice };
  }
  const vat = Math.max(0, Number(cfg.vatRate) || 20);
  const inclusive = cfg.vatInclusive !== false;
  const contact = await ensureContact(root, order);
  if (contact.error) return contact;
  const lines = [];
  let remainDisc = round2(order.discount || 0);
  for (const item of order.items || []) {
    if (item.gift || !(Number(item.qty) > 0) || !(Number(item.price) >= 0)) continue;
    const code = String(item.slug || item.name || "urun")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .slice(0, 40) || "urun";
    const unit = netPrice(item.price, vat, inclusive);
    const prod = await ensureProduct(root, code, item.name || code, vat, unit);
    if (prod.error) return prod;
    const lineTotal = round2(unit * item.qty);
    const disc = remainDisc > 0 ? Math.min(remainDisc, lineTotal) : 0;
    remainDisc = round2(remainDisc - disc);
    lines.push({
      type: "sales_invoice_details",
      attributes: {
        quantity: Number(item.qty),
        unit_price: unit,
        vat_rate: vat,
        ...(disc > 0 ? { discount_type: "amount", discount_value: disc } : { discount_type: "percentage", discount_value: 0 }),
      },
      relationships: { product: { data: { type: "products", id: prod.id } } },
    });
  }
  const ship = Number(order.cargo?.fee) || 0;
  if (ship > 0) {
    const unit = netPrice(ship, vat, inclusive);
    const prod = await ensureProduct(root, "kargo", "Kargo", vat, unit);
    if (prod.error) return prod;
    lines.push({
      type: "sales_invoice_details",
      attributes: { quantity: 1, unit_price: unit, vat_rate: vat, discount_type: "percentage", discount_value: 0 },
      relationships: { product: { data: { type: "products", id: prod.id } } },
    });
  }
  if (!lines.length) return { error: "kalem" };
  const refKey = order.einvoice?.refKey || randomUUID();
  patchOrder(root, order.id, { einvoice: { ...(order.einvoice || {}), refKey, status: "sending", provider: "parasut" } });
  const issue = ymd(order.createdAt);
  const body = {
    data: {
      type: "sales_invoices",
      attributes: {
        item_type: "invoice",
        issue_date: issue,
        due_date: issue,
        currency: "TRL",
        order_no: String(order.id).slice(0, 40),
        order_date: issue,
        description: `Sipariş ${order.id}`,
      },
      relationships: {
        contact: { data: { type: "contacts", id: contact.id } },
        details: { data: lines },
        external_reference_key: {
          data: { type: "external_reference_keys", attributes: { key: refKey } },
        },
      },
    },
  };
  let created = await api(root, "POST", "/sales_invoices", body);
  let invoiceId = String(created.json?.data?.id || "");
  if (created.status === 422 && created.json?.errors?.[0]?.meta?.sales_invoice_id) {
    invoiceId = String(created.json.errors[0].meta.sales_invoice_id);
    created = { ok: true, json: { data: { id: invoiceId } } };
  }
  if (!invoiceId && created.error) {
    const found = await api(root, "GET", `/sales_invoices/find_by_external_reference_key?external_reference_key=${encodeURIComponent(refKey)}`);
    invoiceId = String(found.json?.data?.id || "");
    if (!invoiceId) return created;
  }
  if (!invoiceId) return { error: created.error || "fatura" };
  const no = String(created.json?.data?.attributes?.invoice_no || invoiceId);
  const einvoice = {
    provider: "parasut",
    no,
    parasutId: invoiceId,
    refKey,
    contactId: contact.id,
    at: new Date().toISOString(),
    status: "draft",
    url: order.einvoice?.url || "",
  };
  if (cfg.formalize !== false) {
    const doc = await formalize(root, invoiceId, order.invoice?.taxNo, issue);
    if (doc.error) {
      einvoice.status = "error";
      einvoice.error = doc.error;
      einvoice.jobId = doc.jobId || "";
      einvoice.eDoc = doc.kind || "";
    } else if (doc.pending) {
      einvoice.status = "pending";
      einvoice.jobId = doc.jobId;
      einvoice.eDoc = doc.kind;
    } else {
      einvoice.status = "sent";
      einvoice.eDoc = doc.kind || "earchive";
      einvoice.eDocId = doc.eDocId || "";
      einvoice.jobId = doc.jobId || "";
      const pdf = await savePdf(root, order.id, einvoice.eDoc, einvoice.eDocId);
      if (pdf) einvoice.url = pdf;
    }
  } else {
    einvoice.status = "sent";
  }
  const next = patchOrder(root, order.id, { einvoice });
  if (einvoice.status === "error") return { error: einvoice.error || "e-belge", einvoice: next?.einvoice || einvoice };
  return { ok: true, einvoice: next?.einvoice || einvoice };
}

export async function refreshParasutDoc(root, order) {
  if (!order?.einvoice?.parasutId) return { error: "yok" };
  const invId = order.einvoice.parasutId;
  if (order.einvoice.jobId && (order.einvoice.status === "pending" || order.einvoice.status === "sending")) {
    const job = await pollJob(root, order.einvoice.jobId);
    if (job.error) {
      const einvoice = { ...order.einvoice, status: "error", error: job.error };
      const next = patchOrder(root, order.id, { einvoice });
      return { error: job.error, einvoice: next?.einvoice };
    }
  }
  const inv = await api(root, "GET", `/sales_invoices/${encodeURIComponent(invId)}?include=active_e_document`);
  if (inv.error) return inv;
  const rel = inv.json?.data?.relationships?.active_e_document?.data;
  const eDocId = rel?.id ? String(rel.id) : order.einvoice.eDocId || "";
  const eDoc = rel?.type === "e_invoices" ? "einvoice" : rel?.type === "e_archives" ? "earchive" : order.einvoice.eDoc;
  let url = order.einvoice.url || "";
  if (eDocId) {
    const pdf = await savePdf(root, order.id, eDoc, eDocId);
    if (pdf) url = pdf;
  }
  const no = String(inv.json?.data?.attributes?.invoice_no || order.einvoice.no || invId);
  const einvoice = {
    ...order.einvoice,
    no,
    eDoc,
    eDocId,
    url,
    status: eDocId ? "sent" : order.einvoice.status,
    error: "",
  };
  const next = patchOrder(root, order.id, { einvoice });
  return { ok: true, einvoice: next?.einvoice || einvoice };
}
