import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "./catalog.mjs";
import { loadCms } from "./cms.mjs";
import { publicReviews } from "./reviews.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));

function str(v, n = 240) {
  return String(v ?? "").trim().slice(0, n);
}

function emptySeed() {
  return process.env.SEED_MODE === "empty";
}

function seed() {
  return JSON.parse(fs.readFileSync(path.join(DIR, "seed-seo.json"), "utf8"));
}

function blankSeo() {
  const origin = String(process.env.SHOP_ORIGIN || "").replace(/\/$/, "");
  return {
    title: "{page} | {brand}",
    description: "",
    ogImage: "",
    canonical: origin,
    index: true,
    gsc: "",
    gscFile: "",
    gscFileBody: "",
    robots: "User-agent: *\nAllow: /\nDisallow: /ps-admin\nDisallow: /sepet\nDisallow: /api/\n\nSitemap: {sitemap}\n",
    include: { products: true, categories: true, blog: true, pages: true },
    pages: [],
    redirects: [],
  };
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

function mergePages(rawPages, seedPages) {
  const seedList = (Array.isArray(seedPages) ? seedPages : []).map(pageOf);
  const raw = Array.isArray(rawPages) ? rawPages.map(pageOf) : [];
  const byPath = new Map(seedList.map((p) => [p.path, p]));
  for (const p of raw) {
    const prev = byPath.get(p.path) || {};
    byPath.set(p.path, { ...prev, ...p, id: p.id || prev.id });
  }
  return [...byPath.values()];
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
  const d = emptySeed() ? blankSeo() : seed();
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
    pages: Array.isArray(raw.pages) ? raw.pages.map(pageOf) : (d.pages || []).map(pageOf),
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
    fs.writeFileSync(file, JSON.stringify(normalize(emptySeed() ? blankSeo() : seed()), null, 2) + "\n");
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

function cfgOf(root) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8")) || {};
  } catch {
    return {};
  }
}

function brandOf(root) {
  return str(cfgOf(root)?.brand?.name, 40) || "Mağaza";
}

function applyTitle(tpl, page, brand) {
  const p = str(page, 80);
  const b = str(brand, 40) || "Shop";
  if (p.includes("|")) return p;
  const t = str(tpl, 80) || "{page} | {brand}";
  const out = t.replaceAll("{page}", p || b).replaceAll("{brand}", b).replaceAll("{name}", b);
  return out.replace(/^\s*\|\s*|\s*\|\s*$/g, "").trim() || b;
}

const PRIVATE = new Set(["/sepet", "/favoriler", "/siparis-takip", "/iade", "/giris", "/uye-ol", "/hesap", "/hesap/aktivasyon", "/sifre-sifirla"]);

function sellPrice(p) {
  const price = Number(p?.price) || 0;
  const sale = Number(p?.salePrice) || 0;
  return sale > 0 && sale < price ? sale : price;
}

function orgNode(root, origin) {
  const cfg = cfgOf(root);
  const shop = cfg.shop || {};
  const inv = shop.invoice || {};
  const contact = shop.contact || {};
  const brand = cfg.brand || {};
  const name = str(brand.name, 40) || "Mağaza";
  const rawPhone = String(contact.phone || brand.whatsapp || "").replace(/\s/g, "");
  const tel = rawPhone.startsWith("0") ? `+9${rawPhone}` : rawPhone.startsWith("90") ? `+${rawPhone}` : rawPhone;
  const logo = absUrl(origin, shop.logo || shop.favicon || "/images/logo-mark.jpg");
  const node = {
    "@type": ["Organization", "OnlineStore"],
    "@id": `${origin}/#org`,
    name,
    url: origin,
    logo,
    image: logo,
    email: contact.email || brand.email || "",
  };
  if (tel) node.telephone = tel;
  const addr = String(contact.address || inv.address || "").replace(/\n+/g, ", ");
  if (addr) {
    node.address = {
      "@type": "PostalAddress",
      streetAddress: addr,
      addressLocality: inv.city || "Bursa",
      addressRegion: "Bursa",
      addressCountry: "TR",
    };
  }
  if (inv.taxNo) node.vatID = String(inv.taxNo);
  if (inv.title) node.legalName = inv.title;
  const same = Object.values(shop.social || {}).filter(Boolean);
  if (same.length) node.sameAs = same;
  return node;
}

function websiteNode(origin, brand) {
  return {
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    url: origin,
    name: brand,
    inLanguage: "tr-TR",
    publisher: { "@id": `${origin}/#org` },
  };
}

function crumbsOf(origin, list) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: list.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absUrl(origin, c.path),
    })),
  };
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
  let noindex = !seo.index || pathName.startsWith("/ps-admin") || PRIVATE.has(pathName);
  let h1 = brand;
  let text = description;
  let crumbs = [{ name: "Ana sayfa", path: "/" }];
  const images = [];
  const items = [];
  const faqs = [];
  const jsonld = [];

  const page = seo.pages.find((p) => p.path === pathName);
  if (page) {
    title = page.title;
    if (page.description) description = page.description;
    if (page.ogImage) image = page.ogImage;
    h1 = page.title || h1;
    text = page.description || text;
  }

  const cat = loadCatalog(root);
  const cms = loadCms(root);
  const published = cat.products.filter((x) => x.status === "published" && !x.noindex);

  const prod = pathName.match(/^\/urun\/([^/]+)$/) || pathName.match(/^\/product\/([^/]+)$/);
  if (prod) {
    const p = cat.products.find((x) => x.slug === decodeURIComponent(prod[1]) && x.status === "published");
    if (p) {
      title = p.seoTitle || p.name;
      if (p.volume && !String(title).toLocaleLowerCase("tr").includes(String(p.volume).toLocaleLowerCase("tr"))) {
        title = `${title} ${p.volume}`;
      }
      description = p.seoDesc || p.description || description;
      image = p.ogImage || p.images?.[0] || image;
      type = "product";
      noindex = noindex || !!p.noindex;
      h1 = p.name;
      text = p.description || p.seoDesc || description;
      const c = cat.categories.find((x) => x.id === p.subcategoryId || x.id === p.categoryId);
      crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "Mağaza", path: "/magaza" }];
      if (c) crumbs.push({ name: c.title, path: `/magaza/${c.seoUrl || c.id}` });
      crumbs.push({ name: p.name, path: pathName });
      for (const src of p.images || []) if (src) images.push(absUrl(origin, src));
      const rating = publicReviews(root, p.slug);
      const offer = {
        "@type": "Offer",
        url: absUrl(origin, `/urun/${p.slug}`),
        priceCurrency: "TRY",
        price: sellPrice(p),
        availability: p.stockMode === "out" ? "https://schema.org/OutOfStock" : p.stockMode === "preorder" ? "https://schema.org/PreOrder" : "https://schema.org/InStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@id": `${origin}/#org` },
      };
      const node = {
        "@type": "Product",
        "@id": absUrl(origin, `/urun/${p.slug}#product`),
        name: p.name,
        description,
        image: images.length ? images : absUrl(origin, image),
        sku: p.sku || p.slug,
        brand: { "@type": "Brand", name: brand },
        url: absUrl(origin, `/urun/${p.slug}`),
        offers: offer,
      };
      if (p.barcode && /^\d{8,14}$/.test(p.barcode)) node.gtin13 = p.barcode.length === 13 ? p.barcode : undefined;
      if (p.barcode && p.barcode.length >= 8) node.mpn = p.barcode;
      if (p.latin) node.alternateName = p.latin;
      if (rating.count > 0) {
        node.aggregateRating = {
          "@type": "AggregateRating",
          ratingValue: rating.avg,
          reviewCount: rating.count,
          bestRating: 5,
          worstRating: 1,
        };
      }
      jsonld.push(node);
    } else {
      noindex = true;
      title = "Ürün bulunamadı";
      h1 = "Ürün bulunamadı";
    }
  }

  const mag = pathName.match(/^\/magaza\/([^/]+)$/);
  if (pathName === "/magaza" || mag) {
    let c = null;
    if (mag) {
      const key = decodeURIComponent(mag[1]);
      c = cat.categories.find((x) => x.seoUrl === key || x.id === key);
      if (c) {
        title = c.seoTitle || c.title;
        description = c.seoDesc || c.description || description;
        image = c.ogImage || c.image || image;
        h1 = c.title;
        text = c.seoDesc || c.description || description;
        crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "Mağaza", path: "/magaza" }, { name: c.title, path: pathName }];
      }
    } else {
      crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "Mağaza", path: "/magaza" }];
      h1 = title || "Mağaza";
    }
    const list = published.filter((p) => {
      if (!c) return true;
      return p.categoryId === c.id || p.subcategoryId === c.id || p.kind === c.id;
    });
    for (const p of list.slice(0, 80)) {
      items.push({
        name: p.name,
        url: absUrl(origin, `/urun/${p.slug}`),
        image: absUrl(origin, p.images?.[0] || ""),
        price: sellPrice(p),
      });
    }
    if (items.length) {
      jsonld.push({
        "@type": "ItemList",
        name: h1,
        numberOfItems: items.length,
        itemListElement: items.map((it, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: it.url,
          name: it.name,
        })),
      });
    }
    if (c && !c.seoDesc && !description) noindex = noindex;
  }

  const blog = pathName.match(/^\/blog\/([^/]+)$/);
  if (blog) {
    const post = (cms.posts || []).find((x) => x.slug === decodeURIComponent(blog[1]) && x.published !== false);
    if (post) {
      title = post.title;
      description = post.excerpt || description;
      image = post.image || image;
      type = "article";
      h1 = post.title;
      text = post.excerpt || post.body?.slice(0, 400) || description;
      crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title, path: pathName }];
      jsonld.push({
        "@type": "Article",
        headline: post.title,
        description,
        image: absUrl(origin, image),
        datePublished: post.at,
        author: { "@id": `${origin}/#org` },
        publisher: { "@id": `${origin}/#org` },
        mainEntityOfPage: absUrl(origin, pathName),
      });
    } else noindex = true;
  }

  if (pathName === "/sss") {
    crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "SSS", path: "/sss" }];
    for (const x of cms.faq || []) {
      if (x.q && x.a) faqs.push({ q: x.q, a: x.a });
    }
    if (faqs.length) {
      jsonld.push({
        "@type": "FAQPage",
        mainEntity: faqs.map((x) => ({
          "@type": "Question",
          name: x.q,
          acceptedAnswer: { "@type": "Answer", text: x.a },
        })),
      });
    }
  }

  if (pathName === "/blog") {
    crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "Blog", path: "/blog" }];
    h1 = title || "Blog";
    for (const post of (cms.posts || []).filter((x) => x.published !== false).slice(0, 40)) {
      items.push({ name: post.title, url: absUrl(origin, `/blog/${post.slug}`), image: absUrl(origin, post.image || "") });
    }
  }

  if (pathName === "/") {
    h1 = title || brand;
    text = description;
    crumbs = [{ name: "Ana sayfa", path: "/" }];
    for (const p of published.filter((x) => x.featured).slice(0, 8)) {
      items.push({ name: p.name, url: absUrl(origin, `/urun/${p.slug}`), image: absUrl(origin, p.images?.[0] || ""), price: sellPrice(p) });
    }
    if (!items.length) {
      for (const p of published.slice(0, 8)) {
        items.push({ name: p.name, url: absUrl(origin, `/urun/${p.slug}`), image: absUrl(origin, p.images?.[0] || ""), price: sellPrice(p) });
      }
    }
  }

  if (pathName === "/kurumsal") {
    crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "Kurumsal", path: "/kurumsal" }];
    h1 = cms.about?.title || title || "Kurumsal";
    text = cms.about?.body || description;
  }
  if (pathName === "/iletisim") {
    crumbs = [{ name: "Ana sayfa", path: "/" }, { name: "İletişim", path: "/iletisim" }];
    jsonld.push({
      "@type": "ContactPage",
      name: title || "İletişim",
      url: absUrl(origin, "/iletisim"),
      mainEntity: { "@id": `${origin}/#org` },
    });
  }

  if (pathName !== "/" && crumbs.length === 1 && page) {
    crumbs = [{ name: "Ana sayfa", path: "/" }, { name: page.title || pathName, path: pathName }];
  }

  const url = absUrl(origin, pathName === "/" ? "/" : pathName);
  const img = absUrl(origin, image);
  if (img && !images.includes(img)) images.unshift(img);

  jsonld.unshift(orgNode(root, origin), websiteNode(origin, brand), crumbsOf(origin, crumbs));

  return {
    title: applyTitle(seo.title, title || brand, brand),
    description,
    image: img,
    images,
    url,
    type,
    noindex,
    gsc: seo.gsc,
    jsonld,
    h1,
    text,
    crumbs,
    items,
    faqs,
    brand,
    locale: "tr_TR",
  };
}

function xmlEsc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fileDay(file) {
  try {
    return fs.statSync(file).mtime.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function sitemapXml(root, origin) {
  const seo = loadSeo(root);
  const cat = loadCatalog(root);
  const cms = loadCms(root);
  const day = fileDay(path.join(root, "data", "catalog.json"));
  const cmsDay = fileDay(path.join(root, "data", "cms.json"));
  const urls = [];
  const push = (loc, freq = "weekly", pri = "0.6", lastmod = day, imgs = []) => {
    if (!loc || PRIVATE.has(loc) || loc.startsWith("/ps-admin")) return;
    const locAbs = xmlEsc(absUrl(origin, loc));
    const imgXml = imgs.filter(Boolean).slice(0, 8).map((src) => {
      const href = absUrl(origin, src.src || src);
      const title = src.title ? `<image:title>${xmlEsc(src.title)}</image:title>` : "";
      return `    <image:image><image:loc>${xmlEsc(href)}</image:loc>${title}</image:image>`;
    }).join("\n");
    urls.push(`  <url>\n    <loc>${locAbs}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${pri}</priority>${imgXml ? `\n${imgXml}` : ""}\n  </url>`);
  };
  if (seo.include.pages) {
    push("/", "daily", "1.0", day);
    for (const p of seo.pages) {
      if (p.path === "/") continue;
      push(p.path, p.path === "/magaza" ? "daily" : "monthly", p.path === "/magaza" ? "0.9" : "0.5", cmsDay);
    }
  }
  if (seo.include.categories) {
    for (const c of cat.categories) push(`/magaza/${c.seoUrl || c.id}`, "weekly", "0.7", day, c.image ? [{ src: c.image, title: c.title }] : []);
  }
  if (seo.include.products) {
    for (const p of cat.products.filter((x) => x.status === "published" && !x.noindex)) {
      const imgs = (p.images || []).map((src) => ({ src, title: p.name }));
      push(`/urun/${p.slug}`, "weekly", "0.8", day, imgs);
    }
  }
  if (seo.include.blog) {
    push("/blog", "weekly", "0.5", cmsDay);
    for (const p of (cms.posts || []).filter((x) => x.published !== false)) {
      push(`/blog/${p.slug}`, "monthly", "0.4", p.at || cmsDay, p.image ? [{ src: p.image, title: p.title }] : []);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join("\n")}\n</urlset>\n`;
}

export function robotsTxt(root, origin) {
  const seo = loadSeo(root);
  const map = absUrl(origin, "/sitemap.xml");
  let body = seo.robots || seed().robots;
  if (!body.includes("Sitemap:")) body += `\nSitemap: {sitemap}\n`;
  return body.replaceAll("{sitemap}", map).replace(/\n*$/, "\n");
}

function jsonLdTag(graph) {
  if (!Array.isArray(graph) || !graph.length) return "";
  const payload = { "@context": "https://schema.org", "@graph": graph };
  return `<script type="application/ld+json">${JSON.stringify(payload).replace(/</g, "\\u003c")}</script>`;
}

function snapshotBody(m) {
  const nav = [
    ["Ana sayfa", "/"],
    ["Mağaza", "/magaza"],
    ["Kurumsal", "/kurumsal"],
    ["İletişim", "/iletisim"],
    ["SSS", "/sss"],
  ];
  const crumbHtml = (m.crumbs || []).map((c, i) => {
    const href = c.path === "/" ? "/" : c.path;
    return i < m.crumbs.length - 1 ? `<a href="${xmlEsc(href)}">${xmlEsc(c.name)}</a>` : `<span>${xmlEsc(c.name)}</span>`;
  }).join(" / ");
  const imgs = (m.images || []).slice(0, 4).map((src) => `<img src="${xmlEsc(src)}" alt="${xmlEsc(m.h1)}" width="600" height="600"/>`).join("");
  const list = (m.items || []).map((it) => `<li><a href="${xmlEsc(it.url)}">${xmlEsc(it.name)}</a>${it.price ? ` — ${it.price} ₺` : ""}</li>`).join("");
  const faq = (m.faqs || []).map((x) => `<h2>${xmlEsc(x.q)}</h2><p>${xmlEsc(x.a)}</p>`).join("");
  return `<header>
<a href="/">${xmlEsc(m.brand || "Mağaza")}</a>
<nav>${nav.map(([n, h]) => `<a href="${h}">${n}</a>`).join(" ")}</nav>
</header>
<main>
<nav aria-label="breadcrumb">${crumbHtml}</nav>
<h1>${xmlEsc(m.h1 || m.title)}</h1>
${imgs}
<p>${xmlEsc(m.text || m.description || "")}</p>
${list ? `<ul>${list}</ul>` : ""}
${faq}
<p><a href="${xmlEsc(m.url)}">${xmlEsc(m.title)}</a></p>
</main>
<footer>
<a href="/teslimat">Teslimat</a>
<a href="/iade-iptal">İade</a>
<a href="/gizlilik">Gizlilik</a>
<a href="/kvkk">KVKK</a>
</footer>`;
}

export function shareHtml(root, pathname, origin) {
  const m = resolveMeta(root, pathname, origin);
  const img = m.image ? `<meta property="og:image" content="${xmlEsc(m.image)}"/>
<meta property="og:image:alt" content="${xmlEsc(m.h1 || m.title)}"/>
<meta name="twitter:image" content="${xmlEsc(m.image)}"/>` : "";
  const gsc = m.gsc ? `<meta name="google-site-verification" content="${xmlEsc(m.gsc)}"/>` : "";
  const robots = m.noindex ? `<meta name="robots" content="noindex,nofollow"/>` : `<meta name="robots" content="index,follow"/>`;
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${xmlEsc(m.title)}</title>
<meta name="description" content="${xmlEsc(m.description)}"/>
${robots}
<link rel="canonical" href="${xmlEsc(m.url)}"/>
<meta property="og:locale" content="tr_TR"/>
<meta property="og:site_name" content="${xmlEsc(m.brand || "")}"/>
<meta property="og:type" content="${xmlEsc(m.type === "product" ? "product" : m.type === "article" ? "article" : "website")}"/>
<meta property="og:title" content="${xmlEsc(m.title)}"/>
<meta property="og:description" content="${xmlEsc(m.description)}"/>
<meta property="og:url" content="${xmlEsc(m.url)}"/>
${img}
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${xmlEsc(m.title)}"/>
<meta name="twitter:description" content="${xmlEsc(m.description)}"/>
${gsc}
${jsonLdTag(m.jsonld)}
</head>
<body>
${snapshotBody(m)}
</body>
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
