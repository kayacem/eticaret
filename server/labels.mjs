import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog.mjs";
import { loadOps } from "./ops.mjs";

const SIZES = {
  "50x30": { w: "50mm", h: "30mm", page: "50mm 30mm", cls: "sz-sm" },
  "58x40": { w: "58mm", h: "40mm", page: "58mm 40mm", cls: "sz-md" },
  "100x150": { w: "100mm", h: "150mm", page: "100mm 150mm", cls: "sz-lg" },
  a4: { w: "90mm", h: "55mm", page: "A4", cls: "sz-a4" },
  slip: { w: "72mm", h: "auto", page: "80mm auto", cls: "sz-slip" },
};

const KINDS = ["order", "items", "slip"];

export function labelsPath(root) {
  return path.join(root, "data", "labels.json");
}

export function emptyLabels() {
  return {
    size: "58x40",
    showBrand: true,
    showName: true,
    showSku: true,
    showPrice: true,
    showAddr: true,
    showQty: true,
  };
}

export function ensureLabels(root) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  const file = labelsPath(root);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(emptyLabels(), null, 2) + "\n");
  }
  return file;
}

function str(v, n = 80) {
  return String(v ?? "").trim().slice(0, n);
}

export function loadLabelTpl(root) {
  ensureLabels(root);
  try {
    const raw = JSON.parse(fs.readFileSync(labelsPath(root), "utf8")) || {};
    const base = emptyLabels();
    return {
      ...base,
      ...raw,
      size: SIZES[raw.size] ? raw.size : base.size,
      showBrand: raw.showBrand !== false,
      showName: raw.showName !== false,
      showSku: raw.showSku !== false,
      showPrice: raw.showPrice !== false,
      showAddr: raw.showAddr !== false,
      showQty: raw.showQty !== false,
    };
  } catch {
    return emptyLabels();
  }
}

export function saveLabelTpl(root, body) {
  const prev = loadLabelTpl(root);
  const next = {
    ...prev,
    size: SIZES[body?.size] ? body.size : prev.size,
  };
  for (const k of ["showBrand", "showName", "showSku", "showPrice", "showAddr", "showQty"]) {
    if (body?.[k] != null) next[k] = !!body[k];
  }
  fs.writeFileSync(labelsPath(root), JSON.stringify(next, null, 2) + "\n");
  return { ok: true, template: next };
}

function brandOf(root) {
  try {
    return str(JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8")).brand?.name, 40) || "Mağaza";
  } catch {
    return "Mağaza";
  }
}

function money(n) {
  return `${Math.round(Number(n) || 0).toLocaleString("tr-TR")} ₺`;
}

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PAT = [
  "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100","10001100100","11001001000",
  "11001000100","11000100100","10110011100","10011011100","10011001110","10111001100","10011101100","10011100110","11001110010","11001011100",
  "11001001110","11011100100","11001110100","11101101110","11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
  "11011011000","11011000110","11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
  "11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110","11101110110","11010001110",
  "11000101110","11011101000","11011100010","11011101110","11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
  "11101111010","11001000010","11110001010","10100110000","10100001100","10010110000","10010000110","10000101100","10000100110","10110010000",
  "10110000100","10011010000","10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
  "10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
  "11011110110","11110110110","10101111000","10100011110","10001011110","10111101000","10111100010","11110101000","11110100010","10111011110",
  "10111101110","11101011110","11110101110","11010000100","11010010000","11010011100","11000111010",
];

function code128Bits(text) {
  const raw = String(text || "").slice(0, 32);
  let codes = [];
  let sum = 104;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    const v = c >= 32 && c <= 126 ? c - 32 : 0;
    codes.push(v);
    sum += v * (i + 1);
  }
  const chk = sum % 103;
  const seq = [104, ...codes, chk, 106];
  let bits = "";
  for (const n of seq) bits += PAT[n] || PAT[0];
  return bits + "11";
}

export function code128Svg(text, h = 42) {
  const bits = code128Bits(text);
  const bar = 1.2;
  const pad = 8;
  let x = pad;
  const rects = [];
  for (const b of bits) {
    if (b === "1") rects.push(`<rect x="${x.toFixed(1)}" y="0" width="${bar}" height="${h}"/>`);
    x += bar;
  }
  const w = x + pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="bc" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">${rects.join("")}</svg>`;
}

function catalogMap(root) {
  const m = new Map();
  for (const p of loadCatalog(root).products || []) m.set(p.slug, p);
  return m;
}

function itemCode(it, cat) {
  const p = cat.get(it.slug);
  return str(p?.barcode || it.barcode || p?.sku || it.sku || it.slug || it.name, 40);
}

function parseIds(raw) {
  return String(raw || "")
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 80);
}

function htmlShell(title, sizeKey, inner) {
  const sz = SIZES[sizeKey] || SIZES["58x40"];
  const a4 = sizeKey === "a4";
  const slip = sizeKey === "slip";
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"/><title>${esc(title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111;background:#f3f4f6}
  .bar{position:sticky;top:0;z-index:2;display:flex;gap:8px;align-items:center;justify-content:space-between;
    padding:10px 14px;background:#111;color:#fff;font-size:13px}
  .bar b{font-weight:700}
  .bar button{border:0;background:#fff;color:#111;border-radius:999px;padding:8px 14px;font:inherit;cursor:pointer;font-weight:700}
  .wrap{padding:12px}
  .sheet{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-start}
  .lab{background:#fff;border:1px dashed #d1d5db;padding:6px 8px;display:flex;flex-direction:column;justify-content:center;gap:2px;overflow:hidden}
  .lab .brand{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:#6b7280}
  .lab .name{font-size:12px;font-weight:700;line-height:1.2;max-height:2.4em;overflow:hidden}
  .lab .meta{font-size:10px;color:#4b5563}
  .lab .code{font-family:ui-monospace,Menlo,monospace;font-size:11px;text-align:center;letter-spacing:.04em}
  .lab .bc{width:100%;height:36px;display:block}
  .sz-sm{width:50mm;height:30mm}.sz-sm .bc{height:22px}.sz-sm .name{font-size:10px}
  .sz-md{width:58mm;height:40mm}.sz-md .bc{height:28px}
  .sz-lg{width:100mm;height:150mm;padding:12px}.sz-lg .bc{height:52px}.sz-lg .name{font-size:16px}
  .sz-a4{width:90mm;height:55mm;padding:8px}
  .sz-slip{width:72mm;min-height:90mm;padding:10px;gap:6px}
  .sz-slip .bc{height:44px}
  .items{font-size:11px;margin:0;padding:0;list-style:none}
  .items li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dotted #e5e7eb;padding:3px 0}
  .tot{font-weight:800;margin-top:6px;display:flex;justify-content:space-between}
  @media print{
    body{background:#fff}
    .bar{display:none}
    .wrap{padding:0}
    .sheet{gap:0}
    .lab{border:0;border-radius:0;page-break-after:always;break-after:page}
    .lab:last-child{page-break-after:auto;break-after:auto}
    ${a4 ? `.sheet{display:grid;grid-template-columns:1fr 1fr;gap:6mm;padding:8mm}
    .lab{page-break-after:auto;break-after:auto;border:1px dashed #ccc;width:auto;height:55mm}
    @page{size:A4;margin:8mm}` : slip ? `@page{size:80mm auto;margin:3mm}` : `@page{size:${sz.page};margin:2mm}`}
  }
</style></head>
<body>
<div class="bar"><span><b>Barkod etiket</b> · yazıcı penceresi açılır</span><button type="button" onclick="window.print()">Yazdır</button></div>
<div class="wrap"><div class="sheet">${inner}</div></div>
<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),200));</script>
</body></html>`;
}

function orderCard(o, tpl, brand, cat, kind) {
  const sz = kind === "slip" ? "slip" : tpl.size;
  const cls = (SIZES[sz] || SIZES["58x40"]).cls;
  const name = o.customer?.name || "";
  const addr = [o.address?.line, o.address?.city, o.address?.zip].filter(Boolean).join(" · ");
  const phone = o.customer?.phone || "";
  const n = (o.items || []).reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const items = (o.items || [])
    .map((i) => `<li><span>${esc(String(i.qty))}× ${esc(i.name)}</span><span>${esc(money(i.price * i.qty))}</span></li>`)
    .join("");
  if (kind === "slip") {
    return `<article class="lab ${cls}">
      ${tpl.showBrand ? `<div class="brand">${esc(brand)}</div>` : ""}
      <div class="name">Sipariş #${esc(o.id)}</div>
      ${code128Svg(o.id, 44)}
      <div class="code">${esc(o.id)}</div>
      ${tpl.showName ? `<div class="meta"><b>${esc(name)}</b>${phone ? ` · ${esc(phone)}` : ""}</div>` : ""}
      ${tpl.showAddr && addr ? `<div class="meta">${esc(addr)}</div>` : ""}
      <ul class="items">${items}</ul>
      <div class="tot"><span>Toplam</span><span>${esc(money(o.total))}</span></div>
    </article>`;
  }
  return `<article class="lab ${cls}">
    ${tpl.showBrand ? `<div class="brand">${esc(brand)}</div>` : ""}
    <div class="name">#${esc(o.id)}${name ? ` · ${esc(name)}` : ""}</div>
    ${code128Svg(o.id, 36)}
    <div class="code">${esc(o.id)}</div>
    <div class="meta">${n} ürün · ${esc(money(o.total))}${o.address?.city ? ` · ${esc(o.address.city)}` : ""}</div>
  </article>`;
}

function productCard(it, tpl, brand, cat) {
  const p = cat.get(it.slug) || {};
  const code = itemCode(it, cat);
  const cls = (SIZES[tpl.size] || SIZES["58x40"]).cls;
  const price = it.price != null ? it.price : p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
  const sku = p.sku || it.sku || "";
  return `<article class="lab ${cls}">
    ${tpl.showBrand ? `<div class="brand">${esc(brand)}</div>` : ""}
    ${tpl.showName ? `<div class="name">${esc(it.name || p.name || code)}</div>` : ""}
    ${code128Svg(code, 36)}
    <div class="code">${esc(code)}</div>
    <div class="meta">${[
      tpl.showSku && sku ? `SKU ${sku}` : "",
      tpl.showQty && it.qty ? `${it.qty} adet` : "",
      tpl.showPrice && price != null ? money(price) : "",
    ].filter(Boolean).map(esc).join(" · ")}</div>
  </article>`;
}

export function renderOrderLabels(root, { ids, kind, size }) {
  const tpl = { ...loadLabelTpl(root) };
  if (SIZES[size]) tpl.size = size;
  const k = KINDS.includes(kind) ? kind : "order";
  if (k === "slip") tpl.size = "slip";
  const want = new Set(parseIds(ids));
  if (!want.size) return { error: "secim" };
  const orders = (loadOps(root).orders || []).filter((o) => want.has(o.id));
  if (!orders.length) return { error: "yok" };
  const cat = catalogMap(root);
  const brand = brandOf(root);
  const cards = [];
  for (const o of orders) {
    if (k === "items") {
      for (const it of o.items || []) {
        const copies = Math.max(1, Math.min(20, Number(it.qty) || 1));
        for (let i = 0; i < copies; i++) {
          cards.push(productCard({ ...it, qty: it.qty }, tpl, brand, cat));
        }
      }
    } else {
      cards.push(orderCard(o, tpl, brand, cat, k));
    }
  }
  if (!cards.length) return { error: "yok" };
  const title = k === "items" ? "Ürün etiketleri" : k === "slip" ? "Paket fişi" : "Sipariş barkodu";
  return { html: htmlShell(`${title} (${cards.length})`, tpl.size, cards.join("")) };
}

export function renderProductLabels(root, { slugs, qty, size }) {
  const tpl = { ...loadLabelTpl(root) };
  if (SIZES[size]) tpl.size = size;
  const list = parseIds(slugs);
  if (!list.length) return { error: "secim" };
  const cat = catalogMap(root);
  const brand = brandOf(root);
  const copies = Math.max(1, Math.min(20, Number(qty) || 1));
  const cards = [];
  for (const slug of list) {
    const p = cat.get(slug);
    if (!p) continue;
    for (let i = 0; i < copies; i++) {
      cards.push(productCard({ slug, name: p.name, price: p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price, sku: p.sku, qty: 1 }, tpl, brand, cat));
    }
  }
  if (!cards.length) return { error: "yok" };
  return { html: htmlShell(`Ürün etiketleri (${cards.length})`, tpl.size, cards.join("")) };
}

export { SIZES, KINDS };
