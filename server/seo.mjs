import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "./catalog.mjs";
import { loadCms } from "./cms.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));

function str(v, n = 240) {
  return String(v ?? "").trim().slice(0, n);
}

function seed() {
  return JSON.parse(fs.readFileSync(path.join(DIR, "seed-seo.json"), "utf8"));
}

export function seoPath(root) {
  return path.join(root, "data", "seo.json");
}

export function redirectsConfPath(root) {
  return path.join(root, "data", "seo-redirects.conf");
}

function normPath(p) {
  let s = String(p || "").trim();
  if (!s) return "";
  try {
    if (s.startsWith("http")) s = new URL(s).pathname;
  } catch {
    /* keep */
  }
  s = s.split("?")[0].split("#")[0];
  if (!s.startsWith("/")) s = `/${s}`;
  s = s.replace(/\/{2,}/g, "/");
  if (s.length > 1) s = s.replace(/\/$/, "");
  return s.slice(0, 180);
}

function pageOf(p, i = 0) {
  const id = str(p?.id, 40) || `p${i}`;
  return {
    id,
    path: normPath(p?.path) || "/",
    title: str(p?.title, 80),
    description: str(p?.description, 180),
    ogImage: str(p?.ogImage, 240),
  };
}

function redirOf(r, i = 0) {
  return {
    id: str(r?.id, 40) || `d${i}-${Date.now().toString(36)}`,
    from: normPath(r?.from),
    to: str(r?.to, 240),
    enabled: r?.enabled !== false,
    note: str(r?.note, 80),
  };
}

function normalize(raw = {}) {
  const d = seed();
  const include = { ...d.include, ...(raw.include || {}) };
  return {
    title: str(raw.title ?? d.title, 80) || "{page} | {brand}",
    description: str(raw.description ?? d.description, 180),
    ogImage: str(raw.ogImage ?? d.ogImage, 240),
    canonical: str(raw.canonical ?? d.canonical, 160).replace(/\/$/, ""),
    index: raw.index !== false,
    gsc: str(raw.gsc, 80),
    gscFile: str(raw.gscFile, 80).replace(/[^a-zA-Z0-9._-]/g, ""),
    gscFileBody: str(raw.gscFileBody, 400),
    robots: String(raw.robots ?? d.robots ?? "").slice(0, 4000),
    include: {
      products: include.products !== false,
      categories: include.categories !== false,
      blog: include.blog !== false,
      pages: include.pages !== false,
    },
    pages: (Array.isArray(raw.pages) ? raw.pages : d.pages).map(pageOf),
    redirects: (Array.isArray(raw.redirects) ? raw.redirects : []).map(redirOf).filter((x) => x.from && x.to),
  };
}

export function writeNginxRedirects(root) {
  const seo = loadSeo(root);
  const lines = ["# generated seo redirects — do not edit", ""];
  for (const r of seo.redirects) {
    if (!r.enabled || !r.from || r.from === "/" || r.from.startsWith("/api") || r.from.startsWith("/ps-admin")) continue;
    const to = r.to.startsWith("http") ? r.to : (normPath(r.to) || "/");
    if (to === r.from) continue;
    lines.push(`location = ${r.from} { return 301 ${to}; }`);
  }
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(redirectsConfPath(root), lines.join("\n") + "\n");
}

export function loadSeo(root) {
  const file = seoPath(root);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.join(root, "data"), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(normalize(seed()), null, 2) + "\n");
  }
  try {
    return normalize(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return normalize(seed());
  }
}

export function ensureSeo(root) {
  loadSeo(root);
  writeNginxRedirects(root);
  return seoPath(root);
}

export function saveSeo(root, body) {
  const next = normalize({ ...loadSeo(root), ...body });
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(seoPath(root), JSON.stringify(next, null, 2) + "\n");
  writeNginxRedirects(root);
  return next;
}

export function addRedirect(root, from, to, note = "") {
  const a = normPath(from);
  const b = str(to, 240);
  if (!a || !b || a === normPath(b)) return loadSeo(root);
  const seo = loadSeo(root);
  const rest = seo.redirects.filter((r) => r.from !== a);
  rest.unshift(redirOf({ from: a, to: b, enabled: true, note: note || "slug" }));
  return saveSeo(root, { ...seo, redirects: rest });
}

export function originOf(req, seo) {
  if (seo?.canonical) return seo.canonical.replace(/\/$/, "");
  const proto = String(req?.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req?.headers?.["x-forwarded-host"] || req?.headers?.host || "").split(",")[0].trim();
  if (host) return `${proto === "http" ? "http" : "https"}://${host}`;
  return "https://localhost";
}

export function absUrl(origin, p) {
  const s = String(p || "");
  if (!s) return "";
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return `${origin}${s.startsWith("/") ? s : `/${s}`}`;
}

function brandOf(root) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
    return str(cfg?.brand?.name, 40) || "BIO INTENSE";
  } catch {
    return "BIO INTENSE";
  }
}

function applyTitle(tpl, page, brand) {
  const p = str(page, 80);
  const b = str(brand, 40) || "Shop";
  if (p.includes("|")) return p;
  const t = str(tpl, 80) || "{page} | {brand}";
  const out = t.replaceAll("{page}", p || b).replaceAll("{brand}", b).replaceAll("{name}", b);
  return out.replace(/^\s*\|\s*|\s*\|\s*$/g, "").trim() || b;
}

export function publicSeo(root) {
  const seo = loadSeo(root);
  return {
    title: seo.title,
    description: seo.description,
    ogImage: seo.ogImage,
    canonical: seo.canonical,
    index: seo.index,
    gsc: seo.gsc,
    pages: seo.pages,
    redirects: seo.redirects.filter((r) => r.enabled).map((r) => ({ from: r.from, to: r.to })),
  };
}

export function resolveMeta(root, pathname, origin) {
  const seo = loadSeo(root);
  const brand = brandOf(root);
  const pathName = normPath(pathname) || "/";
  const hit = seo.redirects.find((r) => r.enabled && r.from === pathName);
  if (hit) {
    return { ...resolveMeta(root, hit.to.startsWith("http") ? new URL(hit.to).pathname : hit.to, origin), redirect: hit.to };
  }

  let title = "";
  let description = seo.description;
  let image = seo.ogImage;
  let type = "website";
  let noindex = !seo.index || pathName.startsWith("/ps-admin") || pathName === "/sepet";
  let jsonld = null;

  const page = seo.pages.find((p) => p.path === pathName);
  if (page) {
    title = page.title;
    if (page.description) description = page.description;
    if (page.ogImage) image = page.ogImage;
  }

  const cat = loadCatalog(root);
  const prod = pathName.match(/^\/urun\/([^/]+)$/);
  if (prod) {
    const p = cat.products.find((x) => x.slug === decodeURIComponent(prod[1]) && x.status === "published");
    if (p) {
      title = p.seoTitle || p.name;
      description = p.seoDesc || p.description || description;
      image = p.ogImage || p.images?.[0] || image;
      type = "product";
      noindex = noindex || !!p.noindex;
      jsonld = {
        "@context": "https://schema.org",
        "@type": "Product",
        name: p.name,
        description,
        image: absUrl(origin, image),
        sku: p.sku || p.slug,
        offers: {
          "@type": "Offer",
          priceCurrency: "TRY",
          price: p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price,
          availability: p.stockMode === "out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          url: absUrl(origin, pathName),
        },
      };
    }
  }

  const mag = pathName.match(/^\/magaza\/([^/]+)$/);
  if (mag) {
    const key = decodeURIComponent(mag[1]);
    const c = cat.categories.find((x) => x.seoUrl === key || x.id === key);
    if (c) {
      title = c.seoTitle || c.title;
      description = c.seoDesc || c.description || description;
      image = c.ogImage || c.image || image;
    }
  }

  const blog = pathName.match(/^\/blog\/([^/]+)$/);
  if (blog) {
    const cms = loadCms(root);
    const post = (cms.posts || []).find((x) => x.slug === decodeURIComponent(blog[1]) && x.published !== false);
    if (post) {
      title = post.title;
      description = post.excerpt || description;
      image = post.image || image;
      type = "article";
    }
  }

  const url = absUrl(origin, pathName === "/" ? "/" : pathName);
  return {
    title: applyTitle(seo.title, title || brand, brand),
    description,
    image: absUrl(origin, image),
    url,
    type,
    noindex,
    gsc: seo.gsc,
    jsonld,
  };
}

function xmlEsc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sitemapXml(root, origin) {
  const seo = loadSeo(root);
  const cat = loadCatalog(root);
  const cms = loadCms(root);
  const urls = [];
  const push = (loc, freq = "weekly", pri = "0.6") => {
    if (!loc) return;
    urls.push(`  <url><loc>${xmlEsc(absUrl(origin, loc))}</loc><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`);
  };
  if (seo.include.pages) {
    push("/", "daily", "1.0");
    for (const p of seo.pages) {
      if (p.path === "/") continue;
      if (p.path === "/sepet") continue;
      push(p.path, "monthly", p.path === "/magaza" ? "0.9" : "0.5");
    }
  }
  if (seo.include.categories) {
    for (const c of cat.categories) push(`/magaza/${c.seoUrl || c.id}`, "weekly", "0.7");
  }
  if (seo.include.products) {
    for (const p of cat.products.filter((x) => x.status === "published" && !x.noindex)) {
      push(`/urun/${p.slug}`, "weekly", "0.8");
    }
  }
  if (seo.include.blog) {
    push("/blog", "weekly", "0.5");
    for (const p of (cms.posts || []).filter((x) => x.published !== false)) push(`/blog/${p.slug}`, "monthly", "0.4");
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function robotsTxt(root, origin) {
  const seo = loadSeo(root);
  const map = absUrl(origin, "/sitemap.xml");
  let body = seo.robots || seed().robots;
  if (!body.includes("Sitemap:")) body += `\nSitemap: {sitemap}\n`;
  return body.replaceAll("{sitemap}", map).replace(/\n*$/, "\n");
}

export function shareHtml(root, pathname, origin) {
  const m = resolveMeta(root, pathname, origin);
  const img = m.image ? `<meta property="og:image" content="${xmlEsc(m.image)}"/>
<meta name="twitter:image" content="${xmlEsc(m.image)}"/>` : "";
  const gsc = m.gsc ? `<meta name="google-site-verification" content="${xmlEsc(m.gsc)}"/>` : "";
  const robots = m.noindex ? `<meta name="robots" content="noindex,nofollow"/>` : `<meta name="robots" content="index,follow"/>`;
  const ld = m.jsonld ? `<script type="application/ld+json">${JSON.stringify(m.jsonld)}</script>` : "";
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8"/>
<title>${xmlEsc(m.title)}</title>
<meta name="description" content="${xmlEsc(m.description)}"/>
${robots}
<link rel="canonical" href="${xmlEsc(m.url)}"/>
<meta property="og:type" content="${xmlEsc(m.type)}"/>
<meta property="og:title" content="${xmlEsc(m.title)}"/>
<meta property="og:description" content="${xmlEsc(m.description)}"/>
<meta property="og:url" content="${xmlEsc(m.url)}"/>
${img}
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${xmlEsc(m.title)}"/>
<meta name="twitter:description" content="${xmlEsc(m.description)}"/>
${gsc}
${ld}
</head>
<body><p><a href="${xmlEsc(m.url)}">${xmlEsc(m.title)}</a></p></body>
</html>`;
}

export function googleVerify(root, uri) {
  const seo = loadSeo(root);
  if (!seo.gscFile) return null;
  const name = path.basename(String(uri || ""));
  if (name !== seo.gscFile) return null;
  return seo.gscFileBody || (seo.gsc ? `google-site-verification: ${seo.gsc}` : "google-site-verification");
}

export { normPath };
