#!/usr/bin/env node
/**
 * Tenant-agnostic shop admin API.
 * Env: SHOP_ROOT, ADMIN_PASSWORD, ADMIN_PORT
 */
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  addOrder,
  computeDashboard,
  ensureOps,
  getOrder,
  loadOps,
  ordersCsv,
  ordersExcel,
  patchOrder,
  saveCancelMeta,
} from "./ops.mjs";
import { computeReports, reportsCsv, reportsExcel, reportsPdf, reportsPrintHtml } from "./reports.mjs";
import { addCash, deleteCash, ensureCash } from "./cash.mjs";
import {
  addRedirect,
  ensureSeo,
  googleVerify,
  loadSeo,
  originOf,
  publicSeo,
  resolveMeta,
  robotsTxt,
  saveSeo,
  shareHtml,
  sitemapXml,
} from "./seo.mjs";
import {
  addReview,
  adminReviews,
  deleteReview,
  ensureReviews,
  patchReview,
  publicReviews,
  reportReview,
  summaryReviews,
} from "./reviews.mjs";
import {
  addQuestion,
  adminQuestions,
  deleteQuestion,
  ensureQuestions,
  patchQuestion,
  publicQuestions,
} from "./questions.mjs";
import {
  bulkProducts,
  deleteCategory,
  deleteProduct,
  ensureCatalog,
  inventoryFromCatalog,
  loadCatalog,
  patchProduct,
  publicCatalog,
  upsertCategory,
  upsertProduct,
} from "./catalog.mjs";
import { importFromMarketplaceUrl } from "./marketplace-import.mjs";
import {
  ensureCustomers,
  getCustomer,
  listCustomers,
  loadCrm,
  patchCustomer,
  upsertCustomer,
} from "./customers.mjs";
import {
  attachGift,
  checkAutoDeals,
  checkCoupon,
  checkGift,
  deleteCampaign,
  describeCampaign,
  ensureCampaigns,
  loadCampaigns,
  patchCampaign,
  redeemCoupon,
  upsertCampaign,
} from "./campaigns.mjs";
import {
  applyOrderStatusStock,
  applyOrderStock,
  availableOf,
  deleteSupplier,
  deleteWarehouse,
  ensureStock,
  finishCount,
  moveStock,
  patchStockItem,
  removeStockItem,
  startCount,
  syncProductInventory,
  upsertSupplier,
  upsertWarehouse,
  viewStock,
} from "./stock.mjs";
import {
  canPage,
  changePassword,
  confirmTotp,
  consumeBackup,
  deleteUser,
  disableTotp,
  ensureUsers,
  getUser,
  isAdmin,
  listUsers,
  loginUser,
  publicUser,
  resetTotp,
  ROLES,
  startTotp,
  touchLogin,
  upsertUser,
  verifyOtp,
  verifyPosaShopAdmin,
} from "./users.mjs";
import { actionOf, ensureAudit, listAudit, logAudit } from "./audit.mjs";
import {
  checkoutPlan,
  confirmPayment,
  consumeCodOtp,
  ensurePayments,
  failPayment,
  otpFlood,
  publicMethods,
  recordCheckout,
  refundPayment,
  rejectCardPayload,
  saveHavaleReceipt,
  saveMethods,
  saveProviders,
  sendCheckoutOtp,
  testProvider,
  trPhone,
  verifyCheckoutOtp,
  viewPayments,
  onOrderPatched,
} from "./payments.mjs";
import { getPaytrToken, handlePaytrNotify } from "./paytr.mjs";
import {
  adminCms,
  ensureCms,
  publicCms,
  saveCms,
} from "./cms.mjs";
import { setupAlerts } from "./setup.mjs";
import {
  createLabel,
  createOffShip,
  ensureShipping,
  publicShipping,
  quoteShipping,
  renderLabel,
  saveCarriers,
  savePacks,
  saveRates,
  saveZones,
  setShipStatus,
  setTracking,
  testCarrier,
  viewShipping,
  onOrderCargo,
} from "./shipping.mjs";
import {
  actReturn,
  customerTrackCargo,
  ensureReturns,
  lookupReturn,
  requestReturn,
  returnsOfOrder,
  viewReturns,
} from "./returns.mjs";
import {
  adminNotify,
  deleteNotice,
  ensureNotify,
  listInbox,
  markRead,
  maybeNewCustomerFromOrder,
  onNewCustomer,
  onOrder,
  onPayFail,
  onReturn,
  onStock,
  loadSettings as loadNotifyCfg,
  publicSettings as publicNotify,
  saveSettings as saveNotify,
  sendTest,
  unreadCount,
} from "./notify.mjs";
import {
  backupFile,
  deleteBackup,
  ensureSystem,
  listBackups,
  loadConfig,
  loadSecurity,
  loadShop,
  makeBackup,
  restoreBackup,
  saveConfig,
  saveSecurity,
  saveShop,
} from "./system.mjs";
import {
  addNewsletter,
  addStockAlert,
  ensureGrow,
  fireStockAlerts,
  publicPopup,
  remindCart,
  saveAbandonedCart,
  saveFeatures,
  savePopup,
  trackOrder,
  viewGrow,
} from "./grow.mjs";
import {
  ensureTrendyol,
  ingestWebhook,
  listCategories,
  listTyOrders,
  publicTy,
  pullOrders,
  pushAllProducts,
  pushProduct,
  registerWebhook,
  saveTySettings,
  searchBrands,
  startTyPoll,
  testTy,
  tyAfterLocalChange,
  tyAfterProductSave,
  verifyTyWebhook,
} from "./trendyol.mjs";
import {
  ensureHepsiburada,
  hbAfterLocalChange,
  listHbOrders,
  publicHb,
  pullHbOrders,
  pushAllHb,
  pushInventory as pushHbInventory,
  saveHbSettings,
  startHbPoll,
  testHb,
} from "./hepsiburada.mjs";
import { notifyOrderCancel, publicMarkets, pushMarkets } from "./marketplaces.mjs";
import {
  ensureEinvoice,
  issueInvoice,
  publicEi,
  saveEiSettings,
} from "./einvoice.mjs";
import {
  disconnectParasut,
  finishParasutOAuth,
  refreshParasutDoc,
  startParasutOAuth,
  testParasut,
} from "./parasut.mjs";
import {
  actMember,
  activateMember,
  adminCredit,
  currentMember,
  debitMemberCredit,
  dropMemberSession,
  ensureMembers,
  forgotPassword,
  googleCallback,
  googleCredential,
  googleStartUrl,
  listMembersAdmin,
  loginMember,
  memberOrders,
  membersOn,
  patchMe,
  publicMemberConfig,
  publicOf,
  registerMember,
  resendActivation,
  resetPassword,
  saveGoogle,
} from "./members.mjs";
import {
  ensureLabels,
  loadLabelTpl,
  renderOrderLabels,
  renderProductLabels,
  saveLabelTpl,
  SIZES,
} from "./labels.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.SHOP_ROOT || "/var/www/biointense.com.tr";
const PORT = Number(process.env.ADMIN_PORT || 3024);
const PASS_FILE = process.env.ADMIN_PASS_FILE || path.join(DIR, ".admin-pass");

function loadPass() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (fs.existsSync(PASS_FILE)) return fs.readFileSync(PASS_FILE, "utf8").trim();
  const p = randomBytes(6).toString("base64url");
  fs.writeFileSync(PASS_FILE, p + "\n", { mode: 0o600 });
  return p;
}

const PASS = loadPass();
const SESS_FILE = path.join(ROOT, "data", "sessions.json");
const otpTickets = new Map();
const posaTickets = new Map();
const pendingAudit = new WeakMap();
const SKIP_AUDIT = new Set(["/api/notify/read", "/api/me/2fa/start", "/api/upload", "/api/payments/paytr/notify"]);
const MAX_BODY = 16 * 1024 * 1024;

function cleanIp(s) {
  let v = String(s || "").trim();
  if (v.startsWith("::ffff:")) v = v.slice(7);
  if (v === "::1") return "127.0.0.1";
  return v.slice(0, 45);
}

function clientIp(req) {
  const h = req.headers || {};
  for (const raw of [
    h["cf-connecting-ip"],
    h["true-client-ip"],
    h["x-real-ip"],
    String(h["x-forwarded-for"] || "").split(",")[0],
    req.socket?.remoteAddress,
  ]) {
    const ip = cleanIp(raw);
    if (ip) return ip;
  }
  return "";
}

function isLoopbackReq(req) {
  const remote = String(req.socket?.remoteAddress || "");
  if (remote !== "127.0.0.1" && remote !== "::1" && remote !== "::ffff:127.0.0.1") return false;
  const real = String(req.headers["x-real-ip"] || "").trim();
  if (real && real !== "127.0.0.1" && real !== "::1") return false;
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  if (fwd && fwd !== "127.0.0.1" && fwd !== "::1") return false;
  return true;
}

function brandName() {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
    return String(c.brand?.name || "Mağaza").slice(0, 40);
  } catch {
    return "Mağaza";
  }
}

function reportQ(url) {
  return {
    from: url.searchParams.get("from") || "",
    to: url.searchParams.get("to") || "",
    grain: url.searchParams.get("grain") || "day",
    pay: url.searchParams.get("pay") || "all",
    status: url.searchParams.get("status") || "all",
    city: url.searchParams.get("city") || "all",
    q: url.searchParams.get("q") || "",
  };
}

function sessionSecs() {
  return (loadSecurity(ROOT).sessionHours || 720) * 3600;
}

function cookieSession(tok, maxAge) {
  const age = maxAge == null ? sessionSecs() : maxAge;
  return `shop_admin=${tok}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${age}`;
}

function loadSessions() {
  try {
    const raw = JSON.parse(fs.readFileSync(SESS_FILE, "utf8"));
    const now = Date.now();
    const max = sessionSecs() * 1000;
    const m = new Map();
    for (const [tok, s] of Object.entries(raw || {})) {
      if (s?.userId && Number(s.at) && now - Number(s.at) <= max) {
        m.set(tok, { userId: String(s.userId), at: Number(s.at) });
      }
    }
    return m;
  } catch {
    return new Map();
  }
}

const sessions = loadSessions();

function persistSessions() {
  const now = Date.now();
  const max = sessionSecs() * 1000;
  const obj = {};
  for (const [tok, s] of sessions) {
    if (s?.userId && now - s.at <= max) obj[tok] = { userId: s.userId, at: s.at };
  }
  fs.mkdirSync(path.dirname(SESS_FILE), { recursive: true });
  const tmp = SESS_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj) + "\n", { mode: 0o600 });
  fs.renameSync(tmp, SESS_FILE);
}

function packUser(u) {
  return { ...publicUser(u), require2fa: !!loadSecurity(ROOT).require2fa };
}

function setSession(_res, userId) {
  const tok = randomBytes(24).toString("hex");
  sessions.set(tok, { userId, at: Date.now() });
  persistSessions();
  return cookieSession(tok);
}

function dropSession(tok) {
  if (!tok || !sessions.has(tok)) return;
  sessions.delete(tok);
  persistSessions();
}

function parseCookies(h) {
  const out = {};
  for (const p of String(h || "").split(";")) {
    const i = p.indexOf("=");
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  }
  return out;
}

function currentUser(req) {
  const tok = parseCookies(req.headers.cookie).shop_admin;
  const s = tok && sessions.get(tok);
  if (!s?.userId) return null;
  if (Date.now() - s.at > sessionSecs() * 1000) {
    dropSession(tok);
    return null;
  }
  const u = getUser(ROOT, s.userId, PASS);
  if (!u || u.active === false) return null;
  return u;
}

function isAuthed(req) {
  return Boolean(currentUser(req));
}

function allowedApi(user, path, method) {
  if (path === "/api/setup") return true;
  if (path.startsWith("/api/me/")) return true;
  if (path.startsWith("/api/users")) return isAdmin(user);
  if (path === "/api/config") return canPage(user, "settings");
  if (path.startsWith("/api/customers") || path.startsWith("/api/members")) return canPage(user, "customers");
  if (path.startsWith("/api/campaigns")) return canPage(user, "campaigns");
  if (path === "/api/dashboard") {
    return canPage(user, "home") || canPage(user, "orders") || canPage(user, "reports");
  }
  if (path.startsWith("/api/reports")) return canPage(user, "reports") || canPage(user, "home");
  if (path.startsWith("/api/orders") || path.startsWith("/api/returns")) return canPage(user, "orders") || canPage(user, "reports");
  if (path.startsWith("/api/labels")) return canPage(user, "orders") || canPage(user, "products");
  if (path === "/api/catalog/admin" && method === "GET") {
    return canPage(user, "products") || canPage(user, "stock") || canPage(user, "campaigns") || canPage(user, "settings") || canPage(user, "shipping");
  }
  if (path.startsWith("/api/catalog")) return canPage(user, "products");
  if (path.startsWith("/api/stock")) return canPage(user, "stock");
  if (path === "/api/payments" && method === "GET") {
    return canPage(user, "payments") || canPage(user, "orders") || canPage(user, "reports");
  }
  if (path === "/api/payments/confirm" || path === "/api/payments/fail" || path === "/api/payments/refund") {
    return canPage(user, "payments") || canPage(user, "orders");
  }
  if (path.startsWith("/api/payments")) return canPage(user, "payments");
  if (path === "/api/shipping" && method === "GET") {
    return canPage(user, "shipping") || canPage(user, "orders") || canPage(user, "reports");
  }
  if (path === "/api/shipping/label" || path.startsWith("/api/shipping/label/") || path === "/api/shipping/track" || path === "/api/shipping/status") {
    return canPage(user, "shipping") || canPage(user, "orders");
  }
  if (path.startsWith("/api/shipping")) return canPage(user, "shipping");
  if (path.startsWith("/api/grow")) return canPage(user, "campaigns") || canPage(user, "customers");
  if (path.startsWith("/api/cms")) return canPage(user, "content");
  if (path.startsWith("/api/reviews")) return canPage(user, "reviews");
  if (path.startsWith("/api/questions")) {
    return canPage(user, "questions") || canPage(user, "reviews") || canPage(user, "products") || canPage(user, "orders") || canPage(user, "customers");
  }
  if (path.startsWith("/api/seo")) return canPage(user, "seo") || canPage(user, "content") || canPage(user, "settings");
  if (path === "/api/notify/test") return canPage(user, "notify") || canPage(user, "settings");
  if (path.startsWith("/api/notify")) return canPage(user, "notify");
  if (path.startsWith("/api/trendyol")) {
    return canPage(user, "trendyol") || canPage(user, "orders") || canPage(user, "products") || canPage(user, "settings");
  }
  if (path.startsWith("/api/hepsiburada")) {
    return canPage(user, "hepsiburada") || canPage(user, "trendyol") || canPage(user, "orders") || canPage(user, "products") || canPage(user, "settings");
  }
  if (path.startsWith("/api/marketplaces")) {
    return (
      canPage(user, "ilan") ||
      canPage(user, "trendyol") ||
      canPage(user, "hepsiburada") ||
      canPage(user, "products") ||
      canPage(user, "orders") ||
      canPage(user, "settings")
    );
  }
  if (path.startsWith("/api/einvoice")) {
    return canPage(user, "einvoice") || canPage(user, "orders") || canPage(user, "payments") || canPage(user, "settings");
  }
  if (path === "/api/posa/sso") return isAdmin(user);
  if (path === "/api/system/restore" || (path.startsWith("/api/system/backup") && method !== "GET")) return isAdmin(user);
  if (path.startsWith("/api/system")) return canPage(user, "settings");
  if (path === "/api/upload") return canPage(user, "products") || canPage(user, "settings") || canPage(user, "content") || canPage(user, "reviews") || canPage(user, "seo");
  return true;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on("data", (c) => {
      n += c.length;
      if (n > MAX_BODY) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function redirect(res, loc, extra = {}) {
  res.writeHead(302, { Location: loc, "Cache-Control": "no-store", ...extra });
  res.end();
}

function memberReply(res, out, fail = 400) {
  if (out?.cookie) return json(res, 200, out.body, { "Set-Cookie": out.cookie });
  if (out?.error) return json(res, fail, out);
  return json(res, 200, out);
}

function json(res, code, obj, extra = {}) {
  const meta = pendingAudit.get(res);
  if (meta && code < 400) {
    pendingAudit.delete(res);
    try {
      logAudit(ROOT, meta);
    } catch {
      /* */
    }
  }
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extra,
  });
  res.end(body);
}

function ensureDirs() {
  fs.mkdirSync(path.join(ROOT, "uploads"), { recursive: true });
  ensureOps(ROOT);
  ensureCatalog(ROOT);
  ensureCustomers(ROOT);
  ensureCampaigns(ROOT);
  ensureStock(ROOT);
  ensureUsers(ROOT, PASS);
  ensurePayments(ROOT);
  ensureShipping(ROOT);
  ensureCms(ROOT);
  ensureReviews(ROOT);
  ensureQuestions(ROOT);
  ensureSeo(ROOT);
  ensureNotify(ROOT);
  ensureAudit(ROOT);
  ensureSystem(ROOT);
  ensureTrendyol(ROOT);
  ensureHepsiburada(ROOT);
  ensureEinvoice(ROOT);
  ensureGrow(ROOT);
  ensureReturns(ROOT);
  ensureMembers(ROOT);
  ensureLabels(ROOT);
  ensureCash(ROOT);
}

function tyStock(slugs) {
  for (const s of slugs || []) {
    tyAfterLocalChange(ROOT, s);
    hbAfterLocalChange(ROOT, s);
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  try {
    if (req.method === "GET" && url.pathname === "/api/me") {
      const u = currentUser(req);
      return json(res, 200, { ok: !!u, user: u ? packUser(u) : null });
    }

    if (req.method === "POST" && url.pathname === "/api/login") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = loginUser(ROOT, body.username, body.password, PASS);
      if (out.error) {
        logAudit(ROOT, {
          actor: String(body.username || "").slice(0, 40),
          action: "Giriş başarısız",
          ip: clientIp(req),
        });
        return json(res, 401, { ok: false });
      }
      if (out.needOtp) {
        const ticket = randomBytes(16).toString("hex");
        otpTickets.set(ticket, { userId: out.user.id, at: Date.now() });
        return json(res, 200, { ok: true, needOtp: true, ticket });
      }
      touchLogin(ROOT, out.user.id, PASS);
      logAudit(ROOT, {
        actor: out.user.name || out.user.username,
        actorId: out.user.id,
        action: "Giriş",
        ip: clientIp(req),
      });
      return json(res, 200, { ok: true, user: packUser(out.user) }, { "Set-Cookie": setSession(res, out.user.id) });
    }

    if (req.method === "POST" && url.pathname === "/api/login/otp") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const t = otpTickets.get(String(body.ticket || ""));
      if (!t || Date.now() - t.at > 5 * 60 * 1000) {
        if (t) otpTickets.delete(String(body.ticket || ""));
        return json(res, 401, { ok: false, error: "otp" });
      }
      const u = getUser(ROOT, t.userId, PASS);
      const otp = u && verifyOtp(u, body.code);
      if (!u || !otp?.ok) {
        logAudit(ROOT, { actor: u?.username || "—", actorId: t.userId, action: "2FA başarısız", ip: clientIp(req) });
        return json(res, 401, { ok: false, error: "otp" });
      }
      otpTickets.delete(String(body.ticket || ""));
      if (otp.consume != null) consumeBackup(ROOT, u.id, otp.consume, PASS);
      touchLogin(ROOT, u.id, PASS);
      logAudit(ROOT, { actor: u.name || u.username, actorId: u.id, action: "Giriş (2FA)", ip: clientIp(req) });
      return json(res, 200, { ok: true, user: packUser(u) }, { "Set-Cookie": setSession(res, u.id) });
    }

    if (req.method === "POST" && url.pathname === "/api/logout") {
      const me = currentUser(req);
      const tok = parseCookies(req.headers.cookie).shop_admin;
      dropSession(tok);
      if (me) logAudit(ROOT, { actor: me.name || me.username, actorId: me.id, action: "Çıkış", ip: clientIp(req) });
      return json(res, 200, { ok: true }, { "Set-Cookie": cookieSession("", 0) });
    }

    if (req.method === "GET" && url.pathname === "/api/catalog") {
      return json(res, 200, publicCatalog(loadCatalog(ROOT)));
    }

    if (req.method === "POST" && url.pathname === "/api/coupon/check") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, checkCoupon(ROOT, body));
    }
    if (req.method === "POST" && url.pathname === "/api/coupon/auto") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, checkAutoDeals(ROOT, body));
    }
    if (req.method === "POST" && url.pathname === "/api/coupon/gift") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, checkGift(ROOT, body));
    }

    if (req.method === "GET" && url.pathname === "/api/payments/methods") {
      return json(res, 200, publicMethods(ROOT));
    }

    if (req.method === "GET" && url.pathname === "/api/grow/popup") {
      return json(res, 200, publicPopup(ROOT));
    }
    if (req.method === "POST" && url.pathname === "/api/grow/newsletter") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = addNewsletter(ROOT, body.email);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/grow/alert") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = addStockAlert(ROOT, body);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/grow/cart") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = saveAbandonedCart(ROOT, body);
      return json(res, out.error ? 400 : 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/member/config") {
      return json(res, 200, publicMemberConfig(ROOT));
    }
    if (req.method === "GET" && url.pathname === "/api/member/me") {
      const m = currentMember(ROOT, req);
      if (!m) return json(res, 200, { ok: false, member: null, members: membersOn(ROOT) });
      return json(res, 200, { ok: true, member: publicOf(m), members: true });
    }
    if (req.method === "PUT" && url.pathname === "/api/member/me") {
      const m = currentMember(ROOT, req);
      if (!m) return json(res, 401, { error: "auth" });
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = patchMe(ROOT, m, body);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "GET" && url.pathname === "/api/member/orders") {
      const m = currentMember(ROOT, req);
      if (!m) return json(res, 401, { error: "auth" });
      return json(res, 200, { ok: true, orders: memberOrders(ROOT, m) });
    }
    if (req.method === "POST" && url.pathname === "/api/member/register") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = await registerMember(ROOT, body, req);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/member/login") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return memberReply(res, await loginMember(ROOT, body, req), 401);
    }
    if (req.method === "POST" && url.pathname === "/api/member/logout") {
      return json(res, 200, { ok: true }, { "Set-Cookie": dropMemberSession(ROOT, req.headers.cookie) });
    }
    if (req.method === "POST" && url.pathname === "/api/member/activate") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return memberReply(res, await activateMember(ROOT, body.token || url.searchParams.get("token"), req));
    }
    if (req.method === "GET" && url.pathname === "/api/member/activate") {
      const out = await activateMember(ROOT, url.searchParams.get("token"), req);
      if (out.cookie) {
        return redirect(res, "/hesap?aktivasyon=ok", { "Set-Cookie": out.cookie });
      }
      return redirect(res, `/hesap/aktivasyon?hata=${encodeURIComponent(out.error || "token")}`);
    }
    if (req.method === "GET" && url.pathname === "/api/einvoice/parasut/callback") {
      const out = await finishParasutOAuth(ROOT, Object.fromEntries(url.searchParams));
      if (out.ok) return redirect(res, "/ps-admin/e-fatura?parasut=ok");
      return redirect(res, `/ps-admin/e-fatura?parasut=err&hata=${encodeURIComponent(out.error || "oauth")}`);
    }
    if (req.method === "POST" && url.pathname === "/api/member/resend") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = await resendActivation(ROOT, body.email, req);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/member/forgot") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = await forgotPassword(ROOT, body.email, req);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/member/reset") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return memberReply(res, await resetPassword(ROOT, body, req));
    }
    if (req.method === "GET" && url.pathname === "/api/member/google/start") {
      const out = googleStartUrl(ROOT, req);
      if (out.error) return redirect(res, `/giris?google=${encodeURIComponent(out.error)}`);
      return redirect(res, out.url, { "Set-Cookie": out.cookie });
    }
    if (req.method === "GET" && url.pathname === "/api/member/google/callback") {
      const out = await googleCallback(ROOT, req, {
        code: url.searchParams.get("code"),
        state: url.searchParams.get("state"),
      });
      const clear = "shop_gstate=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0";
      if (out.cookie) {
        return redirect(res, "/hesap?google=ok", { "Set-Cookie": [out.cookie, clear] });
      }
      return redirect(res, `/giris?google=${encodeURIComponent(out.error || "google")}`, { "Set-Cookie": clear });
    }
    if (req.method === "POST" && url.pathname === "/api/member/google") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return memberReply(res, await googleCredential(ROOT, req, body.credential), 401);
    }
    if (req.method === "GET" && url.pathname === "/api/order/track") {
      return json(res, 200, trackOrder(ROOT, { id: url.searchParams.get("id"), phone: url.searchParams.get("phone") }));
    }
    if (req.method === "GET" && url.pathname === "/api/order/return") {
      return json(res, 200, lookupReturn(ROOT, { id: url.searchParams.get("id"), phone: url.searchParams.get("phone") }));
    }
    if (req.method === "POST" && url.pathname === "/api/order/return") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = requestReturn(ROOT, body);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/order/return/track") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = customerTrackCargo(ROOT, body);
      return json(res, out.error ? 400 : 200, out);
    }

    if (req.method === "POST" && url.pathname === "/api/checkout/otp") {
      if (otpFlood(clientIp(req))) return json(res, 429, { error: "limit" });
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const action = String(body.action || "send");
      if (action === "verify") {
        const out = verifyCheckoutOtp(ROOT, body.phone, body.code);
        return json(res, out.error ? 400 : 200, out);
      }
      const out = await sendCheckoutOtp(ROOT, body.phone);
      return json(res, out.error ? 400 : 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/shipping/info") {
      return json(res, 200, publicShipping(ROOT));
    }
    if (req.method === "POST" && url.pathname === "/api/shipping/quote") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, quoteShipping(ROOT, body));
    }

    if (req.method === "GET" && url.pathname === "/api/cms") {
      return json(res, 200, publicCms(ROOT));
    }

    if (req.method === "GET" && url.pathname === "/api/seo") {
      return json(res, 200, publicSeo(ROOT));
    }
    if (req.method === "GET" && url.pathname === "/api/seo/meta") {
      const origin = originOf(req, loadSeo(ROOT));
      const pathname = String(url.searchParams.get("path") || "/");
      return json(res, 200, resolveMeta(ROOT, pathname, origin));
    }
    if (req.method === "GET" && (url.pathname === "/api/seo/sitemap.xml" || url.pathname === "/sitemap.xml")) {
      const origin = originOf(req, loadSeo(ROOT));
      res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" });
      res.end(sitemapXml(ROOT, origin));
      return;
    }
    if (req.method === "GET" && (url.pathname === "/api/seo/robots.txt" || url.pathname === "/robots.txt")) {
      const origin = originOf(req, loadSeo(ROOT));
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end(robotsTxt(ROOT, origin));
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/seo/share") {
      const origin = originOf(req, loadSeo(ROOT));
      const raw = String(req.headers["x-original-uri"] || url.searchParams.get("path") || "/");
      const pathname = raw.split("?")[0] || "/";
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(shareHtml(ROOT, pathname, origin));
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/seo/google.html") {
      const body = googleVerify(ROOT, req.headers["x-original-uri"] || "");
      if (!body) return json(res, 404, { error: "missing" });
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(body);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/reviews/summary") {
      return json(res, 200, summaryReviews(ROOT));
    }
    if (req.method === "GET" && url.pathname === "/api/reviews") {
      return json(res, 200, publicReviews(ROOT, url.searchParams.get("slug") || ""));
    }
    if (req.method === "POST" && url.pathname === "/api/reviews") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = addReview(ROOT, body);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "GET" && url.pathname === "/api/questions") {
      return json(res, 200, publicQuestions(ROOT, url.searchParams.get("slug") || ""));
    }
    if (req.method === "POST" && url.pathname === "/api/questions") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = addQuestion(ROOT, body, req);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    const reportOne = url.pathname.match(/^\/api\/reviews\/([^/]+)\/report$/);
    if (reportOne && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = reportReview(ROOT, decodeURIComponent(reportOne[1]), body.reason);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "POST" && url.pathname === "/api/internal/posa/admin-login") {
      if (!isLoopbackReq(req)) return json(res, 403, { ok: false });
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = verifyPosaShopAdmin(ROOT, body.username, body.password, PASS);
      if (out.error) return json(res, 401, { ok: false });
      return json(res, 200, {
        ok: true,
        user: { id: out.user.id, username: out.user.username, name: out.user.name },
      });
    }

    if (req.method === "POST" && url.pathname === "/api/internal/posa/sso-redeem") {
      if (!isLoopbackReq(req)) return json(res, 403, { ok: false });
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const key = String(body.ticket || "");
      const t = posaTickets.get(key);
      if (!t || Date.now() - t.at > 60 * 1000) {
        if (t) posaTickets.delete(key);
        return json(res, 401, { ok: false });
      }
      posaTickets.delete(key);
      const u = getUser(ROOT, t.userId, PASS);
      if (!isAdmin(u)) return json(res, 401, { ok: false });
      return json(res, 200, {
        ok: true,
        user: { id: u.id, username: u.username, name: u.name },
      });
    }

    if (req.method === "POST" && url.pathname === "/api/trendyol/webhook") {
      if (!verifyTyWebhook(req, ROOT)) return json(res, 401, { ok: false });
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, ingestWebhook(ROOT, body));
    }

    if (req.method === "POST" && url.pathname === "/api/payments/paytr/notify") {
      const raw = (await readBody(req)).toString("utf8");
      const post = Object.fromEntries(new URLSearchParams(raw));
      const out = handlePaytrNotify(ROOT, post);
      res.writeHead(out.status || 200, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(out.text || "OK");
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/checkout") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      if (rejectCardPayload(body)) return json(res, 400, { error: "card" });
      const cat = loadCatalog(ROOT);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) return json(res, 400, { error: "sepet" });
      let items = [];
      for (const raw of rawItems) {
        const p = cat.products.find((x) => x.slug === raw.slug && x.status === "published");
        if (!p) return json(res, 400, { error: "urun", slug: raw.slug });
        const qty = Math.max(1, Math.round(Number(raw.qty) || 1));
        const avail = availableOf(ROOT, p.slug);
        if (avail.mode === "out") return json(res, 400, { error: "stok", slug: p.slug, name: p.name });
        if (avail.mode !== "preorder" && avail.stock < qty) {
          return json(res, 400, { error: "adet", slug: p.slug, name: p.name, stock: avail.stock });
        }
        const price = p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
        items.push({
          slug: p.slug,
          name: p.name,
          qty,
          price,
          image: p.images[0] || "",
          kind: p.kind,
        });
      }
      const bag = attachGift(ROOT, items);
      items = bag.items;
      const itemsTotal = items.reduce((s, i) => s + i.qty * i.price, 0);
      const dealItems = items.filter((i) => !i.gift).map((i) => ({ slug: i.slug, qty: i.qty, price: i.price, kind: i.kind }));
      const hasCode = String(body.code || "").trim();
      const coupon = hasCode ? checkCoupon(ROOT, { code: body.code, items: dealItems }) : checkAutoDeals(ROOT, { items: dealItems });
      if (hasCode && !coupon.ok) return json(res, 400, { error: "kupon", reason: coupon.error });
      const discount = coupon.ok ? coupon.discount : 0;
      const afterDeal = Math.max(0, itemsTotal - discount);
      const plan = checkoutPlan(ROOT, String(body.payment || ""), afterDeal);
      if (plan.error) return json(res, 400, plan);
      const ship = quoteShipping(ROOT, {
        items,
        total: afterDeal,
        city: body.city,
        freeShip: !!(coupon.ok && coupon.freeShip) || !!body.freeShip,
      });
      const method = plan.method;
      const nm = String(body.name || "").trim();
      const ph = trPhone(body.phone);
      if (!nm || ph.length < 12) return json(res, 400, { error: "iletisim" });
      const invType = String(body.invoiceType || body.invoice?.type || "") === "kurumsal" ? "kurumsal" : "bireysel";
      const company = String(body.company || body.invoice?.name || "").trim().slice(0, 120);
      const taxNo = String(body.taxNo || body.invoice?.taxNo || "").replace(/\D/g, "").slice(0, 11);
      const taxOffice = String(body.taxOffice || body.invoice?.taxOffice || "").trim().slice(0, 80);
      if (invType === "kurumsal") {
        if (!company || taxNo.length < 10 || !taxOffice) return json(res, 400, { error: "fatura" });
      }
      if (method === "cod") {
        const otp = consumeCodOtp(ph);
        if (otp.error) return json(res, 400, { error: "otp" });
      }
      let receipt = "";
      if (method === "transfer") {
        const saved = saveHavaleReceipt(ROOT, body);
        if (saved.error) return json(res, 400, { error: saved.error === "boyut" || saved.error === "type" ? saved.error : "receipt" });
        receipt = saved.url;
      }
      const noteParts = [
        body.note,
        coupon.ok ? `Kupon ${coupon.code} (−${discount} ₺)` : "",
        bag.note || "",
        receipt ? "Havale dekontu yüklendi" : "",
      ].filter(Boolean);
      const mem = currentMember(ROOT, req);
      const grand = plan.total + ship.fee;
      if (method === "wallet") {
        if (!mem) return json(res, 400, { error: "uye" });
        if ((Number(mem.credit) || 0) + 0.009 < grand) return json(res, 400, { error: "bakiye" });
      }
      const order = addOrder(ROOT, {
        memberId: mem?.id || "",
        customer: {
          name: nm.slice(0, 80) || mem?.name || "",
          phone: ph || mem?.phone || "",
          email: String(body.email || mem?.email || "").trim().slice(0, 80),
        },
        address: { line: String(body.address || "").slice(0, 160), city: String(body.city || "").slice(0, 40), zip: "" },
        items,
        payment: plan.payment,
        paid: plan.paid,
        status: "pending",
        coupon: coupon.ok ? coupon.code : "",
        discount,
        total: plan.total + ship.fee,
        cargo: { company: "", tracking: "", fee: ship.fee, desi: ship.desi, weight: ship.weight, status: "ready" },
        note: noteParts.join(" · "),
        receipt,
        invoice: {
          type: invType,
          name: invType === "kurumsal" ? company : nm.slice(0, 120),
          taxNo: invType === "kurumsal" ? taxNo : "",
          taxOffice: invType === "kurumsal" ? taxOffice : "",
          address: [String(body.address || "").trim(), String(body.city || "").trim()].filter(Boolean).join(" · ").slice(0, 160),
        },
      });
      if (method === "wallet") {
        const debit = debitMemberCredit(ROOT, mem.id, grand, order.id);
        if (debit.error) {
          patchOrder(ROOT, order.id, { paid: false, status: "cancel" }, "sistem");
          return json(res, 400, { error: debit.error === "bakiye" ? "bakiye" : "uye" });
        }
      }
      if (coupon.ok) redeemCoupon(ROOT, coupon.code, afterDeal);
      if (bag.code && bag.code !== (coupon.ok ? coupon.code : "")) redeemCoupon(ROOT, bag.code, afterDeal);
      const sold = applyOrderStock(ROOT, order, "sale");
      const tx = recordCheckout(ROOT, order, plan.method);
      onOrderCargo(ROOT, { cargo: {}, status: "pending" }, order, "vitrin");
      onOrder(ROOT, order);
      maybeNewCustomerFromOrder(ROOT, order);
      onStock(ROOT, sold);
      tyStock(sold);
      let iframe = "";
      let iframeToken = "";
      if (method === "card" && plan.provider === "paytr") {
        const paytr = await getPaytrToken(ROOT, {
          order,
          items,
          ip: clientIp(req),
          email: String(body.email || "").trim(),
          installment: !!plan.installment,
        });
        if (!paytr.ok) {
          failPayment(ROOT, { orderId: order.id, error: paytr.reason || "PayTR token", by: "PayTR" });
          return json(res, 400, { error: "paytr", reason: paytr.reason || paytr.error });
        }
        iframe = paytr.iframe;
        iframeToken = paytr.token;
      }
      return json(res, 200, {
        ok: true,
        id: order.id,
        total: plan.total + ship.fee,
        fee: plan.fee,
        shipFee: ship.fee,
        shipFree: ship.free,
        payment: plan.payment,
        method: plan.method,
        bank: plan.bank || null,
        waitProvider: !!plan.waitProvider,
        provider: plan.provider || "",
        receipt,
        txId: tx.id,
        iframe,
        iframeToken,
      });
    }

    if (!isAuthed(req)) return json(res, 401, { ok: false, error: "auth" });
    const me = currentUser(req);
    if (!allowedApi(me, url.pathname, req.method)) return json(res, 403, { error: "perm" });

    if (req.method === "POST" && url.pathname === "/api/posa/sso") {
      if (!isAdmin(me)) return json(res, 403, { error: "perm" });
      const ticket = randomBytes(24).toString("hex");
      posaTickets.set(ticket, { userId: me.id, at: Date.now() });
      return json(res, 200, {
        ok: true,
        url: "https://biointense.posa360.com/login?sso=" + ticket,
      });
    }
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && !SKIP_AUDIT.has(url.pathname)) {
      pendingAudit.set(res, {
        actor: me.name || me.username,
        actorId: me.id,
        action: actionOf(req.method, url.pathname),
        target: url.pathname,
        ip: clientIp(req),
      });
    }

    if (req.method === "GET" && url.pathname === "/api/me/2fa") {
      return json(res, 200, { enabled: !!me.totpEnabled });
    }
    if (req.method === "POST" && url.pathname === "/api/me/2fa/start") {
      const out = startTotp(ROOT, me.id, brandName(), PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/me/2fa/confirm") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = confirmTotp(ROOT, me.id, body.code, PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/me/2fa/disable") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = disableTotp(ROOT, me.id, body, PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/me/password") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = changePassword(ROOT, me.id, body, PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/users/audit") {
      return json(res, 200, listAudit(ROOT, { q: url.searchParams.get("q") || "", limit: url.searchParams.get("limit") }));
    }
    if (req.method === "GET" && url.pathname === "/api/users") {
      return json(res, 200, { users: listUsers(ROOT, PASS), roles: ROLES });
    }
    if (req.method === "PUT" && url.pathname === "/api/users") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = upsertUser(ROOT, body, me, PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    const reset2fa = url.pathname.match(/^\/api\/users\/([^/]+)\/2fa\/reset$/);
    if (reset2fa && req.method === "POST") {
      const out = resetTotp(ROOT, decodeURIComponent(reset2fa[1]), PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    const oneUser = url.pathname.match(/^\/api\/users\/([^/]+)$/);
    if (oneUser && req.method === "DELETE") {
      const out = deleteUser(ROOT, decodeURIComponent(oneUser[1]), me.id, PASS);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "POST" && url.pathname === "/api/config") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      if (!body.theme || !body.brand || !body.campaign) return json(res, 400, { error: "invalid" });
      ensureDirs();
      saveConfig(ROOT, body);
      return json(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/system") {
      const cfg = loadConfig(ROOT);
      return json(res, 200, {
        shop: loadShop(ROOT),
        brandName: cfg.brand?.name || "",
        smtp: publicNotify(loadNotifyCfg(ROOT)).email,
        security: loadSecurity(ROOT),
        backups: listBackups(ROOT),
      });
    }

    if (req.method === "PUT" && url.pathname === "/api/system") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      if (body.shop) {
        const brandPatch = body.brandName != null ? { name: String(body.brandName).slice(0, 80) } : undefined;
        saveShop(ROOT, body.shop, brandPatch);
      } else if (body.brandName != null) {
        saveConfig(ROOT, { brand: { name: String(body.brandName).slice(0, 80) } });
      }
      if (body.smtp) saveNotify(ROOT, { email: body.smtp });
      if (body.security) saveSecurity(ROOT, body.security);
      const cfg = loadConfig(ROOT);
      return json(res, 200, {
        ok: true,
        shop: loadShop(ROOT),
        brandName: cfg.brand?.name || "",
        smtp: publicNotify(loadNotifyCfg(ROOT)).email,
        security: loadSecurity(ROOT),
        backups: listBackups(ROOT),
      });
    }

    if (req.method === "POST" && url.pathname === "/api/system/backup") {
      const out = makeBackup(ROOT);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "POST" && url.pathname === "/api/system/restore") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = restoreBackup(ROOT, body.file);
      if (out.error) return json(res, 400, out);
      ensureDirs();
      return json(res, 200, out);
    }

    const oneBackup = url.pathname.match(/^\/api\/system\/backup\/([^/]+)$/);
    if (oneBackup && req.method === "GET") {
      const dest = backupFile(ROOT, decodeURIComponent(oneBackup[1]));
      if (!dest) return json(res, 404, { error: "missing" });
      const buf = fs.readFileSync(dest);
      res.writeHead(200, {
        "Content-Type": "application/gzip",
        "Content-Disposition": `attachment; filename="${path.basename(dest)}"`,
        "Cache-Control": "no-store",
      });
      res.end(buf);
      return;
    }
    if (oneBackup && req.method === "DELETE") {
      const out = deleteBackup(ROOT, decodeURIComponent(oneBackup[1]));
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/members") {
      return json(res, 200, listMembersAdmin(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/members/google") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveGoogle(ROOT, body));
    }
    const oneMem = url.pathname.match(/^\/api\/members\/([^/]+)\/action$/);
    if (oneMem && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = await actMember(ROOT, decodeURIComponent(oneMem[1]), body.action, req);
      return json(res, out.error ? 400 : 200, out);
    }
    const creditMem = url.pathname.match(/^\/api\/members\/([^/]+)\/credit$/);
    if (creditMem && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = adminCredit(ROOT, decodeURIComponent(creditMem[1]), body, me.name || me.username || "Yönetici");
      return json(res, out.error ? 400 : 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/customers") {
      return json(res, 200, { customers: listCustomers(ROOT) });
    }

    if (req.method === "PUT" && url.pathname === "/api/customers") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const prev = loadCrm(ROOT).customers.find((c) => c.id === (body.oldId || body.id));
      const out = upsertCustomer(ROOT, body, body.oldId || "");
      if (out.error) return json(res, 400, out);
      if (!prev && out.customer) onNewCustomer(ROOT, out.customer);
      return json(res, 200, out);
    }

    const oneCust = url.pathname.match(/^\/api\/customers\/([^/]+)$/);
    if (oneCust && req.method === "GET") {
      const c = getCustomer(ROOT, decodeURIComponent(oneCust[1]));
      if (!c) return json(res, 404, { error: "not found" });
      return json(res, 200, c);
    }
    if (oneCust && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const c = patchCustomer(ROOT, decodeURIComponent(oneCust[1]), body);
      if (!c) return json(res, 404, { error: "not found" });
      return json(res, 200, c);
    }

    if (req.method === "GET" && url.pathname === "/api/campaigns") {
      const list = loadCampaigns(ROOT).campaigns.map((c) => ({ ...c, label: describeCampaign(c) }));
      return json(res, 200, { campaigns: list });
    }

    if (req.method === "PUT" && url.pathname === "/api/campaigns") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = upsertCampaign(ROOT, body, body.oldCode || "");
      if (out.error) return json(res, 400, out);
      return json(res, 200, { campaign: { ...out.campaign, label: describeCampaign(out.campaign) } });
    }

    const oneCamp = url.pathname.match(/^\/api\/campaigns\/([^/]+)$/);
    if (oneCamp && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const c = patchCampaign(ROOT, decodeURIComponent(oneCamp[1]), body);
      if (!c) return json(res, 404, { error: "not found" });
      return json(res, 200, { campaign: { ...c, label: describeCampaign(c) } });
    }
    if (oneCamp && req.method === "DELETE") {
      const ok = deleteCampaign(ROOT, decodeURIComponent(oneCamp[1]));
      if (!ok) return json(res, 404, { error: "not found" });
      return json(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/grow") {
      return json(res, 200, viewGrow(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/grow/popup") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, savePopup(ROOT, body));
    }
    if (req.method === "PUT" && url.pathname === "/api/grow/features") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = saveFeatures(ROOT, body);
      if (body.features?.hepsiburada != null) saveHbSettings(ROOT, { enabled: !!body.features.hepsiburada });
      if (body.features?.einvoice != null) saveEiSettings(ROOT, { enabled: !!body.features.einvoice });
      return json(res, 200, out);
    }
    const remind = url.pathname.match(/^\/api\/grow\/remind\/([^/]+)$/);
    if (remind && req.method === "POST") {
      const out = await remindCart(ROOT, decodeURIComponent(remind[1]));
      return json(res, out.error ? 400 : 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/setup") {
      return json(res, 200, setupAlerts(ROOT));
    }

    if (req.method === "GET" && url.pathname === "/api/dashboard") {
      const ops = loadOps(ROOT);
      const cat = loadCatalog(ROOT);
      const inventory = inventoryFromCatalog(cat);
      return json(res, 200, computeDashboard({ ...ops, inventory: inventory.length ? inventory : ops.inventory }));
    }

    if (req.method === "GET" && url.pathname === "/api/reports") {
      return json(res, 200, computeReports(ROOT, reportQ(url)));
    }
    if (req.method === "GET" && url.pathname === "/api/reports.csv") {
      const csv = reportsCsv(computeReports(ROOT, reportQ(url)));
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=rapor.csv",
        "Cache-Control": "no-store",
      });
      res.end(csv);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/reports.xls") {
      const xls = reportsExcel(computeReports(ROOT, reportQ(url)));
      res.writeHead(200, {
        "Content-Type": "application/vnd.ms-excel; charset=utf-8",
        "Content-Disposition": "attachment; filename=rapor.xls",
        "Cache-Control": "no-store",
      });
      res.end(xls);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/reports/print") {
      const html = reportsPrintHtml(computeReports(ROOT, reportQ(url)), brandName());
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(html);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/reports.pdf") {
      const q = reportQ(url);
      try {
        const out = await reportsPdf(computeReports(ROOT, q), brandName());
        if (out.pdf) {
          res.writeHead(200, {
            "Content-Type": "application/pdf",
            "Content-Disposition": "attachment; filename=rapor.pdf",
            "Cache-Control": "no-store",
          });
          res.end(out.pdf);
          return;
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(out.html);
        return;
      } catch {
        const html = reportsPrintHtml(computeReports(ROOT, q), brandName());
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(html);
        return;
      }
    }
    if (req.method === "POST" && url.pathname === "/api/reports/cash") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = addCash(ROOT, body, me.name || me.username);
      if (out.error) return json(res, 400, out);
      return json(res, 200, { ...out, ...computeReports(ROOT, reportQ(url)) });
    }
    const cashDel = url.pathname.match(/^\/api\/reports\/cash\/([^/]+)$/);
    if (cashDel && req.method === "DELETE") {
      const out = deleteCash(ROOT, decodeURIComponent(cashDel[1]));
      if (out.error) return json(res, 400, out);
      return json(res, 200, { ...out, ...computeReports(ROOT, reportQ(url)) });
    }

    if (req.method === "GET" && url.pathname === "/api/catalog/admin") {
      const cat = loadCatalog(ROOT);
      return json(res, 200, {
        categories: cat.categories,
        products: cat.products,
      });
    }

    if (req.method === "POST" && url.pathname === "/api/catalog/import-url") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      try {
        const out = await importFromMarketplaceUrl(ROOT, body.url || "", { save: body.save !== false });
        if (out.error) return json(res, 400, out);
        if (out.product) syncProductInventory(ROOT, out.product, out.product.slug);
        return json(res, 200, out);
      } catch (e) {
        return json(res, 400, { error: e.message || "Pazaryeri ürünü alınamadı" });
      }
    }

    if (req.method === "PUT" && url.pathname === "/api/catalog/product") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const oldSlug = url.searchParams.get("old") || body.oldSlug || "";
      const out = upsertProduct(ROOT, body, oldSlug);
      if (out.error) return json(res, 400, out);
      syncProductInventory(ROOT, out.product, oldSlug || out.product?.slug);
      if (oldSlug && out.product?.slug && oldSlug !== out.product.slug) {
        addRedirect(ROOT, `/urun/${oldSlug}`, `/urun/${out.product.slug}`, "ürün url");
      }
      tyAfterProductSave(ROOT, out.product);
      fireStockAlerts(ROOT, [out.product?.slug].filter(Boolean)).catch(() => {});
      return json(res, 200, out);
    }

    const prodPatch = url.pathname.match(/^\/api\/catalog\/product\/([^/]+)$/);
    if (prodPatch && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const slug = decodeURIComponent(prodPatch[1]);
      const p = patchProduct(ROOT, slug, body);
      if (!p) return json(res, 404, { error: "not found" });
      syncProductInventory(ROOT, p, slug);
      tyAfterProductSave(ROOT, p);
      fireStockAlerts(ROOT, [p.slug]).catch(() => {});
      return json(res, 200, { product: p });
    }
    if (prodPatch && req.method === "DELETE") {
      const slug = decodeURIComponent(prodPatch[1]);
      const ok = deleteProduct(ROOT, slug);
      if (!ok) return json(res, 404, { error: "not found" });
      removeStockItem(ROOT, slug);
      return json(res, 200, { ok: true });
    }
    if (req.method === "POST" && url.pathname === "/api/catalog/bulk") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = bulkProducts(ROOT, body);
      if (out.error) return json(res, 400, out);
      for (const p of out.products) {
        syncProductInventory(ROOT, p, p.slug);
        tyAfterProductSave(ROOT, p);
        hbAfterLocalChange(ROOT, p.slug);
      }
      fireStockAlerts(ROOT, out.products.map((p) => p.slug)).catch(() => {});
      return json(res, 200, { ok: true, count: out.count, slugs: out.products.map((p) => p.slug) });
    }

    if (req.method === "PUT" && url.pathname === "/api/catalog/category") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const oldId = url.searchParams.get("old") || body.oldId || "";
      const prevCat = oldId ? loadCatalog(ROOT).categories.find((c) => c.id === oldId) : null;
      const out = upsertCategory(ROOT, body, oldId);
      if (out.error) return json(res, 400, out);
      if (prevCat && out.category) {
        const from = `/magaza/${prevCat.seoUrl || prevCat.id}`;
        const to = `/magaza/${out.category.seoUrl || out.category.id}`;
        if (from !== to) addRedirect(ROOT, from, to, "kategori url");
      }
      return json(res, 200, out);
    }

    const catDel = url.pathname.match(/^\/api\/catalog\/category\/([^/]+)$/);
    if (catDel && req.method === "DELETE") {
      const out = deleteCategory(ROOT, decodeURIComponent(catDel[1]));
      if (out.error === "missing") return json(res, 404, out);
      if (out.error) return json(res, 400, out);
      return json(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/labels") {
      return json(res, 200, { ok: true, template: loadLabelTpl(ROOT), sizes: Object.keys(SIZES).filter((k) => k !== "slip") });
    }
    if (req.method === "PUT" && url.pathname === "/api/labels") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveLabelTpl(ROOT, body));
    }
    if (req.method === "GET" && url.pathname === "/api/labels/orders") {
      const out = renderOrderLabels(ROOT, {
        ids: url.searchParams.get("ids"),
        kind: url.searchParams.get("kind"),
        size: url.searchParams.get("size"),
      });
      if (out.error) return json(res, 400, out);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(out.html);
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/labels/products") {
      const out = renderProductLabels(ROOT, {
        slugs: url.searchParams.get("slugs"),
        qty: url.searchParams.get("qty"),
        size: url.searchParams.get("size"),
      });
      if (out.error) return json(res, 400, out);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(out.html);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/orders.csv") {
      const csv = ordersCsv(loadOps(ROOT).orders || []);
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=siparisler.csv",
        "Cache-Control": "no-store",
      });
      res.end("\ufeff" + csv);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/orders.xls") {
      const xls = ordersExcel(loadOps(ROOT).orders || []);
      res.writeHead(200, {
        "Content-Type": "application/vnd.ms-excel; charset=utf-8",
        "Content-Disposition": "attachment; filename=siparisler.xls",
        "Cache-Control": "no-store",
      });
      res.end(xls);
      return;
    }

    const one = url.pathname.match(/^\/api\/orders\/([^/]+)$/);
    if (one && req.method === "GET") {
      const o = getOrder(ROOT, decodeURIComponent(one[1]));
      if (!o) return json(res, 404, { error: "not found" });
      return json(res, 200, { ...o, returns: returnsOfOrder(ROOT, o.id) });
    }
    if (req.method === "GET" && url.pathname === "/api/returns") {
      return json(res, 200, viewReturns(ROOT));
    }
    const retAct = url.pathname.match(/^\/api\/returns\/([^/]+)\/action$/);
    if (retAct && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = actReturn(ROOT, { ...body, id: decodeURIComponent(retAct[1]), by: me.name || me.username });
      if (out.error === "missing") return json(res, 404, out);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (one && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const id = decodeURIComponent(one[1]);
      const prev = getOrder(ROOT, id);
      const o = patchOrder(ROOT, id, body);
      if (!o) return json(res, 404, { error: "not found" });
      if (o.error) return json(res, 400, o);
      const stock = applyOrderStatusStock(ROOT, prev, o);
      onOrderPatched(ROOT, prev, o);
      onOrderCargo(ROOT, prev, o);
      if (o.status === "return" && prev?.status !== "return") {
        onReturn(ROOT, { orderId: o.id, amount: o.total, customer: o.customer, note: "İade durumu" });
      }
      onStock(ROOT, (o.items || []).map((i) => i.slug));
      if (prev?.status !== "cancel" && o.status === "cancel") {
        const marketNotify = await notifyOrderCancel(ROOT, o);
        const saved = saveCancelMeta(ROOT, o.id, stock, marketNotify);
        return json(res, 200, saved || { ...o, stockRestore: stock, marketNotify });
      }
      tyStock((o.items || []).map((i) => i.slug));
      return json(res, 200, { ...o, stockRestore: stock });
    }

    if (req.method === "GET" && url.pathname === "/api/cms/admin") {
      return json(res, 200, adminCms(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/cms") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveCms(ROOT, body));
    }

    if (req.method === "GET" && url.pathname === "/api/seo/admin") {
      return json(res, 200, loadSeo(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/seo") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveSeo(ROOT, body));
    }

    if (req.method === "GET" && url.pathname === "/api/notify/unread") {
      return json(res, 200, { count: unreadCount(ROOT, me) });
    }
    if (req.method === "GET" && url.pathname === "/api/notify") {
      const kind = url.searchParams.get("kind") || "";
      const unread = url.searchParams.get("unread") === "1";
      const box = listInbox(ROOT, me, { kind, unread });
      return json(res, 200, { ...adminNotify(ROOT, me), ...box });
    }
    if (req.method === "PUT" && url.pathname === "/api/notify") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, { ok: true, settings: saveNotify(ROOT, body) });
    }
    if (req.method === "POST" && url.pathname === "/api/notify/read") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, markRead(ROOT, body));
    }
    if (req.method === "POST" && url.pathname === "/api/notify/test") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = await sendTest(ROOT, String(body.channel || "email"));
      if (!out.ok && !out.skip) return json(res, 400, out);
      return json(res, 200, out);
    }
    const oneNote = url.pathname.match(/^\/api\/notify\/([^/]+)$/);
    if (oneNote && req.method === "DELETE") {
      const out = deleteNotice(ROOT, decodeURIComponent(oneNote[1]));
      if (out.error) return json(res, 404, out);
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/reviews/admin") {
      return json(res, 200, adminReviews(ROOT));
    }
    if (req.method === "GET" && url.pathname === "/api/questions/admin") {
      return json(res, 200, adminQuestions(ROOT));
    }
    const replyQ = url.pathname.match(/^\/api\/questions\/([^/]+)\/reply$/);
    if (replyQ && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = patchQuestion(ROOT, decodeURIComponent(replyQ[1]), { reply: body.text ?? body.reply }, me.name || me.username || "Yönetici");
      if (out.error === "missing") return json(res, 404, out);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    const oneQ = url.pathname.match(/^\/api\/questions\/([^/]+)$/);
    if (oneQ && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = patchQuestion(ROOT, decodeURIComponent(oneQ[1]), body, me.name || me.username || "Yönetici");
      if (out.error === "missing") return json(res, 404, out);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (oneQ && req.method === "DELETE") {
      const out = deleteQuestion(ROOT, decodeURIComponent(oneQ[1]));
      if (out.error) return json(res, 404, out);
      return json(res, 200, out);
    }
    const replyOne = url.pathname.match(/^\/api\/reviews\/([^/]+)\/reply$/);
    if (replyOne && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = patchReview(ROOT, decodeURIComponent(replyOne[1]), { reply: body.text ?? body.reply }, me.name || me.username || "Yönetici");
      if (out.error === "missing") return json(res, 404, out);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    const oneRev = url.pathname.match(/^\/api\/reviews\/([^/]+)$/);
    if (oneRev && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = patchReview(ROOT, decodeURIComponent(oneRev[1]), body, me.name || me.username || "Yönetici");
      if (out.error === "missing") return json(res, 404, out);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (oneRev && req.method === "DELETE") {
      const out = deleteReview(ROOT, decodeURIComponent(oneRev[1]));
      if (out.error) return json(res, 404, out);
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/shipping") {
      return json(res, 200, viewShipping(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/shipping/carriers") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveCarriers(ROOT, body));
    }
    if (req.method === "PUT" && url.pathname === "/api/shipping/rates") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveRates(ROOT, body));
    }
    if (req.method === "PUT" && url.pathname === "/api/shipping/zones") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveZones(ROOT, body));
    }
    if (req.method === "PUT" && url.pathname === "/api/shipping/packs") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, savePacks(ROOT, body));
    }
    if (req.method === "POST" && url.pathname === "/api/shipping/test") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = testCarrier(ROOT, String(body.carrier || ""));
      if (out.error && !out.ok) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/shipping/label") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = createLabel(ROOT, { ...body, by: me.name || me.username });
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    const lab = url.pathname.match(/^\/api\/shipping\/label\/([^/]+)$/);
    if (lab && req.method === "GET") {
      const html = renderLabel(ROOT, decodeURIComponent(lab[1]));
      if (!html) return json(res, 404, { error: "missing" });
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(html);
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/shipping/track") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = setTracking(ROOT, { ...body, by: me.name || me.username });
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/shipping/off") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = createOffShip(ROOT, body, me.name || me.username);
      if (out.error) return json(res, 400, out);
      return json(res, 200, { ...out, ...viewShipping(ROOT) });
    }
    if (req.method === "POST" && url.pathname === "/api/shipping/status") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const prevOrder = body.id ? (viewShipping(ROOT).shipments.find((s) => s.id === body.id) || {}).orderId : "";
      const prev = prevOrder ? getOrder(ROOT, prevOrder) : null;
      const out = setShipStatus(ROOT, { ...body, by: me.name || me.username });
      if (out.error) return json(res, 400, out);
      if (prev && out.shipment?.orderId) {
        const next = getOrder(ROOT, out.shipment.orderId);
        applyOrderStatusStock(ROOT, prev, next);
        tyStock((next?.items || prev?.items || []).map((i) => i.slug));
      }
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/payments") {
      return json(res, 200, viewPayments(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/payments/providers") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      if (rejectCardPayload(body)) return json(res, 400, { error: "card" });
      return json(res, 200, saveProviders(ROOT, body));
    }
    if (req.method === "PUT" && url.pathname === "/api/payments/methods") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = saveMethods(ROOT, body);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/payments/test") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = await testProvider(ROOT, String(body.provider || ""));
      if (out.error && !out.ok) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/payments/confirm") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = confirmPayment(ROOT, { ...body, by: me.name || me.username });
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/payments/fail") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = failPayment(ROOT, { ...body, by: me.name || me.username });
      if (out.error) return json(res, 400, out);
      onPayFail(ROOT, {
        orderId: out.tx?.orderId,
        error: out.tx?.error,
        amount: out.tx?.amount,
        method: out.tx?.method,
      });
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/payments/refund") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = refundPayment(ROOT, { ...body, by: me.name || me.username });
      if (out.error) return json(res, 400, out);
      onReturn(ROOT, {
        orderId: out.tx?.orderId || body.orderId,
        amount: out.tx?.amount,
        note: out.tx?.note,
      });
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/stock") {
      return json(res, 200, viewStock(ROOT));
    }

    if (req.method === "POST" && url.pathname === "/api/stock/move") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = moveStock(ROOT, body);
      if (out.error) return json(res, 400, out);
      onStock(ROOT, [body.slug]);
      tyStock([body.slug]);
      fireStockAlerts(ROOT, [body.slug]).catch(() => {});
      return json(res, 200, out);
    }

    const stockItem = url.pathname.match(/^\/api\/stock\/item\/([^/]+)$/);
    if (stockItem && req.method === "PATCH") {
      const slug = decodeURIComponent(stockItem[1]);
      const item = patchStockItem(ROOT, slug, JSON.parse((await readBody(req)).toString("utf8") || "{}"));
      if (!item) return json(res, 404, { error: "not found" });
      onStock(ROOT, [slug]);
      tyStock([slug]);
      fireStockAlerts(ROOT, [slug]).catch(() => {});
      return json(res, 200, { item });
    }

    if (req.method === "PUT" && url.pathname === "/api/stock/warehouse") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = upsertWarehouse(ROOT, body, body.oldId || "");
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    const oneWh = url.pathname.match(/^\/api\/stock\/warehouse\/([^/]+)$/);
    if (oneWh && req.method === "DELETE") {
      const out = deleteWarehouse(ROOT, decodeURIComponent(oneWh[1]));
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "PUT" && url.pathname === "/api/stock/supplier") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = upsertSupplier(ROOT, body, body.oldId || "");
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    const oneSup = url.pathname.match(/^\/api\/stock\/supplier\/([^/]+)$/);
    if (oneSup && req.method === "DELETE") {
      const out = deleteSupplier(ROOT, decodeURIComponent(oneSup[1]));
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    if (req.method === "POST" && url.pathname === "/api/stock/count") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = startCount(ROOT, body.warehouseId);
      if (out.error) return json(res, 400, out);
      return json(res, 200, out);
    }

    const oneCount = url.pathname.match(/^\/api\/stock\/count\/([^/]+)$/);
    if (oneCount && req.method === "PATCH") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = finishCount(ROOT, decodeURIComponent(oneCount[1]), body.lines);
      if (out.error) return json(res, 400, out);
      onStock(ROOT, (out.count?.lines || []).map((l) => l.slug));
      tyStock((out.count?.lines || []).map((l) => l.slug));
      return json(res, 200, out);
    }

    if (req.method === "GET" && url.pathname === "/api/trendyol") {
      return json(res, 200, publicTy(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/trendyol") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveTySettings(ROOT, body));
    }
    if (req.method === "POST" && url.pathname === "/api/trendyol/test") {
      try {
        return json(res, 200, await testTy(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty" });
      }
    }
    if (req.method === "GET" && url.pathname === "/api/trendyol/brands") {
      try {
        return json(res, 200, await searchBrands(ROOT, url.searchParams.get("q") || ""));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty", brands: [] });
      }
    }
    if (req.method === "GET" && url.pathname === "/api/trendyol/categories") {
      try {
        return json(res, 200, await listCategories(ROOT, url.searchParams.get("q") || ""));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty", categories: [] });
      }
    }
    if (req.method === "GET" && url.pathname === "/api/trendyol/orders") {
      return json(res, 200, listTyOrders(ROOT));
    }
    if (req.method === "POST" && url.pathname === "/api/trendyol/sync") {
      try {
        return json(res, 200, await pullOrders(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty" });
      }
    }
    if (req.method === "POST" && url.pathname === "/api/trendyol/push") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      try {
        return json(res, 200, await pushProduct(ROOT, body.slug));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty" });
      }
    }
    if (req.method === "POST" && url.pathname === "/api/trendyol/push-all") {
      try {
        return json(res, 200, await pushAllProducts(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty" });
      }
    }
    if (req.method === "POST" && url.pathname === "/api/trendyol/webhook-register") {
      try {
        return json(res, 200, await registerWebhook(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ty" });
      }
    }

    if (req.method === "GET" && url.pathname === "/api/hepsiburada") {
      return json(res, 200, publicHb(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/hepsiburada") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const out = saveHbSettings(ROOT, body);
      if (body.enabled != null) saveFeatures(ROOT, { features: { hepsiburada: !!body.enabled } });
      return json(res, 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/hepsiburada/test") {
      try {
        return json(res, 200, await testHb(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "hb" });
      }
    }
    if (req.method === "GET" && url.pathname === "/api/hepsiburada/orders") {
      return json(res, 200, listHbOrders(ROOT));
    }
    if (req.method === "POST" && url.pathname === "/api/hepsiburada/sync") {
      try {
        return json(res, 200, await pullHbOrders(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "hb" });
      }
    }
    if (req.method === "POST" && url.pathname === "/api/hepsiburada/push") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      try {
        return json(res, 200, await pushHbInventory(ROOT, body.slug));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "hb" });
      }
    }
    if (req.method === "POST" && url.pathname === "/api/hepsiburada/push-all") {
      try {
        return json(res, 200, await pushAllHb(ROOT));
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "hb" });
      }
    }
    if (req.method === "GET" && url.pathname === "/api/marketplaces") {
      return json(res, 200, publicMarkets(ROOT));
    }
    if (req.method === "POST" && url.pathname === "/api/marketplaces/push") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      try {
        const out = await pushMarkets(ROOT, body);
        return json(res, out.ok || out.results ? 200 : 400, out);
      } catch (e) {
        return json(res, 400, { ok: false, error: e.message || "ilan" });
      }
    }

    if (req.method === "GET" && url.pathname === "/api/einvoice") {
      return json(res, 200, publicEi(ROOT));
    }
    if (req.method === "PUT" && url.pathname === "/api/einvoice") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      return json(res, 200, saveEiSettings(ROOT, body));
    }
    if (req.method === "POST" && url.pathname === "/api/einvoice/parasut/start") {
      const out = await startParasutOAuth(ROOT);
      return json(res, out.error ? 400 : 200, out);
    }
    if (req.method === "POST" && url.pathname === "/api/einvoice/parasut/disconnect") {
      disconnectParasut(ROOT);
      return json(res, 200, publicEi(ROOT));
    }
    if (req.method === "POST" && url.pathname === "/api/einvoice/parasut/test") {
      const out = await testParasut(ROOT);
      return json(res, out.error ? 400 : 200, { ...publicEi(ROOT), ...out });
    }
    const refreshInv = url.pathname.match(/^\/api\/einvoice\/([^/]+)\/refresh$/);
    if (refreshInv && req.method === "POST") {
      const o = getOrder(ROOT, decodeURIComponent(refreshInv[1]));
      if (!o) return json(res, 400, { error: "yok" });
      const out = await refreshParasutDoc(ROOT, o);
      return json(res, out.error ? 400 : 200, out);
    }
    const oneInv = url.pathname.match(/^\/api\/einvoice\/([^/]+)$/);
    if (oneInv && req.method === "POST") {
      const out = await issueInvoice(ROOT, decodeURIComponent(oneInv[1]));
      return json(res, out.error ? 400 : 200, out);
    }

    if (req.method === "POST" && url.pathname === "/api/upload") {
      const body = JSON.parse((await readBody(req)).toString("utf8") || "{}");
      const raw = String(body.data || "");
      const buf = Buffer.from(raw, "base64");
      const orig = String(body.name || "file.jpg").toLowerCase();
      const kind = String(body.kind || "kampanya");
      const isVid = orig.endsWith(".mp4") || orig.endsWith(".webm");
      const max = isVid ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
      if (buf.length < 32 || buf.length > max) return json(res, 400, { error: "boyut" });
      const ext = orig.endsWith(".png")
        ? "png"
        : orig.endsWith(".webp")
          ? "webp"
          : orig.endsWith(".mp4")
            ? "mp4"
            : orig.endsWith(".webm")
              ? "webm"
              : "jpg";
      const prefix = kind === "product" ? "urun" : kind === "category" ? "kategori" : kind === "content" ? "icerik" : kind === "review" ? "yorum" : kind === "seo" ? "og" : kind === "brand" ? "logo" : "kampanya";
      const name = `${prefix}-${Date.now()}.${ext}`;
      ensureDirs();
      fs.writeFileSync(path.join(ROOT, "uploads", name), buf);
      return json(res, 200, { url: `/uploads/${name}` });
    }

    json(res, 404, { error: "not found" });
  } catch (e) {
    json(res, 500, { error: "server" });
  }
});

ensureDirs();
startTyPoll(ROOT);
startHbPoll(ROOT);
server.listen(PORT, "127.0.0.1", () => {
  const hash = createHash("sha256").update(PASS).digest("hex").slice(0, 8);
  console.log(`shop-admin :${PORT} root=${ROOT} pass_fp=${hash}`);
});
