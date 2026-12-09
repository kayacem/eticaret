import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "./catalog.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const STATUSES = ["pending", "approved", "rejected"];

function str(v, n = 400) {
  return String(v ?? "").trim().slice(0, n);
}

function nid() {
  return `r-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

export function reviewsPath(root) {
  return path.join(root, "data", "reviews.json");
}

function seed() {
  return JSON.parse(fs.readFileSync(path.join(DIR, "seed-reviews.json"), "utf8"));
}

function productName(root, slug) {
  const p = loadCatalog(root).products.find((x) => x.slug === slug);
  return p?.name || slug;
}

function normalize(r, i = 0) {
  const rating = Math.min(5, Math.max(1, Math.round(Number(r?.rating) || 5)));
  const status = STATUSES.includes(r?.status) ? r.status : "pending";
  const photos = Array.isArray(r?.photos) ? r.photos.map((p) => str(p, 240)).filter(Boolean).slice(0, 4) : [];
  const reply = r?.reply && str(r.reply.text || r.reply, 800)
    ? { text: str(r.reply.text || r.reply, 800), at: str(r.reply.at, 40) || new Date().toISOString(), by: str(r.reply.by, 40) || "Yönetici" }
    : null;
  return {
    id: str(r?.id, 40) || nid(),
    slug: str(r?.slug, 80),
    product: str(r?.product, 80),
    name: str(r?.name, 60) || "Müşteri",
    rating,
    title: str(r?.title, 80),
    body: str(r?.body, 1200),
    photos,
    at: str(r?.at, 40) || new Date().toISOString(),
    status,
    reported: !!r?.reported,
    reportReason: str(r?.reportReason, 160),
    reply,
    sort: i,
  };
}

export function ensureReviews(root) {
  const file = reviewsPath(root);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.join(root, "data"), { recursive: true });
    const reviews = process.env.SEED_MODE === "empty" ? [] : (seed().reviews || []).map(normalize);
    fs.writeFileSync(file, JSON.stringify({ reviews }, null, 2) + "\n");
  }
  return file;
}

export function loadReviews(root) {
  ensureReviews(root);
  try {
    const raw = JSON.parse(fs.readFileSync(reviewsPath(root), "utf8"));
    return { reviews: (raw.reviews || []).map(normalize) };
  } catch {
    return { reviews: (seed().reviews || []).map(normalize) };
  }
}

function save(root, reviews) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(reviewsPath(root), JSON.stringify({ reviews: reviews.map(normalize) }, null, 2) + "\n");
}

function writePhoto(root, raw, i) {
  if (!raw) return "";
  if (typeof raw === "string" && (raw.startsWith("/") || raw.startsWith("http"))) return str(raw, 240);
  const data = typeof raw === "object" ? String(raw.data || "") : String(raw);
  const name = typeof raw === "object" ? String(raw.name || "yorum.jpg") : "yorum.jpg";
  const b64 = data.includes(",") ? data.split(",")[1] : data;
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 32 || buf.length > 3 * 1024 * 1024) return "";
  const ext = name.toLowerCase().endsWith(".png") ? "png" : name.toLowerCase().endsWith(".webp") ? "webp" : "jpg";
  const file = `yorum-${Date.now()}-${i}.${ext}`;
  fs.mkdirSync(path.join(root, "uploads"), { recursive: true });
  fs.writeFileSync(path.join(root, "uploads", file), buf);
  return `/uploads/${file}`;
}

function ratingOf(list) {
  const n = list.length;
  if (!n) return { avg: 0, count: 0, stars: [0, 0, 0, 0, 0, 0] };
  const stars = [0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const r of list) {
    stars[r.rating] += 1;
    sum += r.rating;
  }
  return { avg: Math.round((sum / n) * 10) / 10, count: n, stars };
}

export function publicReviews(root, slug) {
  const all = loadReviews(root).reviews.filter((r) => r.status === "approved" && (!slug || r.slug === slug));
  return { reviews: all, ...ratingOf(all) };
}

export function summaryReviews(root) {
  const all = loadReviews(root).reviews.filter((r) => r.status === "approved");
  const by = {};
  for (const r of all) {
    if (!by[r.slug]) by[r.slug] = [];
    by[r.slug].push(r);
  }
  const products = Object.entries(by).map(([slug, list]) => ({ slug, product: list[0].product, ...ratingOf(list) }));
  return { products, ...ratingOf(all) };
}

export function adminReviews(root) {
  const reviews = loadReviews(root).reviews;
  const approved = reviews.filter((r) => r.status === "approved");
  return {
    reviews,
    totals: {
      all: reviews.length,
      pending: reviews.filter((r) => r.status === "pending").length,
      approved: approved.length,
      rejected: reviews.filter((r) => r.status === "rejected").length,
      reported: reviews.filter((r) => r.reported).length,
      photos: reviews.filter((r) => r.photos.length).length,
    },
    products: summaryReviews(root).products,
    ...ratingOf(approved),
  };
}

export function addReview(root, body) {
  const slug = str(body?.slug, 80);
  if (!slug) return { error: "urun" };
  const photosIn = Array.isArray(body?.photos) ? body.photos.slice(0, 4) : [];
  const photos = photosIn.map((p, i) => writePhoto(root, p, i)).filter(Boolean);
  const row = normalize({
    id: nid(),
    slug,
    product: str(body?.product, 80) || productName(root, slug),
    name: str(body?.name, 60) || "Müşteri",
    rating: body?.rating,
    title: body?.title,
    body: body?.body,
    photos,
    at: new Date().toISOString(),
    status: "pending",
  });
  if (!row.body && !row.photos.length) return { error: "metin" };
  const data = loadReviews(root);
  data.reviews.unshift(row);
  save(root, data.reviews);
  return { review: row };
}

export function patchReview(root, id, patch, by = "Yönetici") {
  const data = loadReviews(root);
  const i = data.reviews.findIndex((r) => r.id === id);
  if (i < 0) return { error: "missing" };
  const next = { ...data.reviews[i] };
  if (patch.status && STATUSES.includes(patch.status)) next.status = patch.status;
  if (typeof patch.reported === "boolean") {
    next.reported = patch.reported;
    if (!patch.reported) next.reportReason = "";
  }
  if (patch.reply != null) {
    const text = str(typeof patch.reply === "string" ? patch.reply : patch.reply.text, 800);
    next.reply = text ? { text, at: new Date().toISOString(), by: str(by, 40) } : null;
  }
  data.reviews[i] = normalize(next, i);
  save(root, data.reviews);
  return { review: data.reviews[i] };
}

export function deleteReview(root, id) {
  const data = loadReviews(root);
  const next = data.reviews.filter((r) => r.id !== id);
  if (next.length === data.reviews.length) return { error: "missing" };
  save(root, next);
  return { ok: true };
}

export function reportReview(root, id, reason) {
  const data = loadReviews(root);
  const i = data.reviews.findIndex((r) => r.id === id);
  if (i < 0) return { error: "missing" };
  data.reviews[i] = normalize({
    ...data.reviews[i],
    reported: true,
    reportReason: str(reason, 160) || data.reviews[i].reportReason || "Şikâyet",
  }, i);
  save(root, data.reviews);
  return { ok: true };
}
