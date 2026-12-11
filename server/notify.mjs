import { randomBytes } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import tls from "node:tls";
import { fileURLToPath } from "node:url";
import { customerId, loadCrm } from "./customers.mjs";
import { loadOps } from "./ops.mjs";
import { stockLevel } from "./stock.mjs";
import { canPage } from "./users.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const KINDS = ["order", "customer", "stock", "payfail", "refund"];
const MASK = "••••";
const STOCK_DEDUP_MS = 12 * 60 * 60 * 1000;

function str(v, n = 240) {
  return String(v ?? "").trim().slice(0, n);
}

function nid() {
  return `n-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function money(n) {
  return `${Math.round(Number(n) || 0).toLocaleString("tr-TR")} ₺`;
}

function seedSettings() {
  return JSON.parse(fs.readFileSync(path.join(DIR, "seed-notify.json"), "utf8"));
}

function seedInbox() {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, "seed-notifications.json"), "utf8"));
  } catch {
    return { items: [] };
  }
}

export function notifyPath(root) {
  return path.join(root, "data", "notify.json");
}

export function inboxPath(root) {
  return path.join(root, "data", "notifications.json");
}

function brandOf(root) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
    const brand = c.brand || {};
    return {
      name: str(brand.name || c.shop?.name, 80) || "Mağaza",
      email: str(brand.email, 80).toLowerCase(),
      phone: String(brand.whatsapp || brand.phone || "").replace(/\D/g, "").slice(0, 15),
    };
  } catch {
    return { name: "Mağaza", email: "", phone: "" };
  }
}

function eventOf(raw = {}, d = {}) {
  return {
    inbox: raw.inbox !== false,
    email: !!raw.email,
    sms: !!raw.sms,
    customerEmail: !!(raw.customerEmail ?? d.customerEmail),
    customerSms: !!(raw.customerSms ?? d.customerSms),
    adminOnly: raw.adminOnly != null ? !!raw.adminOnly : !!d.adminOnly,
  };
}

function normalizeSettings(raw = {}, root) {
  const d = seedSettings();
  const brand = root ? brandOf(root) : { name: "", email: "", phone: "" };
  const ev = raw.events || {};
  const email = { ...d.email, ...(raw.email || {}) };
  const sms = { ...d.sms, ...(raw.sms || {}) };
  return {
    adminEmail: str(raw.adminEmail ?? brand.email, 80).toLowerCase(),
    adminPhone: String(raw.adminPhone ?? brand.phone ?? "").replace(/\D/g, "").slice(0, 15),
    events: {
      order: eventOf(ev.order, d.events.order),
      customer: eventOf(ev.customer, d.events.customer),
      stock: eventOf(ev.stock, d.events.stock),
      payfail: eventOf(ev.payfail, d.events.payfail),
      refund: eventOf(ev.refund, d.events.refund),
    },
    email: {
      enabled: !!email.enabled,
      host: str(email.host, 120),
      port: Math.max(1, Math.round(Number(email.port) || 587)),
      secure: !!email.secure,
      user: str(email.user, 120),
      pass: String(email.pass ?? ""),
      from: str(email.from, 80).toLowerCase(),
      fromName: str(email.fromName, 80),
    },
    sms: {
      enabled: !!sms.enabled,
      provider: ["netgsm", "iletimerkezi", "webhook"].includes(sms.provider) ? sms.provider : "netgsm",
      user: str(sms.user, 80),
      pass: String(sms.pass ?? ""),
      header: str(sms.header, 20),
      webhook: str(sms.webhook, 240),
    },
  };
}

function normalizeItem(raw = {}) {
  const kind = KINDS.includes(raw.kind) ? raw.kind : "order";
  const ch = raw.channels || {};
  return {
    id: str(raw.id, 40) || nid(),
    at: str(raw.at, 40) || new Date().toISOString(),
    kind,
    title: str(raw.title, 120) || "Bildirim",
    body: str(raw.body, 400),
    href: str(raw.href, 160) || "/ps-admin",
    unread: raw.unread !== false,
    adminOnly: !!raw.adminOnly,
    channels: {
      inbox: ch.inbox || "sent",
      email: ch.email || "skip",
      sms: ch.sms || "skip",
    },
    emailError: str(raw.emailError, 160),
    smsError: str(raw.smsError, 160),
    meta: raw.meta && typeof raw.meta === "object" ? raw.meta : {},
  };
}

function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + "\n");
}

export function ensureNotify(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(notifyPath(root))) {
    const brand = brandOf(root);
    const seed = seedSettings();
    seed.adminEmail = brand.email;
    seed.adminPhone = brand.phone;
    seed.email.from = brand.email;
    seed.email.fromName = brand.name;
    writeJson(notifyPath(root), seed);
  }
  if (!fs.existsSync(inboxPath(root))) {
    writeJson(inboxPath(root), process.env.SEED_MODE === "empty" ? { items: [] } : seedInbox());
  }
}

export function loadSettings(root) {
  ensureNotify(root);
  try {
    return normalizeSettings(JSON.parse(fs.readFileSync(notifyPath(root), "utf8")), root);
  } catch {
    return normalizeSettings({}, root);
  }
}

export function saveSettings(root, body) {
  const prev = loadSettings(root);
  const next = normalizeSettings({ ...prev, ...body, email: { ...prev.email, ...(body.email || {}) }, sms: { ...prev.sms, ...(body.sms || {}) }, events: { ...prev.events, ...(body.events || {}) } }, root);
  if (!body.email?.pass || body.email.pass === MASK) next.email.pass = prev.email.pass;
  if (!body.sms?.pass || body.sms.pass === MASK) next.sms.pass = prev.sms.pass;
  writeJson(notifyPath(root), next);
  return publicSettings(next);
}

export function publicSettings(cfg) {
  return {
    ...cfg,
    email: { ...cfg.email, pass: cfg.email.pass ? MASK : "" },
    sms: { ...cfg.sms, pass: cfg.sms.pass ? MASK : "" },
  };
}

function loadInboxRaw(root) {
  ensureNotify(root);
  try {
    const raw = JSON.parse(fs.readFileSync(inboxPath(root), "utf8"));
    return { items: (raw.items || []).map(normalizeItem) };
  } catch {
    return { items: [] };
  }
}

function writeInbox(root, items) {
  writeJson(inboxPath(root), { items: items.slice(0, 400) });
}

function visibleTo(user, item) {
  if (!item.adminOnly) return true;
  if (!user) return false;
  if (user.role === "admin") return true;
  const page = { order: "orders", customer: "customers", stock: "stock", payfail: "payments", refund: "orders" }[item.kind];
  return page ? canPage(user, page) : false;
}

export function listInbox(root, user, { kind = "", unread = false, limit = 80 } = {}) {
  let items = loadInboxRaw(root).items.filter((n) => visibleTo(user, n));
  if (KINDS.includes(kind)) items = items.filter((n) => n.kind === kind);
  if (unread) items = items.filter((n) => n.unread);
  items.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const totals = {
    all: 0,
    unread: 0,
    order: 0,
    customer: 0,
    stock: 0,
    payfail: 0,
    refund: 0,
  };
  for (const n of loadInboxRaw(root).items.filter((x) => visibleTo(user, x))) {
    totals.all += 1;
    if (n.unread) totals.unread += 1;
    if (totals[n.kind] != null) totals[n.kind] += 1;
  }
  return { items: items.slice(0, Math.max(1, Math.min(200, Number(limit) || 80))), totals };
}

export function unreadCount(root, user) {
  return loadInboxRaw(root).items.filter((n) => n.unread && visibleTo(user, n)).length;
}

export function markRead(root, { id, ids, all }) {
  const box = loadInboxRaw(root);
  const set = new Set(Array.isArray(ids) ? ids : id ? [id] : []);
  for (const n of box.items) {
    if (all || set.has(n.id)) n.unread = false;
  }
  writeInbox(root, box.items);
  return { ok: true };
}

export function deleteNotice(root, id) {
  const box = loadInboxRaw(root);
  const next = box.items.filter((n) => n.id !== id);
  if (next.length === box.items.length) return { error: "missing" };
  writeInbox(root, next);
  return { ok: true };
}

function patchItem(root, id, patch) {
  const box = loadInboxRaw(root);
  const n = box.items.find((x) => x.id === id);
  if (!n) return;
  Object.assign(n, patch);
  if (patch.channels) n.channels = { ...n.channels, ...patch.channels };
  writeInbox(root, box.items);
}

function eventCfg(cfg, kind) {
  return cfg.events[kind] || cfg.events.order;
}

function pushInbox(root, payload, ev) {
  const item = normalizeItem({
    ...payload,
    unread: true,
    adminOnly: !!ev.adminOnly,
    channels: { inbox: ev.inbox ? "sent" : "skip", email: "skip", sms: "skip" },
  });
  const box = loadInboxRaw(root);
  box.items.unshift(item);
  writeInbox(root, box.items);
  return item;
}

function deliverLater(root, item, extra = {}) {
  setTimeout(() => {
    deliver(root, item, extra).catch(() => {});
  }, 0);
}

export function emit(root, payload, extra = {}) {
  const cfg = loadSettings(root);
  const kind = KINDS.includes(payload.kind) ? payload.kind : "order";
  const ev = eventCfg(cfg, kind);
  if (!ev.inbox && !ev.email && !ev.sms && !ev.customerEmail && !ev.customerSms) return null;
  const item = pushInbox(root, { ...payload, kind }, ev);
  deliverLater(root, item, extra);
  return item;
}

async function deliver(root, item, extra = {}) {
  const cfg = loadSettings(root);
  const ev = eventCfg(cfg, item.kind);
  const adminEmail = extra.adminEmail || cfg.adminEmail;
  const adminPhone = extra.adminPhone || cfg.adminPhone;
  const subject = item.title;
  const text = [item.body, item.href ? `Panel: ${item.href}` : ""].filter(Boolean).join("\n");
  let emailStatus = "skip";
  let smsStatus = "skip";
  let emailError = "";
  let smsError = "";

  if (ev.email && adminEmail) {
    const r = await sendEmail(cfg, { to: adminEmail, subject, text });
    emailStatus = r.ok ? "sent" : r.skip ? "skip" : "fail";
    emailError = r.error || "";
  }
  if (ev.customerEmail && extra.customerEmail) {
    const r = await sendEmail(cfg, { to: extra.customerEmail, subject, text });
    if (emailStatus !== "sent") {
      emailStatus = r.ok ? "sent" : r.skip ? emailStatus : "fail";
      if (r.error) emailError = r.error;
    }
  }
  if (ev.sms && adminPhone) {
    const r = await sendSms(cfg, { to: adminPhone, text: `${item.title}. ${item.body}`.slice(0, 240) });
    smsStatus = r.ok ? "sent" : r.skip ? "skip" : "fail";
    smsError = r.error || "";
  }
  if (ev.customerSms && extra.customerPhone) {
    const r = await sendSms(cfg, { to: extra.customerPhone, text: `${item.title}. ${item.body}`.slice(0, 240) });
    if (smsStatus !== "sent") {
      smsStatus = r.ok ? "sent" : r.skip ? smsStatus : "fail";
      if (r.error) smsError = r.error;
    }
  }
  patchItem(root, item.id, {
    channels: { inbox: ev.inbox ? "sent" : "skip", email: emailStatus, sms: smsStatus },
    emailError,
    smsError,
  });
  return { emailStatus, smsStatus, emailError, smsError };
}

function encodeSubject(s) {
  return `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`;
}

function smtpSession(host, port, secure) {
  return new Promise((resolve, reject) => {
    const sock = secure
      ? tls.connect({ host, port, servername: host, timeout: 12000 })
      : net.connect({ host, port, timeout: 12000 });
    sock.setTimeout(12000);
    sock.once("error", reject);
    sock.once("timeout", () => {
      sock.destroy();
      reject(new Error("smtp timeout"));
    });
    sock.once("connect", () => resolve(sock));
  });
}

function smtpIo(sock) {
  let buf = "";
  const waiters = [];
  sock.on("data", (d) => {
    buf += d.toString("utf8");
    while (true) {
      const i = buf.indexOf("\r\n");
      if (i < 0) break;
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (/^\d{3} /.test(line) && waiters.length) waiters.shift()(line);
    }
  });
  return {
    expect(codes) {
      const want = Array.isArray(codes) ? codes : [codes];
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("smtp wait")), 10000);
        waiters.push((line) => {
          clearTimeout(t);
          const code = Number(line.slice(0, 3));
          if (!want.includes(code)) reject(new Error(line.trim()));
          else resolve(line);
        });
      });
    },
    async send(cmd, codes) {
      sock.write(cmd);
      if (codes) return this.expect(codes);
    },
  };
}

async function upgradeTls(sock, host) {
  return new Promise((resolve, reject) => {
    const tlsSock = tls.connect({ socket: sock, servername: host, timeout: 12000 }, () => resolve(tlsSock));
    tlsSock.once("error", reject);
  });
}

function mimePayload(text, html) {
  const plain = String(text || "").replace(/^\./gm, "..");
  if (!html) {
    return [
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      plain,
    ].join("\r\n");
  }
  const b = `b${randomBytes(8).toString("hex")}`;
  const rich = String(html).replace(/^\./gm, "..");
  return [
    `Content-Type: multipart/alternative; boundary="${b}"`,
    "",
    `--${b}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    plain,
    `--${b}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    rich,
    `--${b}--`,
    "",
  ].join("\r\n");
}

export async function sendEmail(cfg, { to, subject, text, html }) {
  const em = cfg.email || {};
  if (!em.enabled || !em.host || !to) return { skip: true, error: "smtp kapalı" };
  const from = em.from || em.user || cfg.adminEmail;
  if (!from) return { skip: true, error: "gönderen yok" };
  const port = em.port || 587;
  const startTls = !em.secure && port !== 465;
  let sock;
  try {
    sock = await smtpSession(em.host, port, em.secure || port === 465);
    let io = smtpIo(sock);
    await io.expect(220);
    await io.send(`EHLO shop\r\n`, 250);
    if (startTls) {
      await io.send("STARTTLS\r\n", 220);
      sock = await upgradeTls(sock, em.host);
      io = smtpIo(sock);
      await io.send(`EHLO shop\r\n`, 250);
    }
    if (em.user) {
      await io.send("AUTH LOGIN\r\n", 334);
      await io.send(`${Buffer.from(em.user).toString("base64")}\r\n`, 334);
      await io.send(`${Buffer.from(em.pass || "").toString("base64")}\r\n`, 235);
    }
    await io.send(`MAIL FROM:<${from}>\r\n`, 250);
    await io.send(`RCPT TO:<${to}>\r\n`, [250, 251]);
    await io.send("DATA\r\n", 354);
    const fromName = em.fromName || "Mağaza";
    const body = [
      `From: "${fromName.replace(/"/g, "")}" <${from}>`,
      `To: ${to}`,
      `Subject: ${encodeSubject(subject || "Bildirim")}`,
      "MIME-Version: 1.0",
      mimePayload(text, html),
      ".",
      "",
    ].join("\r\n");
    await io.send(body, 250);
    await io.send("QUIT\r\n", 221);
    sock.end();
    return { ok: true };
  } catch (e) {
    try {
      sock?.destroy();
    } catch {
      /* */
    }
    return { ok: false, error: str(e.message, 160) || "smtp" };
  }
}

export async function sendSms(cfg, { to, text }) {
  const sm = cfg.sms || {};
  const phone = String(to || "").replace(/\D/g, "");
  if (!sm.enabled || !phone) return { skip: true, error: "sms kapalı" };
  const msg = str(text, 240);
  try {
    if (sm.provider === "webhook") {
      if (!sm.webhook) return { skip: true, error: "webhook yok" };
      const r = await fetch(sm.webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: phone, text: msg }),
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) return { ok: false, error: `webhook ${r.status}` };
      return { ok: true };
    }
    if (sm.provider === "iletimerkezi") {
      if (!sm.user || !sm.pass) return { skip: true, error: "iletimerkezi hesap yok" };
      const r = await fetch("https://api.iletimerkezi.com/v1/send-sms/json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: {
            authentication: { username: sm.user, password: sm.pass },
            order: {
              sender: sm.header || "HEADER",
              message: { text: msg, receipents: { number: [phone] } },
            },
          },
        }),
        signal: AbortSignal.timeout(10000),
      });
      const t = await r.text();
      if (!r.ok) return { ok: false, error: t.slice(0, 120) || `http ${r.status}` };
      return { ok: true };
    }
    if (!sm.user || !sm.pass) return { skip: true, error: "netgsm hesap yok" };
    const q = new URLSearchParams({
      usercode: sm.user,
      password: sm.pass,
      gsmno: phone,
      message: msg,
      msgheader: sm.header || sm.user,
    });
    const r = await fetch(`https://api.netgsm.com.tr/sms/send/get/?${q}`, { signal: AbortSignal.timeout(10000) });
    const t = (await r.text()).trim();
    if (/^(00|01|02)/.test(t) || t.startsWith("00 ")) return { ok: true };
    return { ok: false, error: t.slice(0, 120) || "netgsm" };
  } catch (e) {
    return { ok: false, error: str(e.message, 160) || "sms" };
  }
}

export async function sendTest(root, channel) {
  const cfg = loadSettings(root);
  if (channel === "sms") {
    const r = await sendSms(cfg, { to: cfg.adminPhone, text: "Test SMS — bildirim ayarları." });
    return { ok: !!r.ok, skip: !!r.skip, error: r.error || "", channel: "sms" };
  }
  const r = await sendEmail(cfg, {
    to: cfg.adminEmail,
    subject: "Test e-posta — bildirim ayarları",
    text: "SMTP bağlantısı çalışıyor.",
  });
  return { ok: !!r.ok, skip: !!r.skip, error: r.error || "", channel: "email" };
}

export function onOrder(root, order) {
  if (!order?.id) return;
  const name = str(order.customer?.name, 80) || "Müşteri";
  const n = (order.items || []).reduce((s, i) => s + (i.qty || 0), 0);
  emit(
    root,
    {
      kind: "order",
      title: `Yeni sipariş #${order.id}`,
      body: `${name} · ${n} ürün · ${money(order.total)} · ${order.payment || ""}`.trim(),
      href: `/ps-admin/siparisler/${order.id}`,
      meta: { orderId: order.id },
    },
    {
      customerEmail: str(order.customer?.email, 80).toLowerCase(),
      customerPhone: String(order.customer?.phone || "").replace(/\D/g, ""),
    },
  );
}

export function onNewCustomer(root, customer) {
  if (!customer) return;
  const name = str(customer.name, 80) || [customer.firstName, customer.lastName].filter(Boolean).join(" ") || "Müşteri";
  emit(root, {
    kind: "customer",
    title: `Yeni müşteri: ${name}`,
    body: [customer.phone, customer.email].filter(Boolean).join(" · ") || "Kayıt oluşturuldu",
    href: customer.id ? `/ps-admin/musteriler/${encodeURIComponent(customer.id)}` : "/ps-admin/musteriler",
    meta: { customerId: customer.id || customerId(customer) },
  });
}

export function maybeNewCustomerFromOrder(root, order) {
  const id = customerId(order?.customer || {});
  if (!id) return;
  const inCrm = loadCrm(root).customers.some((c) => c.id === id);
  if (inCrm) return;
  const n = (loadOps(root).orders || []).filter((o) => customerId(o.customer || {}) === id).length;
  if (n !== 1) return;
  onNewCustomer(root, { ...order.customer, id });
}

export function onStock(root, slugs) {
  const set = [...new Set((slugs || []).filter(Boolean))];
  if (!set.length) return;
  const items = loadInboxRaw(root).items;
  const cutoff = Date.now() - STOCK_DEDUP_MS;
  for (const slug of set) {
    const lv = stockLevel(root, slug);
    if (!lv?.alert) continue;
    const recent = items.find(
      (n) => n.kind === "stock" && n.meta?.slug === slug && new Date(n.at).getTime() > cutoff,
    );
    if (recent) continue;
    emit(root, {
      kind: "stock",
      title: lv.stock <= 0 ? `Stok bitti: ${lv.name}` : `Stok azaldı: ${lv.name}`,
      body: `${lv.name} stok ${lv.stock} (eşik ${lv.low})`,
      href: "/ps-admin/stok",
      meta: { slug },
    });
  }
}

export function onPayFail(root, { orderId, error, amount, method } = {}) {
  emit(root, {
    kind: "payfail",
    title: orderId ? `Ödeme başarısız #${orderId}` : "Ödeme başarısız",
    body: [error, method, amount != null ? money(amount) : ""].filter(Boolean).join(" · "),
    href: orderId ? `/ps-admin/siparisler/${orderId}` : "/ps-admin/odemeler",
    meta: { orderId: orderId || "" },
  });
}

export function onReturn(root, { orderId, amount, note, customer } = {}) {
  const name = str(customer?.name, 80);
  emit(root, {
    kind: "refund",
    title: orderId ? `İade talebi #${orderId}` : "İade talebi",
    body: [name, amount != null ? money(amount) : "", note].filter(Boolean).join(" · "),
    href: orderId ? `/ps-admin/iadeler` : "/ps-admin/iadeler",
    meta: { orderId: orderId || "" },
  });
}

export function adminNotify(root, user) {
  const cfg = loadSettings(root);
  const box = listInbox(root, user);
  return { settings: publicSettings(cfg), ...box };
}
