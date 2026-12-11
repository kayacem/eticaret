import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));

export function catalogPath(root) {
  return path.join(root, "data", "catalog.json");
}

export function ensureCatalog(root) {
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = catalogPath(root);
  if (!fs.existsSync(file)) {
    const seed = process.env.CATALOG_SEED || path.join(DIR, "seed-catalog.json");
    fs.copyFileSync(seed, file);
  }
  return file;
}

export function slugify(s) {
  return String(s || "")
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

function str(v, n = 400) {
  return String(v ?? "").trim().slice(0, n);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function strList(v, n = 80) {
  if (!Array.isArray(v)) return [];
  return v.map((x) => str(x, 240)).filter(Boolean).slice(0, n);
}

export function emptyCategory() {
  return {
    id: "",
    title: "",
    image: "",
    description: "",
    parentId: "",
    menu: true,
    sort: 0,
    seoUrl: "",
    seoTitle: "",
    seoDesc: "",
    ogImage: "",
  };
}

export function emptyProduct() {
  return {
    slug: "",
    name: "",
    latin: "",
    description: "",
    content: "",
    images: [],
    video: "",
    categoryId: "",
    subcategoryId: "",
    price: 0,
    salePrice: 0,
    sku: "",
    barcode: "",
    stock: 0,
    low: 8,
    stockMode: "in_stock",
    volume: "",
    variants: [],
    attrs: [],
    benefits: [],
    method: "",
    use: [],
    warnings: [],
    seoTitle: "",
    seoDesc: "",
    ogImage: "",
    noindex: false,
    status: "draft",
    featured: false,
    sort: 0,
    kind: "",
    sourceUrl: "",
    sourceMarket: "",
  };
}

export function normalizeCategory(c, i = 0) {
  const base = emptyCategory();
  const title = str(c?.title, 80);
  const id = slugify(c?.id || c?.seoUrl || title) || `kat-${i + 1}`;
  return {
    ...base,
    ...c,
    id,
    title: title || id,
    image: str(c?.image, 240),
    description: str(c?.description, 400),
    parentId: str(c?.parentId, 64),
    menu: c?.menu !== false,
    sort: num(c?.sort) || i + 1,
    seoUrl: slugify(c?.seoUrl || id),
    seoTitle: str(c?.seoTitle || title, 80),
    seoDesc: str(c?.seoDesc, 180),
    ogImage: str(c?.ogImage, 240),
  };
}

function normalizeOption(o, i) {
  return {
    id: slugify(o?.id || o?.label) || `opt-${i + 1}`,
    label: str(o?.label, 60) || "Seçenek",
    price: Math.max(0, num(o?.price)),
    sku: str(o?.sku, 40),
    stock: Math.max(0, Math.round(num(o?.stock))),
  };
}

function normalizeVariant(v, i) {
  const options = Array.isArray(v?.options) ? v.options.map(normalizeOption) : [];
  return {
    name: str(v?.name, 40) || `Varyant ${i + 1}`,
    options,
  };
}

export function normalizeProduct(p, i = 0) {
  const base = emptyProduct();
  const name = str(p?.name, 120);
  const slug = slugify(p?.slug || name) || `urun-${i + 1}`;
  const images = strList(p?.images, 12);
  const status = p?.status === "draft" ? "draft" : "published";
  const variants = Array.isArray(p?.variants) ? p.variants.map(normalizeVariant).slice(0, 8) : [];
  const attrs = Array.isArray(p?.attrs)
    ? p.attrs
        .map((a) => ({ k: str(a?.k, 40), v: str(a?.v, 80) }))
        .filter((a) => a.k)
        .slice(0, 24)
    : [];
  return {
    ...base,
    ...p,
    slug,
    name: name || slug,
    latin: str(p?.latin, 80),
    description: str(p?.description, 800),
    content: str(p?.content, 4000),
    images,
    video: str(p?.video, 240),
    categoryId: str(p?.categoryId, 64),
    subcategoryId: str(p?.subcategoryId, 64),
    price: Math.max(0, num(p?.price)),
    salePrice: Math.max(0, num(p?.salePrice)),
    sku: str(p?.sku, 40),
    barcode: str(p?.barcode, 40),
    stock: Math.max(0, Math.round(num(p?.stock))),
    low: Math.max(0, Math.round(num(p?.low ?? 8))),
    stockMode: p?.stockMode === "out" || p?.stockMode === "preorder" ? p.stockMode : "in_stock",
    volume: str(p?.volume, 40),
    variants,
    attrs,
    benefits: strList(p?.benefits, 20),
    method: str(p?.method, 400),
    use: strList(p?.use, 20),
    warnings: strList(p?.warnings, 12),
    seoTitle: str(p?.seoTitle || name, 80),
    seoDesc: str(p?.seoDesc || p?.description, 180),
    ogImage: str(p?.ogImage, 240),
    noindex: !!p?.noindex,
    status,
    featured: !!p?.featured,
    sort: num(p?.sort) || i + 1,
    kind: str(p?.kind || p?.categoryId, 32),
    sourceUrl: str(p?.sourceUrl, 300),
    sourceMarket: str(p?.sourceMarket, 24),
  };
}

export function loadCatalog(root) {
  const file = ensureCatalog(root);
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const categories = (raw.categories || []).map(normalizeCategory);
    const products = (raw.products || []).map(normalizeProduct);
    return { categories, products };
  } catch {
    return { categories: [], products: [] };
  }
}

export function saveCatalog(root, catalog) {
  const file = ensureCatalog(root);
  const categories = (catalog.categories || []).map(normalizeCategory);
  const products = (catalog.products || []).map(normalizeProduct);
  fs.writeFileSync(file, JSON.stringify({ categories, products }, null, 2) + "\n");
  return { categories, products };
}

export function publicCatalog(catalog) {
  const products = catalog.products
    .filter((p) => p.status === "published")
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "tr"));
  const categories = [...catalog.categories].sort((a, b) => a.sort - b.sort);
  return { categories, products };
}

export function uniqueSlug(catalog, slug, except) {
  let s = slugify(slug) || "urun";
  if (!catalog.products.some((p) => p.slug === s && p.slug !== except)) return s;
  let i = 2;
  while (catalog.products.some((p) => p.slug === `${s}-${i}` && p.slug !== except)) i += 1;
  return `${s}-${i}`;
}

export function uniqueCatId(catalog, id, except) {
  let s = slugify(id) || "kategori";
  if (!catalog.categories.some((c) => c.id === s && c.id !== except)) return s;
  let i = 2;
  while (catalog.categories.some((c) => c.id === `${s}-${i}` && c.id !== except)) i += 1;
  return `${s}-${i}`;
}

export function upsertProduct(root, body, oldSlug) {
  const catalog = loadCatalog(root);
  const prev = catalog.products.find((p) => p.slug === (oldSlug || body.slug));
  const draft = normalizeProduct({ ...prev, ...body, slug: body.slug || prev?.slug || body.name });
  if (!draft.name) return { error: "name" };
  const except = oldSlug || prev?.slug;
  draft.slug = uniqueSlug(catalog, draft.slug, except);
  catalog.products = catalog.products.filter((p) => p.slug !== except);
  catalog.products.push(draft);
  catalog.products.sort((a, b) => a.sort - b.sort);
  saveCatalog(root, catalog);
  return { product: draft };
}

export function patchProduct(root, slug, patch) {
  const catalog = loadCatalog(root);
  const i = catalog.products.findIndex((p) => p.slug === slug);
  if (i < 0) return null;
  catalog.products[i] = normalizeProduct({ ...catalog.products[i], ...patch, slug });
  saveCatalog(root, catalog);
  return catalog.products[i];
}

export function deleteProduct(root, slug) {
  const catalog = loadCatalog(root);
  const n = catalog.products.length;
  catalog.products = catalog.products.filter((p) => p.slug !== slug);
  if (catalog.products.length === n) return false;
  saveCatalog(root, catalog);
  return true;
}

export function upsertCategory(root, body, oldId) {
  const catalog = loadCatalog(root);
  const prev = catalog.categories.find((c) => c.id === (oldId || body.id));
  const draft = normalizeCategory({ ...prev, ...body, id: body.id || prev?.id || body.title });
  if (!draft.title) return { error: "title" };
  if (draft.parentId === draft.id) draft.parentId = "";
  const except = oldId || prev?.id;
  draft.id = uniqueCatId(catalog, draft.id, except);
  if (!draft.seoUrl) draft.seoUrl = draft.id;
  catalog.categories = catalog.categories.filter((c) => c.id !== except);
  catalog.categories.push(draft);
  if (except && except !== draft.id) {
    for (const p of catalog.products) {
      if (p.categoryId === except) p.categoryId = draft.id;
      if (p.subcategoryId === except) p.subcategoryId = draft.id;
    }
    for (const c of catalog.categories) {
      if (c.parentId === except) c.parentId = draft.id;
    }
  }
  catalog.categories.sort((a, b) => a.sort - b.sort);
  saveCatalog(root, catalog);
  return { category: draft };
}

export function deleteCategory(root, id) {
  const catalog = loadCatalog(root);
  if (catalog.products.some((p) => p.categoryId === id || p.subcategoryId === id)) {
    return { error: "in-use" };
  }
  if (catalog.categories.some((c) => c.parentId === id)) {
    return { error: "children" };
  }
  const n = catalog.categories.length;
  catalog.categories = catalog.categories.filter((c) => c.id !== id);
  if (catalog.categories.length === n) return { error: "missing" };
  saveCatalog(root, catalog);
  return { ok: true };
}

export function inventoryFromCatalog(catalog) {
  return catalog.products.map((p) => ({
    slug: p.slug,
    name: p.name,
    stock: p.stock,
    low: p.low,
    image: p.images[0] || "",
    price: p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price,
    status: p.status,
  }));
}
