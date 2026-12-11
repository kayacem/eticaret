import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { upsertProduct } from "./catalog.mjs";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const CHROME =
  process.env.PLAYWRIGHT_CHROME ||
  "/root/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome";
const PW_MODULE =
  process.env.PLAYWRIGHT_MODULE ||
  "/root/projects/deadella.com.tr/app/node_modules/playwright/index.js";

const GENERIC_TITLE = /trend yolu|hepsiburada|select your country|welcome to trendyol|gizlilik tercihi/i;

function headers(referer) {
  return {
    "User-Agent": UA,
    Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
    "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
    Referer: referer || "https://www.google.com/",
  };
}

function isPrivateHost(host) {
  const h = String(host || "").replace(/^\[|\]$/g, "").toLowerCase();
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return true;
  if (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = m.slice(1).map(Number);
  if (a.some((n) => n > 255)) return true;
  if (a[0] === 10 || a[0] === 127 || a[0] === 0 || a[0] === 169) return true;
  if (a[0] === 192 && a[1] === 168) return true;
  if (a[0] === 172 && a[1] >= 16 && a[1] <= 31) return true;
  if (a[0] === 100 && a[1] >= 64 && a[1] <= 127) return true;
  return false;
}

export function isPublicHttpUrl(raw) {
  let u;
  try {
    u = raw instanceof URL ? raw : new URL(String(raw));
  } catch {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  if (isPrivateHost(u.hostname)) return false;
  return true;
}

export function parseMarketUrl(raw) {
  const text = String(raw || "").trim();
  if (!text) return { error: "Link yapıştırın" };
  let url;
  try {
    url = new URL(text.startsWith("http") ? text : `https://${text}`);
  } catch {
    return { error: "Geçerli bir link değil" };
  }
  if (!isPublicHttpUrl(url)) return { error: "Bu adrese bağlanılamaz" };
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  if (host.endsWith("trendyol.com") || host.endsWith("trendyol.com.tr")) {
    const id = url.pathname.match(/-p-(\d+)/)?.[1] || url.searchParams.get("contentId");
    if (!id) return { error: "Trendyol ürün linkinde -p- numarası yok" };
    return { market: "trendyol", id, host, url: url.toString() };
  }
  if (host.endsWith("hepsiburada.com") || host.endsWith("hepsiburada.com.tr")) {
    const id = url.pathname.match(/-p-(HB[A-Z0-9]+)/i)?.[1];
    if (!id) return { error: "Hepsiburada ürün linkinde -p-HBV… kodu yok" };
    return { market: "hepsiburada", id, host, url: url.toString() };
  }
  return { market: "web", id: host.replace(/[^a-z0-9]+/g, "-").slice(0, 40), host, url: url.toString() };
}

function parsePrice(text) {
  const m = String(text || "").match(/(\d{1,3}(?:\.\d{3})*|\d+)(?:[.,](\d{1,2}))?\s*(?:TL|₺)/i);
  if (!m) return 0;
  const whole = m[1].replace(/\./g, "");
  const frac = (m[2] || "00").padEnd(2, "0").slice(0, 2);
  const n = Number(`${whole}.${frac}`);
  return Number.isFinite(n) ? n : 0;
}

function cleanName(s) {
  return String(s || "")
    .replace(/\s+[-|]\s*Fiyatı.*$/i, "")
    .replace(/\s+Fiyatı$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function stripHtml(s) {
  return String(s || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function uniq(list) {
  const seen = new Set();
  const out = [];
  for (const x of list) {
    const v = String(x || "").trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

function tyImage(url) {
  let u = String(url || "");
  if (!u) return "";
  if (u.startsWith("//")) u = "https:" + u;
  if (u.startsWith("/")) u = "https://cdn.dsmcdn.com" + u;
  u = u.replace(/\/mnresize\/\d+\/\d+\//, "/");
  if (/cdn\.dsmcdn\.com/.test(u) && !/_org_zoom\./.test(u)) {
    u = u.replace(/\/(\d+)_(mn|rq)\./, "/$1_org_zoom.");
  }
  return u;
}

async function fetchBuf(url, referer) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 20000);
  try {
    const res = await fetch(url, { headers: headers(referer), redirect: "follow", signal: ac.signal });
    if (!res.ok) throw new Error(String(res.status));
    return Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(t);
  }
}

async function fetchText(url, referer) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 25000);
  try {
    const res = await fetch(url, { headers: headers(referer), redirect: "follow", signal: ac.signal });
    if (!res.ok) throw new Error(String(res.status));
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

async function jina(url) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 35000);
  try {
    const res = await fetch("https://r.jina.ai/" + url, {
      headers: { Accept: "application/json", "X-Timeout": "30" },
      signal: ac.signal,
    });
    if (!res.ok) throw new Error("okuma " + res.status);
    const body = await res.json();
    return body.data || body;
  } finally {
    clearTimeout(t);
  }
}

function marketLabel(parsed) {
  if (parsed.market === "trendyol") return "Trendyol";
  if (parsed.market === "hepsiburada") return "Hepsiburada";
  return parsed.host || "Web";
}

function draftFromMeta(parsed, meta) {
  const name = cleanName(meta.name || meta.title || "");
  const description = stripHtml(meta.description || "").slice(0, 800);
  const content = stripHtml(meta.content || meta.description || "").slice(0, 4000);
  const price = Number(meta.price) || 0;
  const salePrice = Number(meta.salePrice) || 0;
  const sku = parsed.market === "trendyol" ? `TY-${parsed.id}` : parsed.market === "hepsiburada" ? parsed.id : "";
  return {
    name,
    description,
    content,
    price: salePrice && salePrice < price ? price : price || salePrice,
    salePrice: salePrice && salePrice < price ? salePrice : 0,
    sku,
    barcode: parsed.market === "web" ? "" : parsed.id,
    images: uniq(meta.images || []).slice(0, 8),
    seoTitle: name.slice(0, 60),
    seoDesc: description.slice(0, 160),
    ogImage: "",
    sourceUrl: parsed.url,
    sourceMarket: parsed.market,
    status: "draft",
    stock: 0,
    stockMode: "in_stock",
    attrs: [
      { k: "Kaynak", v: marketLabel(parsed) },
      { k: "Ürün linki", v: parsed.url },
    ],
  };
}

async function saveImages(root, urls, referer) {
  fs.mkdirSync(path.join(root, "uploads"), { recursive: true });
  const saved = [];
  for (let i = 0; i < urls.length && saved.length < 8; i++) {
    const src = urls[i];
    try {
      const buf = await fetchBuf(src, referer);
      if (buf.length < 4000 || buf.length > 6 * 1024 * 1024) continue;
      const lower = src.toLowerCase();
      if (/\.png(?:$|\?)/.test(lower) && !/product\/media|productimages/.test(lower)) continue;
      const ext = lower.includes(".webp") ? "webp" : lower.includes(".png") ? "png" : "jpg";
      const name = `urun-mp-${Date.now()}-${saved.length}.${ext}`;
      fs.writeFileSync(path.join(root, "uploads", name), buf);
      saved.push(`/uploads/${name}`);
    } catch {
      /* skip broken remote image */
    }
  }
  return saved;
}

function imagesFromMarkdown(md) {
  const out = [];
  const re = /https:\/\/productimages\.hepsiburada\.net\/[^\s)"']+/gi;
  let m;
  while ((m = re.exec(md || ""))) {
    let u = m[0].replace(/\/\d+-\d+\//, "/1000-1000/");
    out.push(u);
  }
  const ty = /https:\/\/cdn\.dsmcdn\.com\/[^\s)"']+/gi;
  while ((m = ty.exec(md || ""))) {
    if (/logo|favicon|svg|pixel|banner/i.test(m[0])) continue;
    out.push(tyImage(m[0]));
  }
  return uniq(out);
}

async function importHepsiburada(parsed) {
  const data = await jina(parsed.url);
  const title = cleanName(data.title || "");
  if (!title || GENERIC_TITLE.test(title)) throw new Error("Hepsiburada ürünü okunamadı");
  const md = String(data.content || "");
  const desc = String(data.description || "").replace(/\s+Hepsiburada.*$/i, "").trim();
  const images = imagesFromMarkdown(md);
  const price = parsePrice(md) || parsePrice(desc);
  return {
    name: title,
    description: desc.slice(0, 800),
    content: desc.slice(0, 4000),
    price,
    images,
  };
}

async function importTrendyolDirect(parsed) {
  const api = `https://public.trendyol.com/discovery-web-productgw-service/api/productDetail/${parsed.id}?storefrontId=1&culture=tr-TR`;
  const text = await fetchText(api, "https://www.trendyol.com/");
  const json = JSON.parse(text);
  const r = json.result;
  if (!r?.name) throw new Error("api boş");
  const images = uniq((r.images || []).map(tyImage).filter(Boolean));
  const discounted = r.price?.discountedPrice?.value || r.price?.sellingPrice?.value || 0;
  const original = r.price?.originalPrice?.value || discounted;
  const attrs = Array.isArray(r.attributes)
    ? r.attributes
        .map((a) => ({
          k: a?.key?.name || a?.key || "",
          v: a?.value?.name || a?.value || "",
        }))
        .filter((a) => a.k && a.v)
        .slice(0, 16)
    : [];
  return {
    name: r.name,
    description: stripHtml(r.description || r.brand?.name || "").slice(0, 800),
    content: stripHtml(r.description || "").slice(0, 4000),
    price: original,
    salePrice: discounted && discounted < original ? discounted : 0,
    images,
    extraAttrs: attrs,
  };
}

async function loadPlaywright() {
  if (!fs.existsSync(PW_MODULE)) return null;
  try {
    process.env.PLAYWRIGHT_BROWSERS_PATH ||= "/root/.cache/ms-playwright";
    const req = createRequire(PW_MODULE);
    return req("playwright");
  } catch {
    return null;
  }
}

async function importTrendyolBrowser(parsed) {
  const pw = await loadPlaywright();
  if (!pw) throw new Error("Trendyol tarayıcı motoru yok");
  const chrome = fs.existsSync(CHROME) ? CHROME : undefined;
  const browser = await pw.chromium.launch({
    headless: true,
    executablePath: chrome,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });
  try {
    const ctx = await browser.newContext({
      locale: "tr-TR",
      timezoneId: "Europe/Istanbul",
      userAgent: UA,
    });
    const page = await ctx.newPage();
    await page.goto(parsed.url, { waitUntil: "networkidle", timeout: 45000 });
    if (/select-country/i.test(page.url())) {
      await page.evaluate(() => {
        const el = document.querySelector('[data-testid="country-text-TR"]');
        if (!el) return;
        const box = el.closest('[data-testid="country"]') || el;
        box.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await page.waitForTimeout(2500);
      await page.waitForSelector("h1", { timeout: 20000 });
    }
    const data = await page.evaluate(() => {
      const attr = (p) =>
        document.querySelector(`meta[property="${p}"]`)?.content ||
        document.querySelector(`meta[name="${p}"]`)?.content ||
        "";
      const imgs = [...document.querySelectorAll("img")]
        .map((i) => i.src)
        .filter((s) => /cdn\.dsmcdn\.com/.test(s) && /product\/media|org_zoom/.test(s) && !/svg|logo|favicon|pixel|banner|search_/i.test(s));
      const prices = [...document.querySelectorAll('[class*="prc"], [class*="price"]')]
        .map((e) => e.innerText.trim())
        .filter(Boolean);
      let jsonld = null;
      for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          const j = JSON.parse(s.textContent || "{}");
          const node = j["@type"] === "Product" || j["@type"] === "ProductGroup" ? j : j["@graph"]?.find((x) => x["@type"] === "Product");
          if (node) jsonld = node;
        } catch {
          /* ignore */
        }
      }
      return {
        title: document.title,
        ogTitle: attr("og:title"),
        ogDesc: attr("og:description"),
        ogImg: attr("og:image"),
        h1: document.querySelector("h1")?.innerText || "",
        imgs,
        prices,
        jsonld,
      };
    });
    const name = cleanName(data.h1 || data.ogTitle || data.title);
    if (!name || GENERIC_TITLE.test(name)) throw new Error("Trendyol ürün adı alınamadı");
    const images = uniq([data.ogImg, ...(data.imgs || [])].map(tyImage).filter(Boolean));
    const price = parsePrice((data.prices || [])[0] || "") || parsePrice(data.ogDesc);
    return {
      name,
      description: String(data.ogDesc || "").slice(0, 800),
      content: String(data.jsonld?.description || data.ogDesc || "").slice(0, 4000),
      price,
      images,
    };
  } finally {
    await browser.close().catch(() => {});
  }
}

async function importTrendyol(parsed) {
  try {
    return await importTrendyolDirect(parsed);
  } catch {
    /* Cloudflare / NXDOMAIN — tarayıcıya düş */
  }
  try {
    const data = await jina(parsed.url);
    const title = cleanName(data.title || "");
    if (title && !GENERIC_TITLE.test(title)) {
      const md = String(data.content || "");
      return {
        name: title,
        description: String(data.description || "").slice(0, 800),
        content: stripHtml(md).slice(0, 4000),
        price: parsePrice(md),
        images: imagesFromMarkdown(md),
      };
    }
  } catch {
    /* jina ülke seçimi */
  }
  return importTrendyolBrowser(parsed);
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function absUrl(src, base) {
  try {
    const u = new URL(String(src || "").trim(), base);
    return isPublicHttpUrl(u) ? u.toString() : "";
  } catch {
    return "";
  }
}

function looksLikeProductImage(u) {
  if (!u) return false;
  if (/\.(svg)(?:$|\?)/i.test(u)) return false;
  if (/logo|favicon|sprite|pixel|1x1|tracking|banner|placeholder|blank|icon[-_/]|avatar|badge/i.test(u)) return false;
  return true;
}

function asImages(img, base) {
  if (!img) return [];
  if (typeof img === "string") return [absUrl(img, base)].filter(Boolean);
  if (Array.isArray(img)) return img.flatMap((x) => asImages(x, base));
  if (img.url) return asImages(img.url, base);
  if (img.contentUrl) return asImages(img.contentUrl, base);
  return [];
}

function jsonLdProducts(html) {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html || ""))) {
    try {
      const j = JSON.parse(decodeEntities(m[1].replace(/<!--[\s\S]*?-->/g, "").trim()));
      const nodes = Array.isArray(j) ? j : j["@graph"] ? j["@graph"] : [j];
      for (const n of nodes) {
        const t = [].concat(n?.["@type"] || "").map((x) => String(x).toLowerCase());
        if (t.some((x) => x.includes("product"))) out.push(n);
      }
    } catch {
      /* ignore */
    }
  }
  return out;
}

function metaContents(html, prop) {
  const out = [];
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
    "gi",
  );
  let m;
  while ((m = re.exec(html || ""))) out.push(decodeEntities(m[1] || m[2] || ""));
  return out.filter(Boolean);
}

function firstTag(html, tag) {
  const m = String(html || "").match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return stripHtml(decodeEntities(m?.[1] || ""));
}

function htmlImgs(html, base) {
  const out = [];
  const re = /<img[^>]+(?:src|data-src|data-zoom-image|data-original)=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html || ""))) {
    const u = absUrl(m[1], base);
    if (looksLikeProductImage(u)) out.push(u);
  }
  return uniq(out);
}

function parseHtmlProduct(html, pageUrl) {
  const ld = jsonLdProducts(html)[0] || {};
  const offers = Array.isArray(ld.offers) ? ld.offers[0] : ld.offers || {};
  const name = cleanName(ld.name || firstTag(html, "h1") || metaContents(html, "og:title")[0] || firstTag(html, "title"));
  const description = stripHtml(ld.description || metaContents(html, "og:description")[0] || metaContents(html, "description")[0]);
  const images = uniq([
    ...asImages(ld.image, pageUrl),
    ...metaContents(html, "og:image").map((u) => absUrl(u, pageUrl)),
    ...metaContents(html, "og:image:url").map((u) => absUrl(u, pageUrl)),
    ...metaContents(html, "twitter:image").map((u) => absUrl(u, pageUrl)),
    ...htmlImgs(html, pageUrl).slice(0, 12),
  ]).filter(looksLikeProductImage);
  const price =
    Number(offers.price) ||
    parsePrice(String(offers.price || "")) ||
    parsePrice(metaContents(html, "product:price:amount")[0] || "") ||
    parsePrice(description) ||
    parsePrice(html.slice(0, 80000));
  return {
    name,
    description: description.slice(0, 800),
    content: description.slice(0, 4000),
    price,
    images: images.slice(0, 8),
  };
}

async function importWebBrowser(parsed) {
  const pw = await loadPlaywright();
  if (!pw) throw new Error("sayfa okunamadı");
  const chrome = fs.existsSync(CHROME) ? CHROME : undefined;
  const browser = await pw.chromium.launch({
    headless: true,
    executablePath: chrome,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });
  try {
    const ctx = await browser.newContext({
      locale: "tr-TR",
      timezoneId: "Europe/Istanbul",
      userAgent: UA,
    });
    const page = await ctx.newPage();
    await page.goto(parsed.url, { waitUntil: "domcontentloaded", timeout: 35000 });
    await page.waitForTimeout(1200);
    const html = await page.content();
    const meta = parseHtmlProduct(html, parsed.url);
    if (!meta.name || GENERIC_TITLE.test(meta.name)) throw new Error("Ürün adı alınamadı");
    return meta;
  } finally {
    await browser.close().catch(() => {});
  }
}

function htmlLooksRendered(html) {
  if (jsonLdProducts(html).length) return true;
  const h1 = cleanName(firstTag(html, "h1"));
  return !!(h1 && h1.length > 6 && !GENERIC_TITLE.test(h1) && !/\s\|\s/.test(h1));
}

async function importFromShopApi(parsed) {
  let page;
  try {
    page = new URL(parsed.url);
  } catch {
    return null;
  }
  const slug = decodeURIComponent(page.pathname.match(/\/urun\/([^/]+)\/?$/)?.[1] || page.pathname.match(/\/product\/([^/]+)\/?$/)?.[1] || "");
  if (!slug) return null;
  try {
    const data = JSON.parse(await fetchText(`${page.origin}/api/catalog`, parsed.url));
    const p = (data.products || []).find((x) => x.slug === slug);
    if (!p?.name) return null;
    return {
      name: p.name,
      description: String(p.description || "").slice(0, 800),
      content: String(p.content || p.description || "").slice(0, 4000),
      price: Number(p.price) || 0,
      salePrice: Number(p.salePrice) || 0,
      images: (Array.isArray(p.images) ? p.images : []).map((src) => absUrl(src, parsed.url)).filter(looksLikeProductImage),
    };
  } catch {
    return null;
  }
}

async function importWeb(parsed) {
  const own = await importFromShopApi(parsed);
  if (own?.name) return own;
  try {
    const html = await fetchText(parsed.url, parsed.url);
    const meta = parseHtmlProduct(html, parsed.url);
    if (meta.name && !GENERIC_TITLE.test(meta.name) && htmlLooksRendered(html)) return meta;
  } catch {
    /* 403 / js */
  }
  try {
    const data = await jina(parsed.url);
    const title = cleanName(data.title || "");
    if (title && !GENERIC_TITLE.test(title)) {
      const md = String(data.content || "");
      const images = uniq([
        ...(data.images || []).map((x) => (typeof x === "string" ? x : x?.url)).filter(Boolean),
        ...imagesFromMarkdown(md),
      ]).filter(looksLikeProductImage);
      return {
        name: title,
        description: String(data.description || "").slice(0, 800),
        content: stripHtml(md).slice(0, 4000),
        price: parsePrice(md) || parsePrice(data.description),
        images,
      };
    }
  } catch {
    /* jina kapalı */
  }
  return importWebBrowser(parsed);
}

export async function importFromMarketplaceUrl(root, rawUrl, { save = true } = {}) {
  const parsed = parseMarketUrl(rawUrl);
  if (parsed.error) return { error: parsed.error };
  const fetched =
    parsed.market === "hepsiburada"
      ? await importHepsiburada(parsed)
      : parsed.market === "trendyol"
        ? await importTrendyol(parsed)
        : await importWeb(parsed);
  if (!fetched?.name) return { error: "Ürün adı alınamadı" };
  let images = await saveImages(root, fetched.images || [], parsed.url);
  if (!images.length) {
    images = uniq(fetched.images || [])
      .filter((u) => {
        try {
          return isPublicHttpUrl(new URL(u)) && looksLikeProductImage(u);
        } catch {
          return false;
        }
      })
      .slice(0, 8);
  }
  if (!images.length && parsed.market !== "web") return { error: "Görseller indirilemedi" };
  let draft = draftFromMeta(parsed, { ...fetched, images });
  draft.images = images;
  draft.ogImage = images[0] || "";
  if (Array.isArray(fetched.extraAttrs) && fetched.extraAttrs.length) {
    draft.attrs = [...draft.attrs, ...fetched.extraAttrs].slice(0, 24);
  }
  const warn = images.length ? "" : "Görsel indirilemedi; adı dolduruldu, fotoğrafı elle ekleyin.";
  if (!save) return { preview: draft, market: parsed.market, imported: images.length, warn };
  const out = upsertProduct(root, draft, "");
  if (out.error) return out;
  return { product: out.product, market: parsed.market, imported: images.length, warn };
}
