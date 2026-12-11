import { loadCatalog } from "./catalog.mjs";
import { cancelHbOrder, includeHbShare, publicHb, pushInventory as pushHb } from "./hepsiburada.mjs";
import { cancelTyPackage, includeTyShare, publicTy, pushInventory as pushTyStock, pushProduct } from "./trendyol.mjs";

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

async function pushStockChannel(fn, slugs) {
  let sent = 0;
  let skipped = 0;
  let err = "";
  for (const slug of slugs) {
    try {
      const r = await fn(slug);
      if (r?.ok) sent += 1;
      else if (r?.error === "secim" || r?.error === "kapalı" || r?.error === "alan") skipped += 1;
      else err = r?.error || err;
    } catch (e) {
      err = e.message || err;
    }
  }
  if (sent) return { ok: true, skipped: false, error: "" };
  if (err) return { ok: false, skipped: false, error: String(err).slice(0, 160) };
  if (skipped) return { ok: true, skipped: false, error: "" };
  return { ok: true, skipped: false, error: "" };
}

export async function notifyOrderCancel(root, order) {
  const slugs = [...new Set((order.items || []).map((i) => String(i.slug || "").trim()).filter(Boolean))];
  const ty = publicTy(root);
  const hb = publicHb(root);
  const tyOn = !!(ty.hasKey && ty.enabled);
  const hbOn = !!(hb.hasKey && hb.enabled);
  const channels = [];
  if (tyOn) {
    const stock = await pushStockChannel((slug) => pushTyStock(root, slug), slugs);
    channels.push({ channel: "trendyol", kind: "stok", ...stock });
    if (order.source === "trendyol" || order.trendyol?.packageId) {
      try {
        const r = await cancelTyPackage(root, order);
        channels.push({
          channel: "trendyol",
          kind: "sipariş",
          ok: !!r.ok,
          skipped: !!r.skipped,
          error: r.error || "",
        });
      } catch (e) {
        channels.push({ channel: "trendyol", kind: "sipariş", ok: false, skipped: false, error: e.message || "api" });
      }
    }
  }
  if (hbOn) {
    const stock = await pushStockChannel((slug) => pushHb(root, slug), slugs);
    channels.push({ channel: "hepsiburada", kind: "stok", ...stock });
    if (order.source === "hepsiburada" || order.hepsiburada?.orderNumber) {
      try {
        const r = await cancelHbOrder(root, order);
        channels.push({
          channel: "hepsiburada",
          kind: "sipariş",
          ok: !!r.ok,
          skipped: !!r.skipped,
          error: r.error || "",
        });
      } catch (e) {
        channels.push({ channel: "hepsiburada", kind: "sipariş", ok: false, skipped: false, error: e.message || "api" });
      }
    }
  }
  if (!tyOn && !hbOn) {
    channels.push({ channel: "pazaryeri", kind: "durum", ok: true, skipped: true, error: "" });
  }
  return channels;
}
