import fs from "node:fs";
import path from "node:path";
import { featureOn } from "./grow.mjs";
import { getOrder, patchOrder } from "./ops.mjs";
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

function saveEi(root, cfg) {
  ensureEinvoice(root);
  fs.writeFileSync(cfgPath(root), JSON.stringify(cfg, null, 2) + "\n");
  return cfg;
}

export function publicEi(root) {
  const c = loadEi(root);
  return {
    enabled: !!(c.enabled && featureOn(root, "einvoice")),
    prefix: c.prefix || "EA",
    webhook: c.webhook || "",
    lastNo: c.lastNo || 0,
    lastError: c.lastError || "",
  };
}

export function saveEiSettings(root, body) {
  const prev = loadEi(root);
  const next = {
    ...prev,
    enabled: body.enabled != null ? !!body.enabled : prev.enabled,
    prefix: String(body.prefix ?? prev.prefix)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8) || "EA",
    webhook: String(body.webhook ?? prev.webhook).trim().slice(0, 240),
  };
  saveEi(root, next);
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
<p class="muted">Bu belge mağaza e-arşiv çıktısıdır. GİB gönderimi için entegratör webhook’u kullanılır.</p>
</body></html>`;
}

export async function issueInvoice(root, orderId) {
  if (!featureOn(root, "einvoice")) return { error: "kapalı" };
  const cfg = loadEi(root);
  if (!cfg.enabled) return { error: "kapalı" };
  const order = getOrder(root, String(orderId || "").slice(0, 24));
  if (!order) return { error: "yok" };
  if (order.einvoice?.url) return { ok: true, einvoice: order.einvoice, exists: true };
  const y = new Date().getFullYear();
  cfg.lastNo = Math.max(0, Number(cfg.lastNo) || 0) + 1;
  const no = `${cfg.prefix || "EA"}${y}${String(cfg.lastNo).padStart(6, "0")}`;
  const shop = loadShop(root);
  const html = invoiceHtml(shop, order, no);
  const dir = path.join(root, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  const name = `efatura-${order.id}.html`;
  fs.writeFileSync(path.join(dir, name), html);
  const einvoice = { no, url: `/uploads/${name}`, at: new Date().toISOString(), status: "local" };
  if (cfg.webhook) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 15000);
      const res = await fetch(cfg.webhook, {
        method: "POST",
        signal: ac.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ type: "earchive", no, order, htmlUrl: einvoice.url }),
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
