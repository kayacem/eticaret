import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyLegalSamples, LEGAL_KEYS, shouldFillSample } from "./legal.mjs";
import { loadShop } from "./system.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));

function str(v, n = 400) {
  return String(v ?? "").trim().slice(0, n);
}

function nid(prefix = "c") {
  return `${prefix}-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

export function cmsPath(root) {
  return path.join(root, "data", "cms.json");
}

function seed() {
  return JSON.parse(fs.readFileSync(path.join(DIR, "seed-cms.json"), "utf8"));
}

function slideOf(s, i = 0) {
  return {
    id: str(s?.id, 40) || nid("s"),
    enabled: s?.enabled !== false,
    kicker: str(s?.kicker, 80),
    title: str(s?.title, 80),
    text: str(s?.text, 400),
    image: str(s?.image, 240),
    href: str(s?.href, 160) || "/magaza",
    cta: str(s?.cta, 40) || "İncele",
    sort: i,
  };
}

function bannerOf(s, i = 0) {
  return {
    id: str(s?.id, 40) || nid("b"),
    enabled: s?.enabled !== false,
    kicker: str(s?.kicker, 160),
    title: str(s?.title, 160),
    cta: str(s?.cta, 40),
    href: str(s?.href, 160) || "/magaza",
    image: str(s?.image, 240),
    sort: i,
  };
}

function postOf(p) {
  const slug = str(p?.slug, 80)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "") || nid("p");
  return {
    slug,
    title: str(p?.title, 120) || "Yazı",
    excerpt: str(p?.excerpt, 240),
    body: str(p?.body, 8000),
    image: str(p?.image, 240),
    at: str(p?.at, 20) || new Date().toISOString().slice(0, 10),
    published: p?.published !== false,
  };
}

function linkOf(x) {
  return { to: str(x?.to, 160) || "/", label: str(x?.label, 40) || "Link", enabled: x?.enabled !== false };
}

function faqOf(x) {
  return { q: str(x?.q, 160), a: str(x?.a, 800) };
}

function emptySeed() {
  return process.env.SEED_MODE === "empty";
}

function blankClone(v) {
  if (Array.isArray(v)) return [];
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) o[k] = blankClone(v[k]);
    return o;
  }
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v;
  return "";
}

function defaults() {
  return emptySeed() ? blankClone(seed()) : seed();
}

function normalize(raw = {}) {
  const d = defaults();
  const hero = { ...d.hero, ...(raw.hero || {}) };
  for (const k of Object.keys(d.hero)) hero[k] = str(hero[k], k === "title" || k === "text" ? 600 : 240);
  const about = { ...d.about, ...(raw.about || {}) };
  for (const k of Object.keys(d.about)) about[k] = str(about[k], k.includes("body") || k === "mission" || k === "vision" || k === "social" ? 4000 : 240);
  const contact = { ...d.contact, ...(raw.contact || {}) };
  for (const k of Object.keys(d.contact)) contact[k] = str(contact[k], k === "text" || k === "address" ? 800 : 160);
  const page = (key) => {
    const src = raw[key] || {};
    return {
      title: str(src.title, 80) || d[key].title,
      body: str(src.body, 12000),
      sample: !!src.sample,
    };
  };
  const sec = { ...d.sections, ...(raw.sections || {}) };
  return {
    hero,
    slides: (Array.isArray(raw.slides) ? raw.slides : d.slides).map(slideOf),
    sections: {
      tiles: sec.tiles !== false,
      slider: sec.slider !== false,
      values: sec.values !== false,
      categories: sec.categories !== false,
      campaign: sec.campaign !== false,
      arrivals: sec.arrivals !== false,
      valuesTitle: str(sec.valuesTitle, 80),
      catsTitle: str(sec.catsTitle, 80) || d.sections.catsTitle,
      arrivalsTitle: str(sec.arrivalsTitle, 80) || d.sections.arrivalsTitle,
    },
    values: (Array.isArray(raw.values) && raw.values.length ? raw.values : d.values).map((v) => ({
      t: str(v.t, 40),
      d: str(v.d, 80),
    })),
    banners: (Array.isArray(raw.banners) ? raw.banners : d.banners).map(bannerOf),
    about,
    contact,
    faq: (Array.isArray(raw.faq) ? raw.faq : d.faq).map(faqOf).filter((x) => x.q),
    terms: page("terms"),
    privacy: page("privacy"),
    kvkk: page("kvkk"),
    distance: page("distance"),
    shipping: page("shipping"),
    returns: page("returns"),
    posts: (Array.isArray(raw.posts) ? raw.posts : d.posts).map(postOf),
    menu: (Array.isArray(raw.menu) && raw.menu.length ? raw.menu : d.menu).map(linkOf),
    footer: {
      ...d.footer,
      ...(raw.footer || {}),
      col1Title: str((raw.footer || {}).col1Title ?? d.footer.col1Title, 40),
      col1Text: str((raw.footer || {}).col1Text ?? d.footer.col1Text, 400),
      col2Title: str((raw.footer || {}).col2Title ?? d.footer.col2Title, 40),
      col2Text: str((raw.footer || {}).col2Text ?? d.footer.col2Text, 400),
      col3Title: str((raw.footer || {}).col3Title ?? d.footer.col3Title, 40),
      col3Text: str((raw.footer || {}).col3Text ?? d.footer.col3Text, 400),
      col3Href: str((raw.footer || {}).col3Href ?? d.footer.col3Href, 160),
      col3Cta: str((raw.footer || {}).col3Cta ?? d.footer.col3Cta, 40),
      links: (Array.isArray((raw.footer || {}).links) ? raw.footer.links : d.footer.links).map((x) => ({
        to: str(x.to, 160),
        label: str(x.label, 40),
      })),
    },
  };
}

function persist(root, cms) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(cmsPath(root), JSON.stringify(cms, null, 2) + "\n");
  return cms;
}

function withSamples(root, cms) {
  const origin = String(process.env.SHOP_ORIGIN || "").replace(/\/$/, "");
  return applyLegalSamples(cms, loadShop(root), origin);
}

export function ensureCms(root) {
  const file = cmsPath(root);
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  if (!fs.existsSync(file)) {
    const seeded = normalize(emptySeed() ? {} : seed());
    persist(root, withSamples(root, seeded).cms);
    return file;
  }
  try {
    const cur = normalize(JSON.parse(fs.readFileSync(file, "utf8")));
    const out = withSamples(root, cur);
    if (out.changed) persist(root, out.cms);
  } catch {
    persist(root, withSamples(root, normalize(seed())).cms);
  }
  return file;
}

export function loadCms(root) {
  ensureCms(root);
  try {
    return normalize(JSON.parse(fs.readFileSync(cmsPath(root), "utf8")));
  } catch {
    return normalize(seed());
  }
}

export function saveCms(root, body) {
  let prev = {};
  try {
    prev = normalize(JSON.parse(fs.readFileSync(cmsPath(root), "utf8")));
  } catch {
    prev = loadCms(root);
  }
  const next = normalize(body || {});
  for (const k of LEGAL_KEYS) {
    const incoming = (body || {})[k] || {};
    if (incoming.sample != null) {
      next[k].sample = !!incoming.sample;
    } else if (String(next[k].body || "") !== String(prev[k]?.body || "")) {
      next[k].sample = shouldFillSample(next[k]);
    } else {
      next[k].sample = !!prev[k]?.sample;
    }
  }
  return persist(root, next);
}

export function publicCms(root) {
  const c = loadCms(root);
  return {
    ...c,
    slides: c.slides.filter((s) => s.enabled),
    banners: c.banners.filter((b) => b.enabled && b.image),
    posts: c.posts.filter((p) => p.published),
    menu: c.menu.filter((m) => m.enabled),
  };
}

export function adminCms(root) {
  return loadCms(root);
}
