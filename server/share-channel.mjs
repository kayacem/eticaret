export function defaultShareFields() {
  return { product: true, price: true, stock: true };
}

export function normalizeShareFields(raw) {
  const d = defaultShareFields();
  if (!raw || typeof raw !== "object") return d;
  return {
    product: raw.product !== false,
    price: raw.price !== false,
    stock: raw.stock !== false,
  };
}

export function normalizeShareSlugs(raw) {
  if (!Array.isArray(raw)) return null;
  const seen = new Set();
  const out = [];
  for (const x of raw) {
    const s = String(x || "").trim().slice(0, 80);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= 2000) break;
  }
  return out;
}

export function isSharedSlug(cfg, slug) {
  if (!slug) return false;
  if (!Array.isArray(cfg?.shareSlugs)) return true;
  return cfg.shareSlugs.includes(slug);
}

export function sharedProducts(catalog, cfg) {
  const published = (catalog.products || []).filter((p) => p.status === "published");
  if (!Array.isArray(cfg?.shareSlugs)) return published;
  const set = new Set(cfg.shareSlugs);
  return published.filter((p) => set.has(p.slug));
}

export function sharePublic(cfg) {
  return {
    shareSlugs: Array.isArray(cfg?.shareSlugs) ? cfg.shareSlugs : null,
    shareFields: normalizeShareFields(cfg?.shareFields),
  };
}
