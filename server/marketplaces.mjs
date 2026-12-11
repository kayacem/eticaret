import { loadCatalog } from "./catalog.mjs";
import { includeHbShare, publicHb, pushInventory as pushHb } from "./hepsiburada.mjs";
import { includeTyShare, publicTy, pushProduct } from "./trendyol.mjs";

const CHANNELS = [
  { id: "trendyol", label: "Trendyol" },
  { id: "hepsiburada", label: "Hepsiburada" },
];

export function publicMarkets(root) {
  const ty = publicTy(root);
  const hb = publicHb(root);
  return {
    channels: [
      {
        id: "trendyol",
        label: "Trendyol",
        connected: !!(ty.hasKey && ty.enabled),
        href: "/ps-admin/trendyol",
        hint: ty.hasKey ? (ty.enabled ? "" : "Kapalı") : "Bağlantı yok",
      },
      {
        id: "hepsiburada",
        label: "Hepsiburada",
        connected: !!(hb.hasKey && hb.enabled),
        href: "/ps-admin/hepsiburada",
        hint: hb.hasKey ? (hb.enabled ? "" : "Kapalı") : "Bağlantı yok",
      },
    ],
  };
}

function slugsOf(body) {
  const raw = Array.isArray(body?.slugs) ? body.slugs : body?.slug ? [body.slug] : [];
  const seen = new Set();
  const out = [];
  for (const x of raw) {
    const s = String(x || "").trim().slice(0, 80);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= 40) break;
  }
  return out;
}

function channelsOf(body) {
  const want = new Set((Array.isArray(body?.channels) ? body.channels : []).map(String));
  return CHANNELS.map((c) => c.id).filter((id) => want.has(id));
}

export async function pushMarkets(root, body) {
  const slugs = slugsOf(body);
  const channels = channelsOf(body);
  if (!slugs.length) return { ok: false, error: "ürün" };
  if (!channels.length) return { ok: false, error: "magaza" };
  const catalog = loadCatalog(root);
  const results = [];
  for (const slug of slugs) {
    const p = (catalog.products || []).find((x) => x.slug === slug);
    if (!p) {
      for (const ch of channels) results.push({ slug, channel: ch, ok: false, error: "ürün" });
      continue;
    }
    if (p.status !== "published") {
      for (const ch of channels) results.push({ slug, channel: ch, name: p.name, ok: false, error: "taslak" });
      continue;
    }
    for (const ch of channels) {
      try {
        if (ch === "trendyol") {
          includeTyShare(root, slug);
          const out = await pushProduct(root, slug);
          results.push({ slug, channel: ch, name: p.name, ...out });
        } else {
          includeHbShare(root, slug);
          const out = await pushHb(root, slug);
          results.push({ slug, channel: ch, name: p.name, ...out });
        }
      } catch (e) {
        results.push({ slug, channel: ch, name: p.name, ok: false, error: e.message || "api" });
      }
    }
  }
  return { ok: results.some((r) => r.ok), results };
}
