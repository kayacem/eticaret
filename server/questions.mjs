import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog.mjs";

const KINDS = ["product", "site"];
const STATUSES = ["new", "answered", "closed"];
const hits = new Map();

function str(v, n = 400) {
  return String(v ?? "").trim().slice(0, n);
}

function nid() {
  return `q-${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;
}

export function questionsPath(root) {
  return path.join(root, "data", "questions.json");
}

function productName(root, slug) {
  const p = loadCatalog(root).products.find((x) => x.slug === slug);
  return p?.name || slug;
}

export function phoneOk(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = "90" + d.slice(1);
  if (d.length === 10 && d.startsWith("5")) d = "90" + d;
  return d.length >= 12 ? d.slice(0, 15) : "";
}

export function phonePretty(v) {
  const d = phoneOk(v) || String(v || "").replace(/\D/g, "");
  if (d.startsWith("90") && d.length >= 12) return `0${d.slice(2)}`;
  return d;
}

function flood(key, n, ms) {
  const now = Date.now();
  const row = (hits.get(key) || []).filter((t) => now - t < ms);
  if (row.length >= n) {
    hits.set(key, row);
    return true;
  }
  row.push(now);
  hits.set(key, row);
  return false;
}

function normalize(r) {
  const kind = KINDS.includes(r?.kind) ? r.kind : r?.slug ? "product" : "site";
  const status = STATUSES.includes(r?.status) ? r.status : "new";
  const firstName = str(r?.firstName, 40);
  const lastName = str(r?.lastName, 40);
  const name = str(r?.name, 80) || [firstName, lastName].filter(Boolean).join(" ");
  const reply = r?.reply && str(r.reply.text || r.reply, 800)
    ? {
        text: str(r.reply.text || r.reply, 800),
        at: str(r.reply.at, 40) || new Date().toISOString(),
        by: str(r.reply.by, 40) || "Yönetici",
      }
    : null;
  return {
    id: str(r?.id, 40) || nid(),
    kind,
    slug: str(r?.slug, 80),
    product: str(r?.product, 80),
    firstName,
    lastName,
    name: name || "Müşteri",
    phone: phoneOk(r?.phone) || str(r?.phone, 20),
    body: str(r?.body, 800),
    at: str(r?.at, 40) || new Date().toISOString(),
    status: reply && status === "new" ? "answered" : status,
    reply,
  };
}

function publicOf(r) {
  return {
    id: r.id,
    kind: r.kind,
    slug: r.slug,
    product: r.product,
    name: r.firstName || r.name.split(/\s+/)[0] || "Müşteri",
    body: r.body,
    at: r.at,
    reply: r.reply,
  };
}

export function ensureQuestions(root) {
  const file = questionsPath(root);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.join(root, "data"), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ questions: [] }, null, 2) + "\n");
  }
  return file;
}

export function loadQuestions(root) {
  ensureQuestions(root);
  try {
    const raw = JSON.parse(fs.readFileSync(questionsPath(root), "utf8"));
    return { questions: (raw.questions || []).map(normalize) };
  } catch {
    return { questions: [] };
  }
}

function save(root, questions) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.writeFileSync(questionsPath(root), JSON.stringify({ questions: questions.map(normalize) }, null, 2) + "\n");
}

export function publicQuestions(root, slug) {
  const s = str(slug, 80);
  const rows = loadQuestions(root).questions.filter((q) => q.status === "answered" && q.reply && (!s || q.slug === s));
  return { questions: rows.map(publicOf) };
}

export function adminQuestions(root) {
  const questions = loadQuestions(root).questions;
  return {
    questions: questions.map((q) => ({ ...q, phonePretty: phonePretty(q.phone) })),
    totals: {
      all: questions.length,
      news: questions.filter((q) => q.status === "new").length,
      answered: questions.filter((q) => q.status === "answered").length,
      closed: questions.filter((q) => q.status === "closed").length,
      product: questions.filter((q) => q.kind === "product").length,
      site: questions.filter((q) => q.kind === "site").length,
    },
  };
}

export function addQuestion(root, body, req) {
  const ip = String(req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "").split(",")[0].trim();
  if (flood(`q:${ip}`, 8, 3600_000)) return { error: "limit" };
  const firstName = str(body?.firstName || body?.ad, 40);
  const lastName = str(body?.lastName || body?.soyad, 40);
  const phone = phoneOk(body?.phone || body?.telefon);
  const text = str(body?.body || body?.question || body?.soru, 800);
  const slug = str(body?.slug, 80);
  if (!firstName) return { error: "ad" };
  if (!lastName) return { error: "soyad" };
  if (!phone) return { error: "telefon" };
  if (!text) return { error: "metin" };
  if (flood(`qtel:${phone}`, 6, 3600_000)) return { error: "limit" };
  const kind = slug ? "product" : "site";
  const row = normalize({
    id: nid(),
    kind,
    slug,
    product: str(body?.product, 80) || (slug ? productName(root, slug) : ""),
    firstName,
    lastName,
    phone,
    body: text,
    at: new Date().toISOString(),
    status: "new",
  });
  const data = loadQuestions(root);
  data.questions.unshift(row);
  save(root, data.questions);
  return { ok: true, id: row.id };
}

export function patchQuestion(root, id, patch, by = "Yönetici") {
  const data = loadQuestions(root);
  const i = data.questions.findIndex((q) => q.id === id);
  if (i < 0) return { error: "missing" };
  const next = { ...data.questions[i] };
  if (patch.status && STATUSES.includes(patch.status)) next.status = patch.status;
  if (patch.reply != null) {
    const text = str(typeof patch.reply === "string" ? patch.reply : patch.reply.text, 800);
    next.reply = text ? { text, at: new Date().toISOString(), by: str(by, 40) } : null;
    if (text && next.status === "new") next.status = "answered";
  }
  data.questions[i] = normalize(next);
  save(root, data.questions);
  return { ok: true, question: { ...data.questions[i], phonePretty: phonePretty(data.questions[i].phone) } };
}

export function deleteQuestion(root, id) {
  const data = loadQuestions(root);
  const next = data.questions.filter((q) => q.id !== id);
  if (next.length === data.questions.length) return { error: "missing" };
  save(root, next);
  return { ok: true };
}
