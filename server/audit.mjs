import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

function str(v, n = 200) {
  return String(v ?? "").trim().slice(0, n);
}

export function auditPath(root) {
  return path.join(root, "data", "audit.json");
}

export function ensureAudit(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(auditPath(root))) {
    fs.writeFileSync(auditPath(root), JSON.stringify({ items: [] }, null, 2) + "\n");
  }
}

function load(root) {
  ensureAudit(root);
  try {
    const raw = JSON.parse(fs.readFileSync(auditPath(root), "utf8"));
    return { items: Array.isArray(raw.items) ? raw.items : [] };
  } catch {
    return { items: [] };
  }
}

export function actionOf(method, pathname) {
  const p = String(pathname || "").replace(/\/[^/]+$/g, (m, off, s) => {
    if (s.slice(0, off).split("/").length <= 3) return m;
    return "/:id";
  });
  const key = `${method} ${p}`;
  const map = {
    "PUT /api/users": "Kullanıcı kaydı",
    "DELETE /api/users/:id": "Kullanıcı silme",
    "POST /api/users/:id": "Kullanıcı 2FA sıfırlama",
    "POST /api/config": "Site ayarı",
    "PUT /api/system": "Sistem ayarı",
    "POST /api/system/backup": "Yedek alma",
    "POST /api/system/restore": "Yedek geri yükleme",
    "DELETE /api/system/backup/:id": "Yedek silme",
    "PUT /api/customers": "Müşteri kaydı",
    "PATCH /api/customers/:id": "Müşteri güncelleme",
    "PUT /api/campaigns": "Kampanya kaydı",
    "PATCH /api/campaigns/:id": "Kampanya güncelleme",
    "DELETE /api/campaigns/:id": "Kampanya silme",
    "PUT /api/catalog/product": "Ürün kaydı",
    "POST /api/catalog/bulk": "Toplu ürün güncelleme",
    "PUT /api/catalog/category": "Kategori kaydı",
    "PATCH /api/orders/:id": "Sipariş güncelleme",
    "PUT /api/cms": "İçerik kaydı",
    "PUT /api/seo": "SEO kaydı",
    "PUT /api/notify": "Bildirim ayarı",
    "POST /api/notify/test": "Bildirim testi",
    "POST /api/payments/confirm": "Ödeme onayı",
    "POST /api/payments/fail": "Ödeme başarısız",
    "POST /api/payments/refund": "Ödeme iadesi",
    "POST /api/returns/:id/action": "İade süreci",
    "PUT /api/payments/providers": "Ödeme sağlayıcı",
    "PUT /api/payments/methods": "Ödeme yöntemi",
    "POST /api/stock/move": "Stok hareketi",
    "PATCH /api/stock/item/:id": "Stok ürün",
    "PUT /api/shipping/carriers": "Kargo ayarı",
    "POST /api/shipping/label": "Kargo etiketi",
    "POST /api/shipping/status": "Kargo durumu",
    "POST /api/me/password": "Şifre değişimi",
    "POST /api/me/2fa/confirm": "2FA açıldı",
    "POST /api/me/2fa/disable": "2FA kapatıldı",
  };
  return map[key] || map[`${method} ${pathname}`] || `${method} ${pathname}`;
}

export function logAudit(root, row) {
  const box = load(root);
  box.items.unshift({
    id: `a-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`,
    at: new Date().toISOString(),
    actor: str(row.actor, 80) || "—",
    actorId: str(row.actorId, 40),
    action: str(row.action, 80),
    target: str(row.target, 160),
    detail: str(row.detail, 240),
    ip: str(row.ip, 80),
  });
  box.items = box.items.slice(0, 800);
  fs.writeFileSync(auditPath(root), JSON.stringify(box, null, 2) + "\n");
}

export function listAudit(root, { q = "", limit = 80 } = {}) {
  const items = load(root).items;
  const s = str(q, 80).toLowerCase();
  const hit = s
    ? items.filter((n) => `${n.actor} ${n.action} ${n.target} ${n.detail}`.toLowerCase().includes(s))
    : items;
  return { items: hit.slice(0, Math.max(1, Math.min(200, Number(limit) || 80))), total: hit.length };
}
