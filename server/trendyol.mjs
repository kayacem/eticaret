import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog.mjs";
import { maybeNewCustomerFromOrder, onOrder } from "./notify.mjs";
import { addOrder, getOrder, patchOrder } from "./ops.mjs";
import { defaultShareFields, isSharedSlug, normalizeShareFields, normalizeShareSlugs, sharePublic, sharedProducts } from "./share-channel.mjs";
import { applyOrderStatusStock, applyOrderStock, availableOf } from "./stock.mjs";

const ORIGIN = process.env.SHOP_ORIGIN || "https://www.biointense.com.tr";
const BASE = "https://apigw.trendyol.com";
const UA_NAME = "SelfIntegration";

const TY_STATUS = {
  Created: "pending",
  Awaiting: "pending",
  Verified: "pending",
  Picking: "packing",
  Invoiced: "packing",
  Shipped: "shipping",
  AtCollectionPoint: "shipping",
  UnPacked: "shipping",
  Delivered: "complete",
  Cancelled: "cancel",
  UnSupplied: "cancel",
  UnDelivered: "return",
  Returned: "return",
};

function cfgPath(root) {
  return path.join(root, "data", "trendyol.json");
}

function emptyCfg() {
  return {
    enabled: false,
    sellerId: "",
    apiKey: "",
    apiSecret: "",
    brandId: 0,
    brandName: "",
    categoryMap: {},
    defaultCategoryId: 0,
    autoPush: true,
    shareSlugs: null,
    shareFields: defaultShareFields(),
    webhookUser: "",
    webhookPass: "",
    webhookId: "",
    lastSync: "",
    lastError: "",
    products: {},
    packages: {},
  };
}

export function ensureTrendyol(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = cfgPath(root);
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(emptyCfg(), null, 2) + "\n");
  return file;
}

export function loadTy(root) {
  ensureTrendyol(root);
  try {
    return { ...emptyCfg(), ...JSON.parse(fs.readFileSync(cfgPath(root), "utf8")) };
  } catch {
    return emptyCfg();
  }
}

function saveTy(root, cfg) {
  ensureTrendyol(root);
  fs.writeFileSync(cfgPath(root), JSON.stringify(cfg, null, 2) + "\n");
  return cfg;
}

export function includeTyShare(root, slug) {
  const cfg = loadTy(root);
  if (!slug || !Array.isArray(cfg.shareSlugs)) return cfg;
  if (cfg.shareSlugs.includes(slug)) return cfg;
  cfg.shareSlugs = normalizeShareSlugs([...cfg.shareSlugs, slug]);
  return saveTy(root, cfg);
}

function mask(s) {
  const v = String(s || "");
  if (v.length < 6) return v ? "••••" : "";
  return v.slice(0, 3) + "••••" + v.slice(-2);
}

export function publicTy(root) {
  const c = loadTy(root);
  return {
    enabled: !!c.enabled,
    sellerId: c.sellerId,
    apiKey: mask(c.apiKey),
    apiSecret: c.apiSecret ? "••••••••" : "",
    hasKey: !!c.apiKey && !!c.apiSecret && !!c.sellerId,
    brandId: c.brandId || 0,
    brandName: c.brandName || "",
    categoryMap: c.categoryMap || {},
    defaultCategoryId: c.defaultCategoryId || 0,
    autoPush: c.autoPush !== false,
    lastSync: c.lastSync || "",
    lastError: c.lastError || "",
    webhook: !!c.webhookId,
    products: c.products || {},
    orderCount: Object.keys(c.packages || {}).length,
    ...sharePublic(c),
  };
}

function ready(c) {
  return !!(c.enabled && c.sellerId && c.apiKey && c.apiSecret);
}

async function tyFetch(cfg, method, pathUrl, body) {
  const auth = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString("base64");
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 20000);
  try {
    const res = await fetch(BASE + pathUrl, {
      method,
      signal: ac.signal,
      headers: {
        Authorization: `Basic ${auth}`,
        "User-Agent": `${cfg.sellerId} - ${UA_NAME}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body != null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text.slice(0, 400) };
    }
    if (!res.ok) {
      const msg = data?.message || data?.exception || data?.errors?.[0]?.message || data?.raw || `HTTP ${res.status}`;
      const err = new Error(String(msg).slice(0, 240));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(t);
  }
}

function absUrl(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  if (s.startsWith("http")) return s;
  return ORIGIN + (s.startsWith("/") ? s : `/${s}`);
}

function cleanBarcode(s) {
  return String(s || "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[^A-Za-z0-9._\-ğüşöçıİĞÜŞÖÇ]/g, "")
    .slice(0, 40);
}

function findLocal(catalog, barcode, sku, cfg) {
  const keys = [barcode, sku].map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
  if (!keys.length) return null;
  const mapped = Object.entries(cfg?.products || {}).find(([, v]) => keys.includes(String(v.barcode || "").trim().toLowerCase()));
  if (mapped) {
    const hit = catalog.products.find((p) => p.slug === mapped[0]);
    if (hit) return hit;
  }
  return (
    catalog.products.find((p) => {
      const bag = [p.barcode, p.sku, p.slug].map((x) => String(x || "").trim().toLowerCase());
      return keys.some((k) => bag.includes(k));
    }) || null
  );
}

function mapStatus(s) {
  return TY_STATUS[s] || "pending";
}

function counted(status) {
  return status === "pending" || status === "packing" || status === "shipping" || status === "complete";
}

function pkgId(pkg) {
  return String(pkg?.shipmentPackageId || pkg?.id || pkg?.packageId || "");
}

function linesOf(pkg) {
  const raw = pkg?.lines || pkg?.items || [];
  return Array.isArray(raw) ? raw : [];
}

export async function testTy(root) {
  const cfg = loadTy(root);
  if (!cfg.sellerId || !cfg.apiKey || !cfg.apiSecret) return { ok: false, error: "api" };
  try {
    const data = await tyFetch(cfg, "GET", `/integration/product/brands?page=0&size=1`);
    cfg.lastError = "";
    saveTy(root, cfg);
    return { ok: true, brands: data?.brands?.length ?? data?.content?.length ?? 0 };
  } catch (e) {
    cfg.lastError = e.message;
    saveTy(root, cfg);
    return { ok: false, error: e.message, status: e.status || 0 };
  }
}

export function saveTySettings(root, body) {
  const prev = loadTy(root);
  const next = {
    ...prev,
    enabled: body.enabled != null ? !!body.enabled : prev.enabled,
    sellerId: String(body.sellerId ?? prev.sellerId).replace(/\D/g, "").slice(0, 16),
    apiKey: String(body.apiKey || "").trim() || prev.apiKey,
    apiSecret: String(body.apiSecret || "").trim() || prev.apiSecret,
    brandId: Math.max(0, Math.round(Number(body.brandId ?? prev.brandId) || 0)),
    brandName: String(body.brandName ?? prev.brandName).trim().slice(0, 80),
    categoryMap: body.categoryMap && typeof body.categoryMap === "object" ? body.categoryMap : prev.categoryMap,
    defaultCategoryId: Math.max(0, Math.round(Number(body.defaultCategoryId ?? prev.defaultCategoryId) || 0)),
    autoPush: body.autoPush != null ? !!body.autoPush : prev.autoPush !== false,
    shareSlugs: body.shareSlugs !== undefined ? normalizeShareSlugs(body.shareSlugs) : prev.shareSlugs ?? null,
    shareFields: body.shareFields ? normalizeShareFields(body.shareFields) : normalizeShareFields(prev.shareFields),
  };
  if (!next.webhookUser) {
    next.webhookUser = "tyhook";
    next.webhookPass = randomBytes(12).toString("hex");
  }
  saveTy(root, next);
  return publicTy(root);
}

export async function searchBrands(root, q) {
  const cfg = loadTy(root);
  if (!ready(cfg) && !(cfg.sellerId && cfg.apiKey && cfg.apiSecret)) return { brands: [] };
  const name = encodeURIComponent(String(q || "").trim().slice(0, 40));
  const data = await tyFetch(cfg, "GET", `/integration/product/brands?page=0&size=20${name ? `&name=${name}` : ""}`);
  const list = data?.brands || data?.content || [];
  return { brands: list.slice(0, 20).map((b) => ({ id: b.id, name: b.name })) };
}

function flattenCats(nodes, acc = [], prefix = "") {
  for (const n of nodes || []) {
    const name = prefix ? `${prefix} › ${n.name}` : n.name;
    acc.push({ id: n.id, name });
    if (n.subCategories?.length) flattenCats(n.subCategories, acc, name);
  }
  return acc;
}

export async function listCategories(root, q) {
  const cfg = loadTy(root);
  const data = await tyFetch(cfg, "GET", `/integration/product/product-categories`);
  const all = flattenCats(data?.categories || []);
  const s = String(q || "").trim().toLocaleLowerCase("tr");
  const rows = s ? all.filter((c) => c.name.toLocaleLowerCase("tr").includes(s)) : all;
  return { categories: rows.slice(0, 80) };
}

async function requiredAttrs(cfg, categoryId) {
  if (!categoryId) return [];
  try {
    const data = await tyFetch(cfg, "GET", `/integration/product/product-categories/${categoryId}/attributes`);
    const attrs = data?.categoryAttributes || data?.attributes || [];
    const out = [];
    for (const a of attrs) {
      if (!a.required && !a.attribute?.required) continue;
      const id = a.attribute?.id || a.attributeId;
      const vals = a.attributeValues || a.values || [];
      if (vals[0]?.id) out.push({ attributeId: id, attributeValueId: vals[0].id });
      else if (a.allowCustom !== false) out.push({ attributeId: id, customAttributeValue: "Standart" });
    }
    return out;
  } catch {
    return [];
  }
}

function categoryFor(cfg, product) {
  const map = cfg.categoryMap || {};
  return Number(map[product.categoryId] || map[product.kind] || cfg.defaultCategoryId) || 0;
}

export async function pushProduct(root, slug) {
  const cfg = loadTy(root);
  if (!ready(cfg)) return { ok: false, error: "kapalı" };
  if (!isSharedSlug(cfg, slug)) return { ok: false, error: "secim" };
  const fields = normalizeShareFields(cfg.shareFields);
  if (!cfg.brandId) return { ok: false, error: "marka" };
  const catalog = loadCatalog(root);
  const p = catalog.products.find((x) => x.slug === slug);
  if (!p) return { ok: false, error: "ürün" };
  if (!fields.product && cfg.products?.[slug]?.barcode) return pushInventory(root, slug);
  if (!fields.product) return { ok: false, error: "alan" };
  const barcode = cleanBarcode(p.barcode || p.sku || p.slug);
  if (!barcode) return { ok: false, error: "barkod" };
  const categoryId = categoryFor(cfg, p);
  if (!categoryId) return { ok: false, error: "kategori" };
  const qty = Math.max(0, availableOf(root, p.slug).stock | 0);
  const sale = p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
  const list = Math.max(p.price || sale, sale);
  const images = (p.images || []).map((u) => absUrl(u)).filter(Boolean).slice(0, 8).map((url) => ({ url }));
  if (!images.length) return { ok: false, error: "görsel" };
  const mapped = cfg.products?.[p.slug];
  if (mapped?.barcode) {
    const inv = await pushInventory(root, p.slug);
    return { ok: true, updated: true, barcode, ...inv };
  }
  const attributes = await requiredAttrs(cfg, categoryId);
  const data = await tyFetch(cfg, "POST", `/integration/product/sellers/${cfg.sellerId}/v2/products`, {
    items: [
      {
        barcode,
        title: String(p.name || "").slice(0, 100),
        productMainId: String(p.sku || p.slug).slice(0, 40),
        brandId: cfg.brandId,
        categoryId,
        quantity: qty,
        stockCode: p.sku || p.slug,
        description: p.content || p.description || p.name,
        listPrice: list,
        salePrice: sale,
        vatRate: Number(p.vat) === 0 || Number(p.vat) > 0 ? Number(p.vat) : 20,
        images,
        attributes,
      },
    ],
  });
  cfg.products = cfg.products || {};
  cfg.products[p.slug] = {
    barcode,
    batchId: data?.batchRequestId || "",
    at: new Date().toISOString(),
    status: "sent",
  };
  saveTy(root, cfg);
  return { ok: true, created: true, barcode, batchRequestId: data?.batchRequestId || "" };
}

export async function pushInventory(root, slug) {
  const cfg = loadTy(root);
  if (!ready(cfg)) return { ok: false, error: "kapalı" };
  if (!isSharedSlug(cfg, slug)) return { ok: false, error: "secim" };
  const fields = normalizeShareFields(cfg.shareFields);
  if (!fields.price && !fields.stock) return { ok: false, error: "alan" };
  const catalog = loadCatalog(root);
  const p = catalog.products.find((x) => x.slug === slug);
  if (!p) return { ok: false, error: "ürün" };
  const prev = cfg.products?.[slug] || {};
  const barcode = cleanBarcode(prev.barcode || p.barcode || p.sku || p.slug);
  if (!barcode) return { ok: false, error: "barkod" };
  const qty = Math.max(0, availableOf(root, p.slug).stock | 0);
  const sale = p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
  const list = Math.max(p.price || sale, sale);
  const item = { barcode };
  if (fields.stock) item.quantity = qty;
  else if (prev.qty != null) item.quantity = prev.qty;
  if (fields.price) {
    item.salePrice = sale;
    item.listPrice = list;
  } else if (prev.salePrice != null) {
    item.salePrice = prev.salePrice;
    item.listPrice = prev.listPrice || prev.salePrice;
  }
  const data = await tyFetch(cfg, "POST", `/integration/inventory/sellers/${cfg.sellerId}/products/price-and-inventory`, {
    items: [item],
  });
  cfg.products = cfg.products || {};
  cfg.products[slug] = {
    ...prev,
    barcode,
    stockAt: new Date().toISOString(),
    ...(fields.stock ? { qty } : {}),
    ...(fields.price ? { salePrice: sale, listPrice: list } : {}),
  };
  saveTy(root, cfg);
  return { ok: true, barcode, qty: fields.stock ? qty : prev.qty, batchRequestId: data?.batchRequestId || "" };
}

export function tyAfterLocalChange(root, slug) {
  const cfg = loadTy(root);
  if (!ready(cfg) || cfg.autoPush === false || !slug || !isSharedSlug(cfg, slug)) return;
  if (!normalizeShareFields(cfg.shareFields).stock && !normalizeShareFields(cfg.shareFields).price) return;
  pushInventory(root, slug).catch((e) => {
    const c = loadTy(root);
    c.lastError = e.message;
    saveTy(root, c);
  });
}

export function tyAfterProductSave(root, product) {
  const cfg = loadTy(root);
  if (!ready(cfg) || cfg.autoPush === false || !product?.slug || !isSharedSlug(cfg, product.slug)) return;
  if (!normalizeShareFields(cfg.shareFields).product && !cfg.products?.[product.slug]?.barcode) return;
  pushProduct(root, product.slug).catch((e) => {
    const c = loadTy(root);
    c.lastError = e.message;
    saveTy(root, c);
  });
}

function ingestPackage(root, pkg) {
  const idn = pkgId(pkg);
  if (!idn) return { skip: true };
  const cfg = loadTy(root);
  const catalog = loadCatalog(root);
  const status = mapStatus(pkg.status);
  const localId = `TY-${idn}`;
  const lines = linesOf(pkg).map((ln) => {
    const barcode = ln.barcode || ln.merchantSku || ln.sku || "";
    const local = findLocal(catalog, barcode, ln.merchantSku || ln.stockCode, cfg);
    return {
      slug: local?.slug || cleanBarcode(barcode) || "ty-urun",
      name: ln.productName || ln.productTitle || local?.name || barcode,
      qty: Math.max(1, Math.round(Number(ln.quantity || ln.amount || 1))),
      price: Number(ln.price || ln.amount || ln.lineUnitPrice || 0),
      image: local?.images?.[0] || "",
      kind: local?.kind || "",
      barcode,
      lineId: Number(ln.id || ln.lineId || ln.orderLineId || 0) || "",
    };
  });
  const total = Number(pkg.totalPrice || pkg.packageTotalPrice || lines.reduce((s, i) => s + i.qty * i.price, 0));
  const addr = pkg.shipmentAddress || pkg.address || {};
  const name = [pkg.customerFirstName || addr.firstName, pkg.customerLastName || addr.lastName].filter(Boolean).join(" ").trim() || "Trendyol";
  const draft = {
    id: localId,
    createdAt: pkg.orderDate ? new Date(pkg.orderDate).toISOString() : new Date().toISOString(),
    customer: { name, phone: String(pkg.gsm || addr.phone || "").replace(/\D/g, "").slice(0, 15), email: "" },
    address: {
      line: String(addr.fullAddress || addr.address1 || "").slice(0, 160),
      city: String(addr.city || "").slice(0, 40),
      zip: String(addr.postalCode || "").slice(0, 12),
    },
    items: lines,
    payment: "Trendyol",
    paid: status !== "cancel",
    status,
    total,
    cargo: {
      company: pkg.cargoProviderName || pkg.cargoSenderNumber || "Trendyol",
      tracking: pkg.cargoTrackingNumber || "",
      status: pkg.status || "",
    },
    note: `Trendyol ${pkg.orderNumber || ""} · paket ${idn}`,
    source: "trendyol",
    trendyol: { orderNumber: pkg.orderNumber || "", packageId: idn, status: pkg.status || "" },
  };
  const prev = getOrder(root, localId);
  const seen = cfg.packages?.[idn] || {};
  if (!prev) {
    const order = addOrder(root, draft);
    if (counted(status)) applyOrderStock(root, order, "sale");
    onOrder(root, order);
    maybeNewCustomerFromOrder(root, order);
    cfg.packages = cfg.packages || {};
    cfg.packages[idn] = {
      orderId: localId,
      status,
      stock: counted(status),
      at: new Date().toISOString(),
      lines: lines.map((ln) => ({ lineId: ln.lineId, quantity: ln.qty })).filter((l) => l.lineId),
    };
    saveTy(root, cfg);
    for (const ln of lines) if (ln.slug && ln.slug !== "ty-urun") tyAfterLocalChange(root, ln.slug);
    return { created: true, id: localId };
  }
  if (prev.status !== status) {
    const next = patchOrder(root, localId, { status });
    if (next && !next.error) applyOrderStatusStock(root, prev, next);
  }
  cfg.packages = cfg.packages || {};
  cfg.packages[idn] = {
    ...seen,
    orderId: localId,
    status,
    at: new Date().toISOString(),
    lines: lines.map((ln) => ({ lineId: ln.lineId, quantity: ln.qty })).filter((l) => l.lineId),
  };
  saveTy(root, cfg);
  for (const ln of lines) if (ln.slug && ln.slug !== "ty-urun") tyAfterLocalChange(root, ln.slug);
  return { updated: true, id: localId };
}

function alreadyGone(msg) {
  return /cancel|unsuppli|already|iptal|önceki|onceki/i.test(String(msg || ""));
}

export async function cancelTyPackage(root, order) {
  const cfg = loadTy(root);
  if (!ready(cfg)) return { ok: false, skipped: true, error: "kapalı" };
  const packageId = String(order.trendyol?.packageId || "").replace(/\D/g, "") || String(order.id || "").replace(/^TY-/i, "").replace(/\D/g, "");
  if (!packageId) return { ok: false, skipped: true, error: "paket" };
  let lines = (order.items || [])
    .map((it) => ({
      lineId: Number(it.lineId || it.tyLineId || 0),
      quantity: Math.max(1, Math.round(Number(it.qty) || 1)),
    }))
    .filter((l) => l.lineId > 0);
  if (!lines.length) {
    const stored = cfg.packages?.[packageId]?.lines;
    if (Array.isArray(stored)) {
      lines = stored
        .map((l) => ({ lineId: Number(l.lineId || 0), quantity: Math.max(1, Math.round(Number(l.quantity || l.qty || 1))) }))
        .filter((l) => l.lineId > 0);
    }
  }
  if (!lines.length) {
    try {
      const data = await tyFetch(
        cfg,
        "GET",
        `/integration/order/sellers/${cfg.sellerId}/v2/orders?shipmentPackageIds=${packageId}&page=0&size=5`,
      );
      const pkg = (data?.content || []).find((p) => String(p.shipmentPackageId || p.id) === packageId) || (data?.content || [])[0];
      lines = linesOf(pkg)
        .map((ln) => ({
          lineId: Number(ln.id || ln.lineId || ln.orderLineId || 0),
          quantity: Math.max(1, Math.round(Number(ln.quantity || 1))),
        }))
        .filter((l) => l.lineId > 0);
    } catch {
      /* kalem yoksa iptal gidemez */
    }
  }
  if (!lines.length) return { ok: false, error: "kalem" };
  try {
    await tyFetch(cfg, "PUT", `/integration/order/sellers/${cfg.sellerId}/shipment-packages/${packageId}/items/unsupplied`, {
      lines,
      reasonId: 500,
    });
  } catch (e) {
    if (!alreadyGone(e.message)) {
      cfg.lastError = e.message;
      saveTy(root, cfg);
      return { ok: false, error: e.message };
    }
  }
  cfg.packages = cfg.packages || {};
  if (cfg.packages[packageId]) {
    cfg.packages[packageId] = { ...cfg.packages[packageId], status: "cancel", cancelledAt: new Date().toISOString() };
  }
  cfg.lastError = "";
  saveTy(root, cfg);
  return { ok: true };
}

export async function pullOrders(root) {
  const cfg = loadTy(root);
  if (!ready(cfg)) return { ok: false, error: "kapalı" };
  const end = Date.now();
  const start = end - 13 * 24 * 60 * 60 * 1000;
  let page = 0;
  let created = 0;
  let updated = 0;
  let total = 0;
  while (page < 10) {
    const qs = `status=&startDate=${start}&endDate=${end}&orderByField=PackageLastModifiedDate&orderByDirection=DESC&page=${page}&size=50`;
    const data = await tyFetch(cfg, "GET", `/integration/order/sellers/${cfg.sellerId}/v2/orders?${qs}`);
    const rows = data?.content || data?.shipmentPackages || [];
    total = data?.totalElements ?? total;
    if (!rows.length) break;
    for (const pkg of rows) {
      const r = ingestPackage(root, pkg);
      if (r.created) created += 1;
      else if (r.updated) updated += 1;
    }
    if (rows.length < 50) break;
    page += 1;
  }
  cfg.lastSync = new Date().toISOString();
  cfg.lastError = "";
  saveTy(root, cfg);
  return { ok: true, created, updated, total, lastSync: cfg.lastSync };
}

export function listTyOrders(root) {
  const cfg = loadTy(root);
  const packs = Object.entries(cfg.packages || {}).map(([packageId, v]) => ({
    packageId,
    ...v,
    order: getOrder(root, v.orderId) || null,
  }));
  packs.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  return { orders: packs.slice(0, 80), lastSync: cfg.lastSync, lastError: cfg.lastError };
}

export function verifyTyWebhook(req, root) {
  const cfg = loadTy(root);
  if (!cfg.webhookUser || !cfg.webhookPass) return true;
  const h = String(req.headers.authorization || "");
  if (!h.startsWith("Basic ")) return false;
  const [u, p] = Buffer.from(h.slice(6), "base64").toString("utf8").split(":");
  return u === cfg.webhookUser && p === cfg.webhookPass;
}

export function ingestWebhook(root, body) {
  const pkg = body?.shipmentPackage || body?.package || body;
  if (!pkg || typeof pkg !== "object") return { ok: false, error: "body" };
  if (!linesOf(pkg).length) {
    pullOrders(root).catch(() => {});
    return { ok: true, queued: true };
  }
  return { ok: true, ...ingestPackage(root, pkg) };
}

export async function registerWebhook(root) {
  const cfg = loadTy(root);
  if (!ready(cfg)) return { ok: false, error: "kapalı" };
  if (!cfg.webhookUser) {
    cfg.webhookUser = "tyhook";
    cfg.webhookPass = randomBytes(12).toString("hex");
  }
  const data = await tyFetch(cfg, "POST", `/integration/webhook/sellers/${cfg.sellerId}/webhooks`, {
    url: `${ORIGIN}/api/trendyol/webhook`,
    username: cfg.webhookUser,
    password: cfg.webhookPass,
    authenticationType: "BASIC_AUTHENTICATION",
    subscribedStatuses: ["CREATED", "PICKING", "SHIPPED", "CANCELLED", "DELIVERED", "RETURNED", "AWAITING"],
  });
  cfg.webhookId = data?.id || data?.webhookId || cfg.webhookId || "ok";
  saveTy(root, cfg);
  return { ok: true, id: cfg.webhookId };
}

export async function pushAllProducts(root) {
  const cfg = loadTy(root);
  if (!ready(cfg)) return { ok: false, error: "kapalı" };
  const catalog = loadCatalog(root);
  const out = [];
  for (const p of sharedProducts(catalog, cfg)) {
    try {
      out.push({ slug: p.slug, ...(await pushProduct(root, p.slug)) });
    } catch (e) {
      out.push({ slug: p.slug, ok: false, error: e.message });
    }
  }
  return { ok: true, items: out };
}

let pollStarted = false;
export function startTyPoll(root) {
  if (pollStarted) return;
  pollStarted = true;
  const tick = () => {
    const cfg = loadTy(root);
    if (!ready(cfg)) return;
    pullOrders(root).catch((e) => {
      const c = loadTy(root);
      c.lastError = e.message;
      saveTy(root, c);
    });
  };
  setTimeout(tick, 8000);
  setInterval(tick, 3 * 60 * 1000);
}
