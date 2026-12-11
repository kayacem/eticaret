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

export function parseMarketUrl(raw) {
  const text = String(raw || "").trim();
  if (!text) return { error: "Link yapıştırın" };
  let url;
  try {
    url = new URL(text.startsWith("http") ? text : `https://${text}`);
  } catch {
    return { error: "Geçerli bir link değil" };
  }
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  if (host.endsWith("trendyol.com") || host.endsWith("trendyol.com.tr")) {
    const id = url.pathname.match(/-p-(\d+)/)?.[1] || url.searchParams.get("contentId");
    if (!id) return { error: "Trendyol ürün linkinde -p- numarası yok" };
    return { market: "trendyol", id, url: url.toString() };
  }
  if (host.endsWith("hepsiburada.com") || host.endsWith("hepsiburada.com.tr")) {
    const id = url.pathname.match(/-p-(HB[A-Z0-9]+)/i)?.[1];
    if (!id) return { error: "Hepsiburada ürün linkinde -p-HBV… kodu yok" };
    return { market: "hepsiburada", id, url: url.toString() };
  }
  return { error: "Sadece Trendyol veya Hepsiburada ürün linki" };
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

function draftFromMeta(parsed, meta) {
  const name = cleanName(meta.name || meta.title || "");
  const description = stripHtml(meta.description || "").slice(0, 800);
  const content = stripHtml(meta.content || meta.description || "").slice(0, 4000);
  const price = Number(meta.price) || 0;
  const salePrice = Number(meta.salePrice) || 0;
  const sku = parsed.market === "trendyol" ? `TY-${parsed.id}` : parsed.id;
  return {
    name,
    description,
    content,
    price: salePrice && salePrice < price ? price : price || salePrice,
    salePrice: salePrice && salePrice < price ? salePrice : 0,
    sku,
    barcode: parsed.id,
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
      { k: "Kaynak", v: parsed.market === "trendyol" ? "Trendyol" : "Hepsiburada" },
      { k: "Pazaryeri linki", v: parsed.url },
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

export async function importFromMarketplaceUrl(root, rawUrl, { save = true } = {}) {
  const parsed = parseMarketUrl(rawUrl);
  if (parsed.error) return { error: parsed.error };
  const fetched =
    parsed.market === "hepsiburada" ? await importHepsiburada(parsed) : await importTrendyol(parsed);
  if (!fetched?.name) return { error: "Ürün bilgisi alınamadı" };
  const images = await saveImages(root, fetched.images || [], parsed.url);
  if (!images.length) return { error: "Görseller indirilemedi" };
  let draft = draftFromMeta(parsed, { ...fetched, images });
  draft.images = images;
  draft.ogImage = images[0];
  if (Array.isArray(fetched.extraAttrs) && fetched.extraAttrs.length) {
    draft.attrs = [...draft.attrs, ...fetched.extraAttrs].slice(0, 24);
  }
  if (!save) return { preview: draft, market: parsed.market };
  const out = upsertProduct(root, draft, "");
  if (out.error) return out;
  return { product: out.product, market: parsed.market, imported: images.length };
}
