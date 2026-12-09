#!/usr/bin/env node
/**
 * ODD NEST katalogunu tenant data dizinine yazar. Mevcut catalog.json ezilmez.
 * Görseller kopyalanmaz; URL'ler /assets/products/... olarak kalır.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { slugify } from "./catalog.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, "..");
const SRC = path.join(ROOT, "tenants/odd/products.json");
const SEED = path.join(ROOT, "tenants/odd/catalog.json");
const CFG_SEED = path.join(ROOT, "tenants/odd/config.json");
const SHOP = process.env.SHOP_ROOT || "/var/www/odd.net.tr";

function slug(s) {
  return slugify(s);
}

const products = JSON.parse(fs.readFileSync(SRC, "utf8"));
const catMap = new Map();
const cats = [];
for (const p of products) {
  const id = slug(p.category) || p.category;
  if (catMap.has(id)) continue;
  catMap.set(id, true);
  cats.push({
    id,
    title: p.categoryName || p.category,
    image: p.images?.[0] || "",
    description: "",
    parentId: "",
    menu: true,
    sort: cats.length + 1,
    seoUrl: id,
    seoTitle: p.categoryName || p.category,
    seoDesc: "",
    ogImage: p.images?.[0] || "",
  });
}

const mapped = products.map((p, i) => {
  const dims = p.dimensions || {};
  const colors = Array.isArray(p.colorOptions) ? p.colorOptions : [];
  const variants = colors.length
    ? [
        {
          name: "Renk",
          options: colors.map((c, n) => ({
            id: slug(c.name) || `renk-${n + 1}`,
            label: c.name,
            price: 0,
            sku: "",
            stock: 0,
          })),
        },
      ]
    : [];
  const list = Number(p.originalPrice) > Number(p.price) ? Number(p.originalPrice) : Number(p.price) || 0;
  const sale = Number(p.originalPrice) > Number(p.price) ? Number(p.price) : 0;
  return {
    slug: p.slug,
    name: p.name,
    latin: p.subtitle || "",
    description: p.shortDescription || p.description || "",
    content: [p.description, p.care, p.shippingInfo].filter(Boolean).join("\n\n"),
    images: p.images || [],
    video: "",
    categoryId: slug(p.category) || p.category,
    subcategoryId: "",
    price: list,
    salePrice: sale,
    sku: p.id || "",
    barcode: "",
    stock: Math.max(0, Number(p.stockCount) || 0),
    low: 2,
    stockMode: p.inStock === false ? "out" : "in_stock",
    volume: "",
    variants,
    attrs: [
      dims.width && dims.width !== "—" ? { k: "En", v: dims.width } : null,
      dims.height && dims.height !== "—" ? { k: "Boy", v: dims.height } : null,
      dims.depth && dims.depth !== "—" ? { k: "Derinlik", v: dims.depth } : null,
      dims.weight && dims.weight !== "—" ? { k: "Ağırlık", v: dims.weight } : null,
    ].filter(Boolean),
    benefits: p.materials || [],
    method: p.care || "",
    use: p.tags || [],
    warnings: [],
    seoTitle: p.seo?.title || p.name,
    seoDesc: p.seo?.description || p.shortDescription || "",
    ogImage: p.images?.[0] || "",
    noindex: false,
    status: "published",
    featured: !!p.isFeatured,
    sort: i + 1,
    kind: "",
  };
});

const catalog = { categories: cats, products: mapped };
fs.mkdirSync(path.dirname(SEED), { recursive: true });
fs.writeFileSync(SEED, JSON.stringify(catalog, null, 2) + "\n");

fs.mkdirSync(path.join(SHOP, "data"), { recursive: true });
fs.mkdirSync(path.join(SHOP, "uploads"), { recursive: true });
const destCat = path.join(SHOP, "data", "catalog.json");
if (!fs.existsSync(destCat)) fs.copyFileSync(SEED, destCat);
const destCfg = path.join(SHOP, "config.json");
if (fs.existsSync(CFG_SEED) && !fs.existsSync(destCfg)) fs.copyFileSync(CFG_SEED, destCfg);
console.log(`odd seed ok → ${destCat} (${mapped.length} ürün, görsel kopyalanmadı)`);
