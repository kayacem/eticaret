import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { customerId, upsertCustomer } from "./customers.mjs";
import { featureOn } from "./grow.mjs";
import { loadSettings, onNewCustomer, sendEmail } from "./notify.mjs";
import { loadOps } from "./ops.mjs";
import { checkPass, hashPass } from "./users.mjs";

const MASK = "••••••••";
const ACT_MS = 48 * 3600 * 1000;
const RESET_MS = 2 * 3600 * 1000;
const SESS_MS = 30 * 24 * 3600 * 1000;
const hits = new Map();

export function membersPath(root) {
  return path.join(root, "data", "members.json");
}

export function memberSessPath(root) {
  return path.join(root, "data", "member-sessions.json");
}

export function ensureMembers(root) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  const file = membersPath(root);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(emptyStore(), null, 2) + "\n", { mode: 0o600 });
  }
  if (!fs.existsSync(memberSessPath(root))) {
    fs.writeFileSync(memberSessPath(root), "{}\n", { mode: 0o600 });
  }
  return file;
}

function emptyStore() {
  return {
    google: { clientId: "", clientSecret: "" },
    members: [],
  };
}

function str(v, n = 80) {
  return String(v ?? "").trim().slice(0, n);
}

function money(v) {
  const n = Number(v);
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function creditOf(m) {
  return Math.max(0, money(m?.credit));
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

function splitName(name) {
  const p = str(name, 80).split(/\s+/).filter(Boolean);
  if (!p.length) return { firstName: "", lastName: "" };
  if (p.length === 1) return { firstName: p[0], lastName: "" };
  return { firstName: p.slice(0, -1).join(" "), lastName: p.at(-1) };
}

function nid() {
  return `m-${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
}

function tok() {
  return randomBytes(24).toString("hex");
}

function shopName(root) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
    return str(c.brand?.name || c.shop?.name, 40) || "Mağaza";
  } catch {
    return "Mağaza";
  }
}

export function membersOn(root) {
  return featureOn(root, "members");
}

function emptyStoreSafe() {
  return emptyStore();
}

export function loadMembers(root) {
  ensureMembers(root);
  try {
    const raw = JSON.parse(fs.readFileSync(membersPath(root), "utf8")) || {};
    return {
      google: {
        clientId: str(raw.google?.clientId, 200),
        clientSecret: str(raw.google?.clientSecret, 200),
      },
      members: Array.isArray(raw.members) ? raw.members : [],
    };
  } catch {
    return emptyStoreSafe();
  }
}

function writeStore(root, store) {
  ensureMembers(root);
  const tmp = membersPath(root) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(tmp, membersPath(root));
}

export function publicGoogle(root) {
  const g = loadMembers(root).google;
  return {
    enabled: membersOn(root) && !!g.clientId,
    clientId: g.clientId || "",
    secretSet: !!g.clientSecret,
  };
}

export function publicMemberConfig(root) {
  const g = publicGoogle(root);
  return {
    ok: true,
    members: membersOn(root),
    google: g.enabled,
    clientId: g.enabled ? g.clientId : "",
    googleRedirect: !!(g.enabled && g.secretSet),
  };
}

export function saveGoogle(root, body) {
  const store = loadMembers(root);
  const id = str(body?.clientId, 200);
  let secret = str(body?.clientSecret, 200);
  if (!secret || secret === MASK) secret = store.google.clientSecret;
  store.google = { clientId: id, clientSecret: secret };
  writeStore(root, store);
  return { ok: true, google: { clientId: id, secretSet: !!secret, enabled: !!id } };
}

export function adminGoogle(root) {
  const g = loadMembers(root).google;
  return { clientId: g.clientId, clientSecret: g.clientSecret ? MASK : "", secretSet: !!g.clientSecret };
}

function addrId() {
  return `adr-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

export function normalizeMemberAddr(a, i = 0) {
  return {
    id: str(a?.id, 40) || addrId(),
    title: str(a?.title || a?.label, 40) || (i === 0 ? "Ev" : "Adres"),
    line: str(a?.line, 160),
    city: str(a?.city, 80),
    zip: str(a?.zip, 12),
    phone: str(a?.phone, 20),
    isDefault: !!a?.isDefault,
  };
}

export function memberAddresses(m) {
  const list = Array.isArray(m?.addresses)
    ? m.addresses.map(normalizeMemberAddr).filter((a) => a.line || a.city)
    : [];
  if (!list.length) return [];
  const clipped = list.slice(0, 12);
  if (!clipped.some((a) => a.isDefault)) clipped[0].isDefault = true;
  let seen = false;
  return clipped.map((a) => {
    if (!a.isDefault) return a;
    if (seen) return { ...a, isDefault: false };
    seen = true;
    return a;
  });
}

function walletPublic(m) {
  const log = Array.isArray(m?.creditLog) ? m.creditLog : [];
  return {
    credit: creditOf(m),
    log: log.slice(0, 20).map((x) => ({
      at: str(x?.at, 40),
      delta: money(x?.delta),
      balance: money(x?.balance),
      note: str(x?.note, 160),
      orderId: str(x?.orderId, 24),
    })),
  };
}

export function publicOf(m) {
  if (!m) return null;
  return {
    id: m.id,
    email: m.email,
    phone: m.phone || "",
    name: m.name || "",
    firstName: m.firstName || "",
    lastName: m.lastName || "",
    activated: !!m.activated,
    google: !!m.googleId,
    hasPassword: !!m.hash,
    provider: m.googleId ? (m.hash ? "both" : "google") : "email",
    createdAt: m.createdAt || "",
    lastLoginAt: m.lastLoginAt || "",
    credit: creditOf(m),
    addresses: memberAddresses(m),
    wallet: walletPublic(m),
  };
}

function findByEmail(store, email) {
  const e = emailOk(email);
  if (!e) return null;
  return store.members.find((m) => m.email === e) || null;
}

function findById(store, id) {
  return store.members.find((m) => m.id === id) || null;
}

function findByGoogle(store, gid) {
  const g = str(gid, 80);
  if (!g) return null;
  return store.members.find((m) => m.googleId === g) || null;
}

function persistMember(root, store, member) {
  const i = store.members.findIndex((m) => m.id === member.id);
  if (i < 0) store.members.unshift(member);
  else store.members[i] = member;
  writeStore(root, store);
}

function flood(key, n, ms) {
  const now = Date.now();
  const row = (hits.get(key) || []).filter((t) => now - t < ms);
  if (row.length >= n) {
    hits.set(key, row);
    return true;
  }
  row.push(now);
  hits.set(key, row);
  return false;
}

function loadSess(root) {
  ensureMembers(root);
  try {
    const raw = JSON.parse(fs.readFileSync(memberSessPath(root), "utf8")) || {};
    const now = Date.now();
    const out = {};
    for (const [k, s] of Object.entries(raw)) {
      if (s?.id && now - Number(s.at) <= SESS_MS) out[k] = { id: String(s.id), at: Number(s.at) };
    }
    return out;
  } catch {
    return {};
  }
}

function writeSess(root, map) {
  const tmp = memberSessPath(root) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(map) + "\n", { mode: 0o600 });
  fs.renameSync(tmp, memberSessPath(root));
}

export function memberCookie(tok, maxAge = Math.floor(SESS_MS / 1000)) {
  const age = maxAge == null ? 0 : maxAge;
  return `shop_member=${tok}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${age}`;
}

export function parseCookies(h) {
  const out = {};
  for (const p of String(h || "").split(";")) {
    const i = p.indexOf("=");
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  }
  return out;
}

export function setMemberSession(root, memberId) {
  const map = loadSess(root);
  const t = tok();
  map[t] = { id: memberId, at: Date.now() };
  writeSess(root, map);
  return t;
}

export function dropMemberSession(root, cookieHeader) {
  const t = parseCookies(cookieHeader).shop_member;
  if (!t) return memberCookie("", 0);
  const map = loadSess(root);
  delete map[t];
  writeSess(root, map);
  return memberCookie("", 0);
}

export function currentMember(root, req) {
  const t = parseCookies(req?.headers?.cookie).shop_member;
  if (!t) return null;
  const s = loadSess(root)[t];
  if (!s?.id) return null;
  const m = findById(loadMembers(root), s.id);
  if (!m || !m.activated) return null;
  return m;
}

function sessionJson(root, member, extra = {}) {
  const t = setMemberSession(root, member.id);
  return { body: { ok: true, member: publicOf(member), ...extra }, cookie: memberCookie(t) };
}

function touchCrm(root, member, isNew, oldEmail) {
  const body = {
    name: member.name,
    firstName: member.firstName,
    lastName: member.lastName,
    email: member.email,
    phone: member.phone,
    addresses: memberAddresses(member).map((a) => ({
      id: a.id,
      label: a.title,
      line: a.line,
      city: a.city,
      zip: a.zip,
    })),
  };
  const oldId =
    oldEmail && oldEmail !== member.email && !member.phone ? customerId({ email: oldEmail }) : undefined;
  upsertCustomer(root, body, oldId);
  if (isNew) onNewCustomer(root, { ...body, id: customerId(body) });
}

async function mailActivation(root, member, origin) {
  const brand = shopName(root);
  const href = `${origin}/hesap/aktivasyon?token=${encodeURIComponent(member.activateToken)}`;
  const text = [
    `Merhaba ${member.firstName || member.name || ""},`,
    "",
    `${brand} hesabınızı açmak için bağlantıya tıklayın:`,
    href,
    "",
    "Bağlantı 48 saat geçerlidir. Bu talebi siz açmadıysanız yok sayın.",
  ].join("\n");
  const html = `<p>Merhaba ${esc(member.firstName || member.name || "")},</p>
<p>${esc(brand)} hesabınızı açmak için aşağıdaki bağlantıya tıklayın:</p>
<p><a href="${href}">Hesabı aktifleştir</a></p>
<p style="color:#666;font-size:13px">Bağlantı 48 saat geçerlidir.</p>`;
  return sendEmail(loadSettings(root), {
    to: member.email,
    subject: `${brand} — hesap aktivasyonu`,
    text,
    html,
  });
}

async function mailReset(root, member, origin) {
  const brand = shopName(root);
  const href = `${origin}/sifre-sifirla?token=${encodeURIComponent(member.resetToken)}`;
  const text = `Merhaba ${member.firstName || ""},\n\nŞifrenizi yenilemek için:\n${href}\n\nBağlantı 2 saat geçerlidir.`;
  const html = `<p>Merhaba ${esc(member.firstName || "")},</p><p>Şifrenizi yenilemek için <a href="${href}">bu bağlantıya</a> tıklayın. 2 saat geçerlidir.</p>`;
  return sendEmail(loadSettings(root), {
    to: member.email,
    subject: `${brand} — şifre sıfırlama`,
    text,
    html,
  });
}

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function originOfReq(req) {
  const env = String(process.env.SHOP_ORIGIN || "").replace(/\/$/, "");
  if (env) return env;
  const proto = String(req?.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req?.headers?.["x-forwarded-host"] || req?.headers?.host || "").split(",")[0].trim();
  if (host) return `${proto === "http" ? "http" : "https"}://${host}`;
  return "https://localhost";
}

export async function registerMember(root, body, req) {
  if (!membersOn(root)) return { error: "kapalı" };
  const ip = String(req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "").split(",")[0].trim();
  if (flood(`reg:${ip}`, 8, 3600_000)) return { error: "limit" };
  const email = emailOk(body?.email);
  const pass = String(body?.password || "");
  const name = str(body?.name || `${body?.firstName || ""} ${body?.lastName || ""}`, 80);
  const phone = phoneOk(body?.phone);
  if (!email) return { error: "email" };
  if (pass.length < 8) return { error: "sifre" };
  if (!name) return { error: "ad" };
  const store = loadMembers(root);
  if (findByEmail(store, email)) return { error: "var" };
  const parts = splitName(name);
  const member = {
    id: nid(),
    email,
    phone,
    name,
    firstName: str(body?.firstName, 40) || parts.firstName,
    lastName: str(body?.lastName, 40) || parts.lastName,
    hash: hashPass(pass),
    googleId: "",
    activated: false,
    activateToken: tok(),
    activateExp: Date.now() + ACT_MS,
    resetToken: "",
    resetExp: 0,
    credit: 0,
    creditLog: [],
    addresses: [],
    createdAt: new Date().toISOString(),
    lastLoginAt: "",
  };
  persistMember(root, store, member);
  touchCrm(root, member, true);
  const origin = originOfReq(req);
  const mailed = await mailActivation(root, member, origin);
  return {
    ok: true,
    mailed: !!mailed.ok,
    mailError: mailed.ok ? "" : mailed.error || "",
    member: publicOf(member),
  };
}

export async function loginMember(root, body, req) {
  if (!membersOn(root)) return { error: "kapalı" };
  const ip = String(req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "").split(",")[0].trim();
  const email = emailOk(body?.email);
  if (flood(`login:${ip}:${email}`, 12, 15 * 60_000)) return { error: "limit" };
  const pass = String(body?.password || "");
  if (!email || !pass) return { error: "bilgi" };
  const store = loadMembers(root);
  const m = findByEmail(store, email);
  if (!m || !m.hash || !checkPass(pass, m.hash)) return { error: "bilgi" };
  if (!m.activated) return { error: "aktivasyon", email: m.email };
  m.lastLoginAt = new Date().toISOString();
  persistMember(root, store, m);
  return sessionJson(root, m);
}

export async function activateMember(root, token, req) {
  const t = str(token, 80);
  if (!t) return { error: "token" };
  const store = loadMembers(root);
  const m = store.members.find((x) => x.activateToken && x.activateToken === t);
  if (!m) return { error: "token" };
  if (m.activateExp && Date.now() > Number(m.activateExp)) return { error: "sure" };
  m.activated = true;
  m.activateToken = "";
  m.activateExp = 0;
  m.lastLoginAt = new Date().toISOString();
  persistMember(root, store, m);
  return sessionJson(root, m, { activated: true });
}

export async function resendActivation(root, email, req) {
  if (!membersOn(root)) return { error: "kapalı" };
  const ip = String(req?.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  if (flood(`resend:${ip}`, 6, 3600_000)) return { error: "limit" };
  const e = emailOk(email);
  if (!e) return { error: "email" };
  const store = loadMembers(root);
  const m = findByEmail(store, e);
  if (!m) return { ok: true };
  if (m.activated) return { ok: true, activated: true };
  m.activateToken = tok();
  m.activateExp = Date.now() + ACT_MS;
  persistMember(root, store, m);
  const mailed = await mailActivation(root, m, originOfReq(req));
  return { ok: true, mailed: !!mailed.ok };
}

export async function forgotPassword(root, email, req) {
  if (!membersOn(root)) return { error: "kapalı" };
  const ip = String(req?.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  if (flood(`forgot:${ip}`, 6, 3600_000)) return { error: "limit" };
  const e = emailOk(email);
  if (!e) return { error: "email" };
  const store = loadMembers(root);
  const m = findByEmail(store, e);
  if (!m || !m.hash) return { ok: true };
  m.resetToken = tok();
  m.resetExp = Date.now() + RESET_MS;
  persistMember(root, store, m);
  const mailed = await mailReset(root, m, originOfReq(req));
  return { ok: true, mailed: !!mailed.ok };
}

export async function resetPassword(root, body, req) {
  const t = str(body?.token, 80);
  const pass = String(body?.password || "");
  if (!t) return { error: "token" };
  if (pass.length < 8) return { error: "sifre" };
  const store = loadMembers(root);
  const m = store.members.find((x) => x.resetToken && x.resetToken === t);
  if (!m) return { error: "token" };
  if (m.resetExp && Date.now() > Number(m.resetExp)) return { error: "sure" };
  m.hash = hashPass(pass);
  m.resetToken = "";
  m.resetExp = 0;
  m.activated = true;
  m.lastLoginAt = new Date().toISOString();
  persistMember(root, store, m);
  return sessionJson(root, m);
}

export function patchMe(root, member, body) {
  const store = loadMembers(root);
  const m = findById(store, member.id);
  if (!m) return { error: "yok" };
  const prevEmail = m.email;
  if (body?.name != null || body?.firstName != null || body?.lastName != null) {
    const name = str(body.name || `${body.firstName || m.firstName} ${body.lastName || m.lastName}`, 80);
    const parts = splitName(name);
    m.name = name;
    m.firstName = str(body.firstName, 40) || parts.firstName;
    m.lastName = str(body.lastName, 40) || parts.lastName;
  }
  if (body?.phone != null) m.phone = phoneOk(body.phone);
  if (body?.email != null) {
    const next = emailOk(body.email);
    if (!next) return { error: "email" };
    if (next !== m.email) {
      if (!m.hash) return { error: "sifre-yok" };
      if (!body.current || !checkPass(String(body.current), m.hash)) return { error: "mevcut" };
      const taken = findByEmail(store, next);
      if (taken && taken.id !== m.id) return { error: "var" };
      m.email = next;
    }
  }
  if (body?.password) {
    if (String(body.password).length < 8) return { error: "sifre" };
    if (m.hash && (!body.current || !checkPass(String(body.current), m.hash))) return { error: "mevcut" };
    m.hash = hashPass(String(body.password));
  }
  if (Array.isArray(body?.addresses)) {
    m.addresses = memberAddresses({ addresses: body.addresses });
  }
  persistMember(root, store, m);
  touchCrm(root, m, false, prevEmail);
  return { ok: true, member: publicOf(m) };
}

export function memberOrders(root, member) {
  const ops = loadOps(root);
  const email = member.email;
  const phone = String(member.phone || "").replace(/\D/g, "");
  const rows = (ops.orders || []).filter((o) => {
    if (o.memberId && o.memberId === member.id) return true;
    const e = String(o.customer?.email || "").toLowerCase();
    const p = String(o.customer?.phone || "").replace(/\D/g, "");
    if (email && e === email) return true;
    if (phone.length >= 10 && p.length >= 10 && (p.endsWith(phone.slice(-10)) || phone.endsWith(p.slice(-10)))) return true;
    return false;
  });
  rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return rows.slice(0, 40).map((o) => ({
    id: o.id,
    status: o.status,
    total: o.total,
    payment: o.payment,
    paid: !!o.paid,
    createdAt: o.createdAt,
    items: (o.items || []).map((i) => ({ name: i.name, qty: i.qty, slug: i.slug })),
    cargo: o.cargo ? { company: o.cargo.company, tracking: o.cargo.tracking, trackUrl: o.cargo.trackUrl } : null,
  }));
}

export function listMembersAdmin(root) {
  const store = loadMembers(root);
  return {
    ok: true,
    google: adminGoogle(root),
    members: store.members.map((m) => publicOf(m)),
  };
}

export async function actMember(root, id, action, req) {
  const store = loadMembers(root);
  const m = findById(store, id);
  if (!m) return { error: "yok" };
  if (action === "activate") {
    m.activated = true;
    m.activateToken = "";
    m.activateExp = 0;
    persistMember(root, store, m);
    return { ok: true, member: publicOf(m) };
  }
  if (action === "deactivate") {
    m.activated = false;
    persistMember(root, store, m);
    return { ok: true, member: publicOf(m) };
  }
  if (action === "resend") {
    m.activateToken = tok();
    m.activateExp = Date.now() + ACT_MS;
    persistMember(root, store, m);
    const mailed = await mailActivation(root, m, originOfReq(req));
    return { ok: true, mailed: !!mailed.ok, member: publicOf(m) };
  }
  return { error: "islem" };
}

export function adjustMemberCredit(root, id, delta, extra = {}) {
  const store = loadMembers(root);
  const m = findById(store, id);
  if (!m) return { error: "yok" };
  const amount = money(delta);
  if (!amount) return { error: "tutar" };
  const next = money(creditOf(m) + amount);
  if (next < -0.009) return { error: "bakiye" };
  m.credit = Math.max(0, next);
  const log = Array.isArray(m.creditLog) ? m.creditLog : [];
  log.unshift({
    at: new Date().toISOString(),
    delta: amount,
    balance: m.credit,
    note: str(extra.note, 160) || (amount > 0 ? "Yükleme" : "Düşüm"),
    orderId: str(extra.orderId, 24),
    by: str(extra.by, 40) || "Yönetici",
  });
  m.creditLog = log.slice(0, 80);
  persistMember(root, store, m);
  return { ok: true, member: publicOf(m), credit: m.credit };
}

export function debitMemberCredit(root, id, amount, orderId) {
  return adjustMemberCredit(root, id, -Math.abs(money(amount)), {
    note: "Sipariş ödemesi",
    orderId: str(orderId, 24),
    by: "vitrin",
  });
}

export function adminCredit(root, id, body, by = "Yönetici") {
  const amount = money(body?.amount);
  if (!amount) return { error: "tutar" };
  if (Math.abs(amount) > 1_000_000) return { error: "tutar" };
  return adjustMemberCredit(root, id, amount, { note: body?.note, by: str(by, 40) || "Yönetici" });
}

export function walletRefundedAlready(root, memberId, orderId) {
  const m = findById(loadMembers(root), memberId);
  if (!m || !orderId) return false;
  return (m.creditLog || []).some((x) => x.orderId === orderId && Number(x.delta) > 0);
}

function googleRedirectUri(req) {
  return `${originOfReq(req)}/api/member/google/callback`;
}

export function googleStartUrl(root, req) {
  const g = loadMembers(root).google;
  if (!g.clientId) return { error: "google" };
  const state = tok();
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", g.clientId);
  u.searchParams.set("redirect_uri", googleRedirectUri(req));
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", state);
  u.searchParams.set("prompt", "select_account");
  const cookie = `shop_gstate=${state}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=600`;
  return { ok: true, url: u.toString(), cookie };
}

async function googleUserFromCode(root, req, code) {
  const g = loadMembers(root).google;
  if (!g.clientId || !g.clientSecret) return { error: "google" };
  const body = new URLSearchParams({
    code: String(code || ""),
    client_id: g.clientId,
    client_secret: g.clientSecret,
    redirect_uri: googleRedirectUri(req),
    grant_type: "authorization_code",
  });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(12000),
  });
  const d = await r.json().catch(() => ({}));
  if (!d.id_token && !d.access_token) return { error: "google", detail: d.error || "token" };
  if (d.id_token) return googleUserFromIdToken(root, d.id_token);
  const u = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${d.access_token}` },
    signal: AbortSignal.timeout(12000),
  });
  const info = await u.json().catch(() => ({}));
  if (!info.email) return { error: "google" };
  return { ok: true, email: emailOk(info.email), sub: str(info.sub, 80), name: str(info.name, 80), emailVerified: info.email_verified !== false };
}

async function googleUserFromIdToken(root, credential) {
  const g = loadMembers(root).google;
  if (!g.clientId) return { error: "google" };
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(String(credential || ""))}`, {
    signal: AbortSignal.timeout(12000),
  });
  const d = await r.json().catch(() => ({}));
  if (d.error || d.aud !== g.clientId) return { error: "google" };
  const email = emailOk(d.email);
  if (!email) return { error: "google" };
  if (d.email_verified === "false" || d.email_verified === false) return { error: "dogrulama" };
  return { ok: true, email, sub: str(d.sub, 80), name: str(d.name, 80), emailVerified: true };
}

function upsertGoogleMember(root, info) {
  const store = loadMembers(root);
  let m = findByGoogle(store, info.sub) || findByEmail(store, info.email);
  const isNew = !m;
  if (!m) {
    const parts = splitName(info.name || info.email.split("@")[0]);
    m = {
      id: nid(),
      email: info.email,
      phone: "",
      name: info.name || parts.firstName,
      firstName: parts.firstName,
      lastName: parts.lastName,
      hash: "",
      googleId: info.sub,
      activated: true,
      activateToken: "",
      activateExp: 0,
      resetToken: "",
      resetExp: 0,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      credit: 0,
      creditLog: [],
      addresses: [],
    };
  } else {
    m.googleId = m.googleId || info.sub;
    m.activated = true;
    m.activateToken = "";
    m.activateExp = 0;
    if (!m.name && info.name) {
      const parts = splitName(info.name);
      m.name = info.name;
      m.firstName = m.firstName || parts.firstName;
      m.lastName = m.lastName || parts.lastName;
    }
    m.lastLoginAt = new Date().toISOString();
  }
  persistMember(root, store, m);
  touchCrm(root, m, isNew);
  return m;
}

export async function googleCallback(root, req, { code, state }) {
  if (!membersOn(root)) return { error: "kapalı" };
  const expect = parseCookies(req.headers.cookie).shop_gstate;
  if (!state || !expect || state !== expect) return { error: "state" };
  const info = await googleUserFromCode(root, req, code);
  if (!info.ok) return info;
  const m = upsertGoogleMember(root, info);
  return sessionJson(root, m);
}

export async function googleCredential(root, req, credential) {
  if (!membersOn(root)) return { error: "kapalı" };
  const ip = String(req?.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  if (flood(`g:${ip}`, 20, 15 * 60_000)) return { error: "limit" };
  const info = await googleUserFromIdToken(root, credential);
  if (!info.ok) return info;
  const m = upsertGoogleMember(root, info);
  return sessionJson(root, m);
}

export { originOfReq };
