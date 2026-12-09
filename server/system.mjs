import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CURRENCIES = {
  TRY: { symbol: "₺", locale: "tr-TR" },
  USD: { symbol: "$", locale: "en-US" },
  EUR: { symbol: "€", locale: "de-DE" },
  GBP: { symbol: "£", locale: "en-GB" },
};

function str(v, n = 240) {
  return String(v ?? "").trim().slice(0, n);
}

function num(v, d = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

function seedSecurity() {
  return JSON.parse(fs.readFileSync(path.join(DIR, "seed-system.json"), "utf8"));
}

export function configPath(root) {
  return path.join(root, "config.json");
}

export function securityPath(root) {
  return path.join(root, "data", "system.json");
}

export function backupsDir(root) {
  return path.join(root, "data", "backups");
}

export function emptyShop() {
  return {
    logo: "",
    favicon: "",
    currency: "TRY",
    vatDefault: 20,
    vatRates: [0, 1, 10, 20],
    pricesIncludeVat: true,
    locale: "tr",
    languages: [
      { id: "tr", label: "Türkçe", enabled: true },
      { id: "en", label: "English", enabled: true },
    ],
    maintenance: false,
    maintenanceMsg: "Mağaza kısa süreliğine bakımda. Lütfen sonra tekrar deneyin.",
    social: {
      instagram: "",
      facebook: "",
      twitter: "",
      youtube: "",
      tiktok: "",
      linkedin: "",
    },
    contact: {
      phone: "",
      email: "",
      whatsapp: "",
      address: "",
      hours: "",
      map: "",
    },
    invoice: {
      title: "",
      taxOffice: "",
      taxNo: "",
      mersis: "",
      tradeReg: "",
      address: "",
      city: "",
      email: "",
      phone: "",
    },
    colors: {
      forest: "",
      sage: "",
      clay: "",
      cream: "",
      paper: "",
      ink: "",
    },
  };
}

function langOf(raw, i) {
  const id = str(raw?.id, 8).toLowerCase().replace(/[^a-z-]/g, "") || `l${i}`;
  return { id, label: str(raw?.label, 40) || id, enabled: raw?.enabled !== false };
}

export function normalizeShop(raw = {}) {
  const d = emptyShop();
  const social = { ...d.social, ...(raw.social || {}) };
  const contact = { ...d.contact, ...(raw.contact || {}) };
  const invoice = { ...d.invoice, ...(raw.invoice || {}) };
  const colors = { ...d.colors, ...(raw.colors || {}) };
  const currency = CURRENCIES[raw.currency] ? raw.currency : "TRY";
  let vatRates = Array.isArray(raw.vatRates) ? raw.vatRates.map((n) => Math.max(0, num(n))).filter((n) => n <= 30) : d.vatRates;
  if (!vatRates.length) vatRates = d.vatRates;
  let languages = (Array.isArray(raw.languages) ? raw.languages : d.languages).map(langOf);
  if (!languages.length) languages = d.languages;
  if (!languages.some((l) => l.enabled)) languages[0].enabled = true;
  const locale = languages.some((l) => l.id === raw.locale && l.enabled) ? raw.locale : languages.find((l) => l.enabled)?.id || "tr";
  return {
    logo: str(raw.logo, 240),
    favicon: str(raw.favicon, 240),
    currency,
    vatDefault: vatRates.includes(num(raw.vatDefault, 20)) ? num(raw.vatDefault, 20) : vatRates[0],
    vatRates: [...new Set(vatRates)],
    pricesIncludeVat: raw.pricesIncludeVat !== false,
    locale,
    languages,
    maintenance: !!raw.maintenance,
    maintenanceMsg: str(raw.maintenanceMsg, 400) || d.maintenanceMsg,
    social: {
      instagram: str(social.instagram, 160),
      facebook: str(social.facebook, 160),
      twitter: str(social.twitter, 160),
      youtube: str(social.youtube, 160),
      tiktok: str(social.tiktok, 160),
      linkedin: str(social.linkedin, 160),
    },
    contact: {
      phone: str(contact.phone, 40),
      email: str(contact.email, 80).toLowerCase(),
      whatsapp: String(contact.whatsapp || "").replace(/\D/g, "").slice(0, 15),
      address: str(contact.address, 240),
      hours: str(contact.hours, 120),
      map: str(contact.map, 240),
    },
    invoice: {
      title: str(invoice.title, 120),
      taxOffice: str(invoice.taxOffice, 80),
      taxNo: str(invoice.taxNo, 20),
      mersis: str(invoice.mersis, 32),
      tradeReg: str(invoice.tradeReg, 32),
      address: str(invoice.address, 240),
      city: str(invoice.city, 80),
      email: str(invoice.email, 80).toLowerCase(),
      phone: str(invoice.phone, 40),
    },
    colors: {
      forest: str(colors.forest, 20),
      sage: str(colors.sage, 20),
      clay: str(colors.clay, 20),
      cream: str(colors.cream, 20),
      paper: str(colors.paper, 20),
      ink: str(colors.ink, 20),
    },
  };
}

export function loadConfig(root) {
  try {
    return JSON.parse(fs.readFileSync(configPath(root), "utf8"));
  } catch {
    return {};
  }
}

export function saveConfig(root, body = {}) {
  const prev = loadConfig(root);
  const prevShop = prev.shop || {};
  const nextShop =
    body.shop != null
      ? {
          ...prevShop,
          ...body.shop,
          social: { ...(prevShop.social || {}), ...(body.shop.social || {}) },
          contact: { ...(prevShop.contact || {}), ...(body.shop.contact || {}) },
          invoice: { ...(prevShop.invoice || {}), ...(body.shop.invoice || {}) },
          colors: { ...(prevShop.colors || {}), ...(body.shop.colors || {}) },
        }
      : prevShop;
  const next = {
    theme: str(body.theme ?? prev.theme, 40) || "sage-earth",
    brand: { ...(prev.brand || {}), ...(body.brand || {}) },
    campaign: body.campaign || prev.campaign,
    shop: normalizeShop(nextShop),
  };
  fs.writeFileSync(configPath(root), JSON.stringify(next, null, 2) + "\n");
  return next;
}

export function loadShop(root) {
  return normalizeShop(loadConfig(root).shop || {});
}

export function saveShop(root, shop, brandPatch) {
  const body = { shop };
  if (brandPatch) body.brand = brandPatch;
  return saveConfig(root, body);
}

export function ensureSystem(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(backupsDir(root), { recursive: true });
  if (!fs.existsSync(securityPath(root))) {
    fs.writeFileSync(securityPath(root), JSON.stringify(seedSecurity(), null, 2) + "\n");
  }
  const cfg = loadConfig(root);
  if (!cfg.shop) saveConfig(root, { shop: emptyShop() });
}

export function loadSecurity(root) {
  ensureSystem(root);
  const d = seedSecurity();
  try {
    const raw = JSON.parse(fs.readFileSync(securityPath(root), "utf8"));
    return {
      require2fa: !!raw.require2fa,
      sessionHours: Math.min(720, Math.max(1, Math.round(num(raw.sessionHours, d.sessionHours) || 720))),
    };
  } catch {
    return { require2fa: false, sessionHours: 720 };
  }
}

export function saveSecurity(root, body) {
  const next = loadSecurity(root);
  if (body.require2fa != null) next.require2fa = !!body.require2fa;
  if (body.sessionHours != null) next.sessionHours = Math.min(720, Math.max(1, Math.round(num(body.sessionHours, 720))));
  fs.writeFileSync(securityPath(root), JSON.stringify(next, null, 2) + "\n");
  return next;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function backupNameOk(name) {
  return /^shop-\d{8}-\d{6}\.tgz$/.test(String(name || ""));
}

export function listBackups(root) {
  ensureSystem(root);
  const dir = backupsDir(root);
  return fs
    .readdirSync(dir)
    .filter(backupNameOk)
    .map((file) => {
      const st = fs.statSync(path.join(dir, file));
      return { file, size: st.size, at: st.mtime.toISOString() };
    })
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, 30);
}

export function makeBackup(root) {
  ensureSystem(root);
  const file = `shop-${stamp()}.tgz`;
  const dest = path.join(backupsDir(root), file);
  const r = spawnSync("tar", ["-czf", dest, "--exclude=data/backups", "--exclude=data/sessions.json", "config.json", "data"], { cwd: root, encoding: "utf8" });
  if (r.status !== 0 || !fs.existsSync(dest)) return { error: str(r.stderr, 160) || "tar" };
  const extras = listBackups(root).slice(20);
  for (const x of extras) {
    try {
      fs.unlinkSync(path.join(backupsDir(root), x.file));
    } catch {
      /* */
    }
  }
  const st = fs.statSync(dest);
  return { ok: true, file, size: st.size, at: st.mtime.toISOString() };
}

export function restoreBackup(root, file) {
  if (!backupNameOk(file)) return { error: "name" };
  const dest = path.join(backupsDir(root), file);
  if (!fs.existsSync(dest)) return { error: "missing" };
  const r = spawnSync("tar", ["-xzf", dest, "-C", root], { encoding: "utf8" });
  if (r.status !== 0) return { error: str(r.stderr, 160) || "tar" };
  return { ok: true };
}

export function deleteBackup(root, file) {
  if (!backupNameOk(file)) return { error: "name" };
  const dest = path.join(backupsDir(root), file);
  if (!fs.existsSync(dest)) return { error: "missing" };
  fs.unlinkSync(dest);
  return { ok: true };
}

export function backupFile(root, file) {
  if (!backupNameOk(file)) return null;
  const dest = path.join(backupsDir(root), file);
  return fs.existsSync(dest) ? dest : null;
}

export function currencyOf(code) {
  return CURRENCIES[code] || CURRENCIES.TRY;
}
