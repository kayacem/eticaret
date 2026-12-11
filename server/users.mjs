import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { backupCodes, checkTotp, newSecret, otpauthUrl } from "./totp.mjs";

export const PAGES = [
  { id: "home", label: "Dashboard" },
  { id: "products", label: "Ürünler" },
  { id: "orders", label: "Siparişler" },
  { id: "customers", label: "Müşteriler" },
  { id: "stock", label: "Stok ve Depo" },
  { id: "campaigns", label: "Kampanyalar" },
  { id: "payments", label: "Ödemeler" },
  { id: "shipping", label: "Kargo" },
  { id: "trendyol", label: "Trendyol" },
  { id: "hepsiburada", label: "Hepsiburada" },
  { id: "einvoice", label: "E-fatura" },
  { id: "content", label: "İçerik Yönetimi" },
  { id: "reviews", label: "Yorumlar" },
  { id: "questions", label: "Ürün soruları" },
  { id: "reports", label: "Raporlar" },
  { id: "seo", label: "SEO" },
  { id: "notify", label: "Bildirimler" },
  { id: "settings", label: "Ayarlar" },
];

export const PAGE_IDS = PAGES.map((p) => p.id);

export const ROLES = [
  { id: "admin", label: "Süper Admin", hint: "Tüm panel", pages: [...PAGE_IDS] },
  { id: "products", label: "Ürün Yöneticisi", hint: "Ürün ve stok", pages: ["home", "products", "stock", "trendyol", "hepsiburada", "questions", "notify"] },
  { id: "orders", label: "Sipariş Yöneticisi", hint: "Sipariş ve kargo", pages: ["home", "orders", "shipping", "customers", "trendyol", "hepsiburada", "questions", "notify"] },
  { id: "content", label: "İçerik Editörü", hint: "Sayfa ve blog", pages: ["home", "content", "seo", "campaigns", "reviews", "questions", "notify"] },
  { id: "finance", label: "Muhasebe", hint: "Ödeme ve raporlar", pages: ["home", "payments", "reports", "orders", "einvoice", "notify"] },
  { id: "staff", label: "Özel yetki", hint: "Sayfa bazlı erişim", pages: ["home", "orders", "notify"] },
];

export const ROLE_IDS = ROLES.map((r) => r.id);
const ROLE_PAGES = Object.fromEntries(ROLES.map((r) => [r.id, r.pages]));
const STAFF_DEFAULT = ROLE_PAGES.staff;

export function usersPath(root) {
  return path.join(root, "data", "users.json");
}

function str(v, n = 80) {
  return String(v ?? "").trim().slice(0, n);
}

function userKey(s) {
  return str(s, 40)
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9._-]+/g, "")
    .slice(0, 32);
}

export function hashPass(plain) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(String(plain), salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function checkPass(plain, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  try {
    const next = scryptSync(String(plain), salt, 32);
    const prev = Buffer.from(hash, "hex");
    if (next.length !== prev.length) return false;
    return timingSafeEqual(next, prev);
  } catch {
    return false;
  }
}

function nid() {
  return `u-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

function roleOf(u) {
  if (ROLE_IDS.includes(u?.role)) return u.role;
  return u?.role === "staff" ? "staff" : "admin";
}

function pagesOf(role, raw, override) {
  if (role === "admin") return [...PAGE_IDS];
  const preset = ROLE_PAGES[role] || STAFF_DEFAULT;
  const custom = Array.isArray(raw) ? raw.filter((p) => PAGE_IDS.includes(p)) : [];
  if ((override || role === "staff") && custom.length) return custom;
  return [...preset];
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    pages: pagesOf(u.role, u.pages, u.pagesOverride),
    pagesOverride: !!u.pagesOverride && u.role !== "admin",
    active: u.active !== false,
    totp: !!u.totpEnabled,
    lastLoginAt: u.lastLoginAt || "",
  };
}

function normalizeUser(u, i = 0) {
  const username = userKey(u?.username) || `kullanici${i + 1}`;
  const role = roleOf(u);
  const pagesOverride = !!u?.pagesOverride && role !== "admin";
  return {
    id: str(u?.id, 40) || nid(),
    username,
    name: str(u?.name, 80) || (role === "admin" ? "Süper Admin" : ROLES.find((r) => r.id === role)?.label || "Kullanıcı"),
    role,
    pagesOverride,
    pages: pagesOf(role, u?.pages, pagesOverride),
    active: u?.active !== false,
    hash: str(u?.hash, 200),
    totpEnabled: !!u?.totpEnabled,
    totpSecret: str(u?.totpSecret, 64),
    totpPending: str(u?.totpPending, 64),
    backup: Array.isArray(u?.backup) ? u.backup.map((x) => str(x, 200)).filter(Boolean).slice(0, 12) : [],
    lastLoginAt: str(u?.lastLoginAt, 40),
  };
}

function writeUsers(root, users) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(usersPath(root), JSON.stringify({ users }, null, 2) + "\n");
}

export function ensureUsers(root, bootstrapPass) {
  const file = usersPath(root);
  if (!fs.existsSync(file)) {
    const admin = normalizeUser({
      id: "admin",
      username: "admin",
      name: "Süper Admin",
      role: "admin",
      pages: PAGE_IDS,
      hash: hashPass(bootstrapPass || randomBytes(8).toString("base64url")),
      active: true,
    });
    writeUsers(root, [admin]);
  }
  return file;
}

export function loadUsers(root, bootstrapPass) {
  ensureUsers(root, bootstrapPass);
  try {
    const raw = JSON.parse(fs.readFileSync(usersPath(root), "utf8"));
    const users = (raw.users || []).map(normalizeUser);
    return users.length ? users : [];
  } catch {
    return [];
  }
}

export function listUsers(root, bootstrapPass) {
  return loadUsers(root, bootstrapPass).map(publicUser);
}

export function getUser(root, id, bootstrapPass) {
  return loadUsers(root, bootstrapPass).find((u) => u.id === id || u.username === userKey(id)) || null;
}

export function findByUsername(root, username, bootstrapPass) {
  const key = userKey(username);
  return loadUsers(root, bootstrapPass).find((u) => u.username === key) || null;
}

export function canPage(user, page) {
  if (!user || user.active === false) return false;
  if (user.role === "admin") return true;
  return pagesOf(user.role, user.pages, user.pagesOverride).includes(page);
}

export function isAdmin(user) {
  return !!user && user.role === "admin" && user.active !== false;
}

function adminCount(users) {
  return users.filter((u) => u.role === "admin" && u.active !== false).length;
}

function saveUser(root, users, draft) {
  const next = users.filter((u) => u.id !== draft.id);
  next.push(draft);
  writeUsers(root, next);
  return draft;
}

export function upsertUser(root, body, actor, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const oldId = str(body?.oldId || body?.id, 40);
  const prev = users.find((u) => u.id === oldId);
  if (!prev && !str(body?.password, 120)) return { error: "password" };
  const username = userKey(body?.username || prev?.username);
  if (!username) return { error: "username" };
  if (users.some((u) => u.username === username && u.id !== prev?.id)) return { error: "exists" };
  let role = ROLE_IDS.includes(body?.role) ? body.role : prev?.role || "staff";
  if (prev?.role === "admin" && role !== "admin" && adminCount(users) <= 1) return { error: "last" };
  if (prev && body?.active === false && prev.role === "admin" && adminCount(users) <= 1) return { error: "last" };
  const draft = normalizeUser({
    ...prev,
    ...body,
    id: prev?.id || nid(),
    username,
    role,
    pagesOverride: role === "admin" ? false : body?.pagesOverride != null ? !!body.pagesOverride : prev?.pagesOverride,
    hash: str(body?.password, 120) ? hashPass(body.password) : prev?.hash,
    totpSecret: prev?.totpSecret,
    totpPending: prev?.totpPending,
    totpEnabled: prev?.totpEnabled,
    backup: prev?.backup,
    lastLoginAt: prev?.lastLoginAt,
  });
  if (!draft.hash) return { error: "password" };
  saveUser(root, users, draft);
  return { user: publicUser(draft) };
}

export function deleteUser(root, id, actorId, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === id);
  if (!u) return { error: "missing" };
  if (u.id === actorId) return { error: "self" };
  if (u.role === "admin" && adminCount(users) <= 1) return { error: "last" };
  writeUsers(root, users.filter((x) => x.id !== id));
  return { ok: true };
}

export function loginUser(root, username, password, bootstrapPass) {
  const u = findByUsername(root, username, bootstrapPass);
  if (!u || u.active === false) return { error: "auth" };
  if (!checkPass(password, u.hash)) return { error: "auth" };
  return { user: u, needOtp: !!u.totpEnabled };
}

export function verifyPosaShopAdmin(root, username, password, bootstrapPass) {
  const raw = str(username, 80).toLowerCase();
  const names = [];
  if (raw) names.push(raw);
  const at = raw.indexOf("@");
  if (at > 0) names.push(raw.slice(0, at));
  const seen = new Set();
  for (const name of names) {
    const key = userKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const out = loginUser(root, key, password, bootstrapPass);
    if (out.error) continue;
    if (!isAdmin(out.user)) return { error: "role" };
    return { user: out.user };
  }
  return { error: "auth" };
}

export function touchLogin(root, id, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === id);
  if (!u) return;
  u.lastLoginAt = new Date().toISOString();
  writeUsers(root, users);
}

export function verifyOtp(user, code) {
  if (!user?.totpEnabled) return { ok: true };
  if (checkTotp(user.totpSecret, code)) return { ok: true };
  const raw = String(code || "").replace(/\s/g, "").toLowerCase();
  const i = (user.backup || []).findIndex((h) => checkPass(raw, h));
  if (i < 0) return { error: "otp" };
  return { ok: true, consume: i };
}

export function consumeBackup(root, userId, index, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === userId);
  if (!u) return;
  u.backup = (u.backup || []).filter((_, i) => i !== index);
  writeUsers(root, users);
}

export function startTotp(root, userId, issuer, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === userId);
  if (!u) return { error: "missing" };
  const secret = newSecret();
  u.totpPending = secret;
  writeUsers(root, users);
  return {
    secret,
    otpauth: otpauthUrl(secret, u.username, issuer),
    enabled: !!u.totpEnabled,
  };
}

export function confirmTotp(root, userId, code, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === userId);
  if (!u) return { error: "missing" };
  if (!u.totpPending || !checkTotp(u.totpPending, code)) return { error: "otp" };
  const codes = backupCodes(8);
  u.totpSecret = u.totpPending;
  u.totpPending = "";
  u.totpEnabled = true;
  u.backup = codes.map((c) => hashPass(c));
  writeUsers(root, users);
  return { ok: true, backup: codes };
}

export function disableTotp(root, userId, { password, code }, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === userId);
  if (!u) return { error: "missing" };
  if (!checkPass(password, u.hash)) return { error: "auth" };
  if (u.totpEnabled) {
    const otp = verifyOtp(u, code);
    if (!otp.ok) return { error: "otp" };
  }
  u.totpEnabled = false;
  u.totpSecret = "";
  u.totpPending = "";
  u.backup = [];
  writeUsers(root, users);
  return { ok: true };
}

export function resetTotp(root, userId, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === userId);
  if (!u) return { error: "missing" };
  u.totpEnabled = false;
  u.totpSecret = "";
  u.totpPending = "";
  u.backup = [];
  writeUsers(root, users);
  return { ok: true };
}

export function changePassword(root, userId, { password, next }, bootstrapPass) {
  const users = loadUsers(root, bootstrapPass);
  const u = users.find((x) => x.id === userId);
  if (!u) return { error: "missing" };
  if (!checkPass(password, u.hash)) return { error: "auth" };
  if (!str(next, 120) || String(next).length < 6) return { error: "password" };
  u.hash = hashPass(next);
  writeUsers(root, users);
  return { ok: true };
}
