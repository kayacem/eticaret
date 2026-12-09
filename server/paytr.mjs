import { createHmac } from "node:crypto";
import { loadPayments, confirmPayment, failPayment } from "./payments.mjs";
import { getOrder } from "./ops.mjs";

const TOKEN_URL = "https://www.paytr.com/odeme/api/get-token";
const ORIGIN = (process.env.SHOP_ORIGIN || "https://www.biointense.com.tr").replace(/\/$/, "");

function str(v, n = 120) {
  return String(v ?? "").trim().slice(0, n);
}

function asciiMail(v, fallback) {
  const s = str(v, 100)
    .toLowerCase()
    .replace(/[ç]/g, "c")
    .replace(/[ğ]/g, "g")
    .replace(/[ı]/g, "i")
    .replace(/[ö]/g, "o")
    .replace(/[ş]/g, "s")
    .replace(/[ü]/g, "u")
    .replace(/[^a-z0-9._@+-]/g, "");
  if (s.includes("@") && s.length > 5) return s.slice(0, 100);
  return fallback;
}

export function paytrCfg(root) {
  return loadPayments(root).providers?.paytr || null;
}

function tokenHash({ merchantId, userIp, merchantOid, email, paymentAmount, userBasket, noInstallment, maxInstallment, currency, testMode, merchantKey, merchantSalt }) {
  const raw =
    String(merchantId) +
    String(userIp) +
    String(merchantOid) +
    String(email) +
    String(paymentAmount) +
    String(userBasket) +
    String(noInstallment) +
    String(maxInstallment) +
    String(currency) +
    String(testMode) +
    String(merchantSalt);
  return createHmac("sha256", String(merchantKey)).update(raw).digest("base64");
}

function notifyHash(merchantOid, status, totalAmount, merchantKey, merchantSalt) {
  return createHmac("sha256", String(merchantKey))
    .update(String(merchantOid) + String(merchantSalt) + String(status) + String(totalAmount))
    .digest("base64");
}

function publicIp(ip) {
  const v = str(ip, 39);
  if (!v || v === "127.0.0.1" || v === "::1" || v.startsWith("10.") || v.startsWith("192.168.") || v.startsWith("172.")) {
    return "";
  }
  return v;
}

async function fallbackIp() {
  try {
    const r = await fetch("https://api.ipify.org", { signal: AbortSignal.timeout(4000) });
    const t = (await r.text()).trim();
    return publicIp(t) || t;
  } catch {
    return "168.144.210.201";
  }
}

export async function getPaytrToken(root, { order, items, ip, email, installment }) {
  const p = paytrCfg(root);
  if (!p?.merchantId || !p.merchantKey || !p.merchantSalt) return { error: "key" };
  const merchantOid = str(order.id, 64).replace(/[^A-Za-z0-9]/g, "") || `BI${Date.now()}`;
  const paymentAmount = Math.round(Number(order.total) * 100);
  const basket = (items || order.items || []).map((i) => [
    str(i.name, 80) || i.slug || "Urun",
    Number(i.price || 0).toFixed(2),
    Math.max(1, Math.round(Number(i.qty) || 1)),
  ]);
  if (!basket.length) basket.push(["Siparis", Number(order.total || 0).toFixed(2), 1]);
  const userBasket = Buffer.from(JSON.stringify(basket), "utf8").toString("base64");
  const testMode = p.mode === "live" ? "0" : "1";
  const noInstallment = installment ? "0" : "1";
  const maxInstallment = installment ? "0" : "0";
  const currency = "TL";
  const userIp = publicIp(ip) || (await fallbackIp());
  const mail = asciiMail(email || order.customer?.email, `siparis${merchantOid}@biointense.com.tr`);
  const token = tokenHash({
    merchantId: p.merchantId,
    userIp,
    merchantOid,
    email: mail,
    paymentAmount,
    userBasket,
    noInstallment,
    maxInstallment,
    currency,
    testMode,
    merchantKey: p.merchantKey,
    merchantSalt: p.merchantSalt,
  });
  const body = new URLSearchParams({
    merchant_id: String(p.merchantId),
    user_ip: userIp,
    merchant_oid: merchantOid,
    email: mail,
    payment_amount: String(paymentAmount),
    paytr_token: token,
    user_basket: userBasket,
    debug_on: "1",
    no_installment: noInstallment,
    max_installment: maxInstallment,
    user_name: str(order.customer?.name, 60) || "Musteri",
    user_address: str(order.address?.line || order.address?.city, 400) || "Turkiye",
    user_phone: str(order.customer?.phone, 20) || "905000000000",
    merchant_ok_url: `${ORIGIN}/sepet?pay=ok&oid=${encodeURIComponent(order.id)}`,
    merchant_fail_url: `${ORIGIN}/sepet?pay=fail&oid=${encodeURIComponent(order.id)}`,
    timeout_limit: "30",
    currency,
    test_mode: testMode,
    lang: "tr",
  });
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(15000),
  });
  const raw = await r.text();
  let data = {};
  try {
    data = JSON.parse(raw);
  } catch {
    return { error: "paytr", reason: raw.slice(0, 180) };
  }
  if (data.status !== "success" || !data.token) {
    return { error: "paytr", reason: str(data.reason, 240) || "token" };
  }
  return {
    ok: true,
    token: data.token,
    iframe: `https://www.paytr.com/odeme/guvenli/${data.token}`,
    merchantOid,
    testMode: testMode === "1",
  };
}

export async function testPaytr(root) {
  const p = paytrCfg(root);
  if (!p?.merchantId || !p.merchantKey || !p.merchantSalt) return { ok: false, error: "key" };
  const fake = {
    id: `TEST${Date.now().toString(36)}`,
    total: 1,
    customer: { name: "Test Musteri", phone: "905551112233", email: "test@biointense.com.tr" },
    address: { line: "Test", city: "Bursa" },
    items: [{ name: "Test", price: 1, qty: 1 }],
  };
  const out = await getPaytrToken(root, { order: fake, items: fake.items, ip: "", email: fake.customer.email, installment: false });
  if (!out.ok) return { ok: false, error: out.reason || out.error, mode: p.mode };
  return { ok: true, mode: p.mode, token: true };
}

export function handlePaytrNotify(root, post) {
  const p = paytrCfg(root);
  if (!p?.merchantKey || !p.merchantSalt) return { text: "PAYTR notification failed: no key", status: 400 };
  const merchantOid = str(post.merchant_oid, 64);
  const status = str(post.status, 20);
  const totalAmount = str(post.total_amount, 20);
  const hash = str(post.hash, 200);
  const expect = notifyHash(merchantOid, status, totalAmount, p.merchantKey, p.merchantSalt);
  if (!merchantOid || hash !== expect) return { text: "PAYTR notification failed: bad hash", status: 400 };
  const order = getOrder(root, merchantOid);
  if (!order) return { text: "OK", status: 200 };
  if (status === "success") {
    if (order.paid) return { text: "OK", status: 200 };
    confirmPayment(root, { orderId: order.id, by: "PayTR" });
  } else if (!order.paid) {
    failPayment(root, { orderId: order.id, error: str(post.failed_reason_msg, 160) || "PayTR başarısız", by: "PayTR" });
  }
  return { text: "OK", status: 200 };
}
