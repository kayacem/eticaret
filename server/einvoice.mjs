import fs from "node:fs";
import path from "node:path";
import { featureOn, saveFeatures } from "./grow.mjs";
import { loadOps, getOrder, patchOrder } from "./ops.mjs";
import { loadShop } from "./system.mjs";

function cfgPath(root) {
  return path.join(root, "data", "einvoice.json");
}

function emptyCfg() {
  return {
    enabled: true,
    prefix: "EA",
    webhook: "",
    lastNo: 0,
    lastError: "",
    provider: "local",
    clientId: "",
    clientSecret: "",
    companyId: "",
    companyName: "",
    accessToken: "",
    refreshToken: "",
    accessExp: 0,
    vatRate: 20,
    vatInclusive: true,
    formalize: true,
    oauth: null,
    contacts: {},
    products: {},
  };
}

export function ensureEinvoice(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = cfgPath(root);
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(emptyCfg(), null, 2) + "\n");
  return file;
}

export function loadEi(root) {
  ensureEinvoice(root);
  try {
    return { ...emptyCfg(), ...JSON.parse(fs.readFileSync(cfgPath(root), "utf8")) };
  } catch {
    return emptyCfg();
  }
}

export function saveEi(root, cfg) {
  ensureEinvoice(root);
  fs.writeFileSync(cfgPath(root), JSON.stringify(cfg, null, 2) + "\n");
  return cfg;
}

function origin() {
  return String(process.env.SHOP_ORIGIN || "").replace(/\/$/, "");
}

function recentInvoices(root) {
  const orders = loadOps(root).orders || [];
  return orders
    .filter((o) => o.einvoice?.no || o.einvoice?.parasutId)
    .slice(0, 20)
    .map((o) => ({
      id: o.id,
      customer: o.customer?.name || o.invoice?.name || "",
      total: o.total,
      at: o.einvoice?.at || o.createdAt,
      no: o.einvoice?.no || "",
      status: o.einvoice?.status || "",
      provider: o.einvoice?.provider || "",
      url: o.einvoice?.url || "",
      eDoc: o.einvoice?.eDoc || "",
    }));
}

export function publicEi(root) {
  const c = loadEi(root);
  const on = !!(c.enabled && featureOn(root, "einvoice"));
  let provider = c.provider || "local";
  if (!["local", "parasut", "webhook"].includes(provider)) provider = c.webhook ? "webhook" : "local";
  return {
    enabled: on,
    prefix: c.prefix || "EA",
    webhook: c.webhook || "",
    lastNo: c.lastNo || 0,
    lastError: c.lastError || "",
    provider,
    clientId: c.clientId || "",
    hasSecret: !!c.clientSecret,
    companyId: c.companyId || "",
    companyName: c.companyName || "",
    connected: !!(c.refreshToken && c.companyId && c.clientId),
    vatRate: Number(c.vatRate) || 20,
    vatInclusive: c.vatInclusive !== false,
    formalize: c.formalize !== false,
    redirectUri: `${origin()}/api/einvoice/parasut/callback`,
    recent: recentInvoices(root),
  };
}

export function saveEiSettings(root, body) {
  const prev = loadEi(root);
  const provider = ["local", "parasut", "webhook"].includes(body.provider) ? body.provider : prev.provider || "local";
  const secret = String(body.clientSecret || "").trim();
  const next = {
    ...prev,
    enabled: body.enabled != null ? !!body.enabled : prev.enabled,
    prefix: String(body.prefix ?? prev.prefix)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8) || "EA",
    webhook: String(body.webhook ?? prev.webhook).trim().slice(0, 240),
    provider,
    clientId: String(body.clientId ?? prev.clientId).trim().slice(0, 120),
    clientSecret: secret || prev.clientSecret,
    companyId: String(body.companyId ?? prev.companyId).replace(/\D/g, "").slice(0, 16) || prev.companyId,
    vatRate: Math.min(20, Math.max(0, Number(body.vatRate ?? prev.vatRate) || 0)),
    vatInclusive: body.vatInclusive != null ? !!body.vatInclusive : prev.vatInclusive !== false,
    formalize: body.formalize != null ? !!body.formalize : prev.formalize !== false,
  };
  saveEi(root, next);
  if (body.enabled != null) saveFeatures(root, { features: { einvoice: !!body.enabled } });
  return publicEi(root);
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(n) {
  return `${Math.round((Number(n) || 0) * 100) / 100} ₺`;
}

function invoiceHtml(shop, order, no) {
  const inv = shop.invoice || {};
  const buyer = order.invoice || {};
  const lines = (order.items || [])
    .map(
      (i) =>
        `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${esc(money(i.price))}</td><td>${esc(money(i.qty * i.price))}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>E-Arşiv ${esc(no)}</title>
<style>
body{font-family:system-ui,sans-serif;color:#1a1a1a;margin:32px;max-width:720px}
h1{font-size:22px;margin:0 0 8px}
table{width:100%;border-collapse:collapse;margin-top:18px}
th,td{border-bottom:1px solid #ddd;padding:8px 4px;text-align:left;font-size:14px}
.muted{color:#666;font-size:13px}
.row{display:flex;justify-content:space-between;gap:24px;margin-top:16px}
</style></head><body>
<p class="muted">e-Arşiv Fatura</p>
<h1>${esc(no)}</h1>
<p class="muted">${esc(order.createdAt || "").slice(0, 16).replace("T", " ")} · Sipariş ${esc(order.id)}</p>
<div class="row">
  <div>
    <p><b>Satıcı</b></p>
    <p>${esc(inv.title || shop.name || "Mağaza")}</p>
    <p class="muted">${esc([inv.address, inv.city].filter(Boolean).join(" · "))}</p>
    ${inv.taxOffice ? `<p class="muted">VD ${esc(inv.taxOffice)}</p>` : ""}
    ${inv.taxNo ? `<p class="muted">VKN ${esc(inv.taxNo)}</p>` : ""}
    ${inv.mersis ? `<p class="muted">MERSİS ${esc(inv.mersis)}</p>` : ""}
  </div>
  <div>
    <p><b>Alıcı</b></p>
    <p>${esc(buyer.name || order.customer?.name || "")}</p>
    <p class="muted">${esc(buyer.address || [order.address?.line, order.address?.city].filter(Boolean).join(" · "))}</p>
    ${buyer.taxOffice ? `<p class="muted">VD ${esc(buyer.taxOffice)}</p>` : ""}
    ${buyer.taxNo ? `<p class="muted">VKN ${esc(buyer.taxNo)}</p>` : ""}
    ${buyer.type === "kurumsal" ? `<p class="muted">Kurumsal</p>` : ""}
    <p class="muted">${esc(order.customer?.phone || "")}</p>
  </div>
</div>
<table>
  <thead><tr><th>Ürün</th><th>Adet</th><th>Birim</th><th>Tutar</th></tr></thead>
  <tbody>${lines}</tbody>
</table>
<p style="margin-top:16px"><b>Toplam ${esc(money(order.total))}</b> · ${esc(order.payment || "")} · ${order.paid ? "Ödendi" : "Ödenmedi"}</p>
<p class="muted">Yerel e-arşiv çıktısı. GİB gönderimi Paraşüt veya entegratör üzerinden yapılır.</p>
</body></html>`;
}

function writeLocal(root, order, cfg) {
  const y = new Date().getFullYear();
  cfg.lastNo = Math.max(0, Number(cfg.lastNo) || 0) + 1;
  const no = `${cfg.prefix || "EA"}${y}${String(cfg.lastNo).padStart(6, "0")}`;
  const shop = loadShop(root);
  const html = invoiceHtml(shop, order, no);
  const dir = path.join(root, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  const name = `efatura-${order.id}.html`;
  fs.writeFileSync(path.join(dir, name), html);
  return { no, url: `/uploads/${name}` };
}

export async function issueInvoice(root, orderId) {
  if (!featureOn(root, "einvoice")) return { error: "kapalı" };
  const cfg = loadEi(root);
  if (!cfg.enabled) return { error: "kapalı" };
  const order = getOrder(root, String(orderId || "").slice(0, 24));
  if (!order) return { error: "yok" };
  const provider = cfg.provider || (cfg.webhook ? "webhook" : "local");

  if (provider === "parasut") {
    const { sendParasutInvoice } = await import("./parasut.mjs");
    let local = order.einvoice?.url ? { no: order.einvoice.no, url: order.einvoice.url } : null;
    if (!local) {
      local = writeLocal(root, order, cfg);
      saveEi(root, cfg);
      patchOrder(root, order.id, { einvoice: { ...(order.einvoice || {}), ...local, provider: "parasut", status: "local" } });
    }
    const fresh = getOrder(root, order.id);
    const out = await sendParasutInvoice(root, fresh);
    if (out.error) {
      saveEi(root, { ...loadEi(root), lastError: out.error });
      return { error: out.error, einvoice: out.einvoice || fresh.einvoice };
    }
    saveEi(root, { ...loadEi(root), lastError: "" });
    const ei = out.einvoice || {};
    if (!ei.url && local.url) {
      const merged = patchOrder(root, order.id, { einvoice: { ...ei, url: local.url } });
      return { ok: true, exists: !!out.exists, einvoice: merged?.einvoice || { ...ei, url: local.url } };
    }
    return { ok: true, exists: !!out.exists, einvoice: ei };
  }

  if (order.einvoice?.url && provider !== "parasut") {
    return { ok: true, einvoice: order.einvoice, exists: true };
  }
  const local = writeLocal(root, order, cfg);
  const einvoice = { no: local.no, url: local.url, at: new Date().toISOString(), status: "local", provider };
  if (provider === "webhook" && cfg.webhook) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 15000);
      const res = await fetch(cfg.webhook, {
        method: "POST",
        signal: ac.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ type: "earchive", no: local.no, order, htmlUrl: local.url }),
      });
      clearTimeout(t);
      einvoice.status = res.ok ? "sent" : "webhook-error";
      einvoice.http = res.status;
    } catch (e) {
      einvoice.status = "webhook-error";
      cfg.lastError = e.message;
    }
  }
  saveEi(root, cfg);
  const next = patchOrder(root, order.id, { einvoice });
  return { ok: true, einvoice: next?.einvoice || einvoice };
}
