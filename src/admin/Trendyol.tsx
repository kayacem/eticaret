import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { tl, when } from "./format";
import { useShop } from "../shop/ShopProvider";
import SharePicker, { type ShareFields, type ShareProd } from "./SharePicker";

type Pub = {
  enabled: boolean;
  sellerId: string;
  apiKey: string;
  apiSecret: string;
  hasKey: boolean;
  brandId: number;
  brandName: string;
  categoryMap: Record<string, number>;
  defaultCategoryId: number;
  autoPush: boolean;
  lastSync: string;
  lastError: string;
  webhook: boolean;
  products: Record<string, { barcode?: string; status?: string; qty?: number }>;
  orderCount: number;
  shareSlugs: string[] | null;
  shareFields: ShareFields;
};

type Cat = { id: string; title: string };
type Prod = ShareProd & { sku: string; barcode: string };
type TyOrder = {
  packageId: string;
  orderId: string;
  status: string;
  at: string;
  order: {
    id: string;
    total: number;
    status: string;
    customer?: { name?: string };
    items?: { name: string; qty: number }[];
    trendyol?: { orderNumber?: string };
  } | null;
};

type Tab = "siparis" | "urun" | "baglanti";
const TABS: { id: Tab; label: string }[] = [
  { id: "siparis", label: "Siparişler" },
  { id: "urun", label: "Ürünler" },
  { id: "baglanti", label: "Ayarlar" },
];
const TAB_KEY = "ty-tab";

function readTab(): Tab | "" {
  try {
    const s = localStorage.getItem(TAB_KEY);
    if (s === "siparis" || s === "urun" || s === "baglanti") return s;
  } catch {
    /* */
  }
  return "";
}

function writeTab(id: Tab) {
  try {
    localStorage.setItem(TAB_KEY, id);
  } catch {
    /* */
  }
}

const ERR: Record<string, string> = {
  api: "Satıcı ID, API Key ve Secret gerekli",
  kapalı: "Bağlantı kapalı veya bilgiler eksik",
  marka: "Trendyol marka seç",
  kategori: "Kategori eşlemesi yok",
  barkod: "Üründe barkod/SKU yok",
  görsel: "HTTPS görsel gerekli",
  ürün: "Ürün bulunamadı",
  secim: "Bu ürün paylaşım listesinde değil",
  alan: "Paylaşılan alan kapalı",
};

export default function Trendyol() {
  const { brand } = useShop();
  const [tab, setTab] = useState<Tab>(() => readTab() || "siparis");
  const [cfg, setCfg] = useState<Pub | null>(null);
  const [sellerId, setSellerId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [brandQ, setBrandQ] = useState("");
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([]);
  const [catQ, setCatQ] = useState("");
  const [tyCats, setTyCats] = useState<{ id: number; name: string }[]>([]);
  const [shopCats, setShopCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [orders, setOrders] = useState<TyOrder[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  function applyCfg(d: Pub) {
    setCfg(d);
    setSellerId(d.sellerId || "");
    setBrandQ(d.brandName || "");
  }

  function loadCfg() {
    fetch("/api/trendyol", { credentials: "include" })
      .then((r) => r.json())
      .then(applyCfg)
      .catch(() => {});
  }

  useEffect(() => {
    fetch("/api/trendyol", { credentials: "include" })
      .then((r) => r.json())
      .then((d: Pub) => {
        applyCfg(d);
        const on = !!(d.hasKey && d.enabled);
        const saved = readTab();
        if (!on) setTab("baglanti");
        else if (!saved || saved === "baglanti") goTab("siparis");
        else setTab(saved);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setShopCats(d.categories || []);
        setProds(d.products || []);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (tab !== "siparis") return;
    fetch("/api/trendyol/orders", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
  }, [tab, cfg?.lastSync]);

  async function save(extra: Record<string, unknown> = {}, quiet = false) {
    if (!quiet) {
      setBusy("save");
      setMsg("");
    }
    const r = await fetch("/api/trendyol", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: extra.enabled ?? cfg?.enabled,
        sellerId,
        apiKey,
        apiSecret,
        brandId: extra.brandId ?? cfg?.brandId,
        brandName: extra.brandName ?? cfg?.brandName,
        categoryMap: extra.categoryMap ?? cfg?.categoryMap,
        defaultCategoryId: extra.defaultCategoryId ?? cfg?.defaultCategoryId,
        autoPush: extra.autoPush ?? cfg?.autoPush,
        shareSlugs: extra.shareSlugs !== undefined ? extra.shareSlugs : cfg?.shareSlugs,
        shareFields: extra.shareFields ?? cfg?.shareFields,
      }),
    });
    const d = await r.json();
    if (!quiet) setBusy("");
    if (!r.ok) {
      setMsg(ERR[d.error] || "Kayıt başarısız");
      return;
    }
    setCfg(d);
    if (!quiet) {
      setApiKey("");
      setApiSecret("");
      setMsg("Kaydedildi.");
    }
  }

  async function test() {
    setBusy("test");
    setMsg("");
    await save();
    const r = await fetch("/api/trendyol/test", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? "Trendyol bağlantısı çalışıyor." : `Bağlantı yok: ${ERR[d.error] || d.error || "hata"}`);
    loadCfg();
    if (d.ok) goTab("siparis");
  }

  async function searchBrand() {
    const r = await fetch(`/api/trendyol/brands?q=${encodeURIComponent(brandQ)}`, { credentials: "include" });
    const d = await r.json();
    setBrands(d.brands || []);
    if (d.error) setMsg(String(d.error));
  }

  async function searchTyCat() {
    const r = await fetch(`/api/trendyol/categories?q=${encodeURIComponent(catQ)}`, { credentials: "include" });
    const d = await r.json();
    setTyCats(d.categories || []);
    if (d.error) setMsg(String(d.error));
  }

  async function pull() {
    setBusy("pull");
    setMsg("");
    const r = await fetch("/api/trendyol/sync", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? `${d.created} yeni, ${d.updated} güncellendi.` : ERR[d.error] || d.error || "Senkron başarısız");
    loadCfg();
    goTab("siparis");
  }

  async function pushOne(slug: string) {
    setBusy(slug);
    const r = await fetch("/api/trendyol/push", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? `${slug} gönderildi.` : ERR[d.error] || d.error || "Gönderilemedi");
    loadCfg();
  }

  async function pushAll() {
    setBusy("all");
    setMsg("");
    const r = await fetch("/api/trendyol/push-all", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    const ok = (d.items || []).filter((x: { ok?: boolean }) => x.ok).length;
    setMsg(d.ok ? `${ok}/${(d.items || []).length} ürün gönderildi.` : ERR[d.error] || d.error);
    loadCfg();
  }

  async function hook() {
    setBusy("hook");
    const r = await fetch("/api/trendyol/webhook-register", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? "Webhook kaydedildi. Trendyol siparişleri anlık düşer." : ERR[d.error] || d.error);
    loadCfg();
  }

  function goTab(id: Tab) {
    setTab(id);
    writeTab(id);
  }

  const map = cfg?.categoryMap || {};
  const mapped = useMemo(() => Object.keys(cfg?.products || {}).length, [cfg]);
  const connected = !!(cfg?.hasKey && cfg?.enabled);

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Trendyol</h1>
          <p className="ps-sub">
            {connected
              ? cfg?.lastSync
                ? `Son senkron: ${when(cfg.lastSync)}`
                : "Bağlı · siparişler ve stok senkron"
              : "Önce Ayarlar’dan bağlantıyı kur"}
          </p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn" onClick={pull} disabled={!!busy}>
            <RefreshCw size={15} /> Siparişleri çek
          </button>
        </div>
      </div>

      <div className="ps-tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-tab" + (tab === t.id ? " is-on" : "")} onClick={() => goTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {msg && <p className={"ps-sub" + (msg.includes("yok") || msg.includes("başarısız") || msg.includes("Gönderilemedi") ? " is-warn" : "")}>{msg}</p>}

      {tab === "baglanti" && (
        <div className="ps-card" style={{ display: "grid", gap: 14, maxWidth: 720 }}>
          <label className="ps-check">
            <input type="checkbox" checked={!!cfg?.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
            Entegrasyon açık
          </label>
          <p className="ps-sub">
            Trendyol Satıcı Paneli → Hesap bilgilerim → Entegrasyon bilgileri. Sadece mağaza sahibi görür.
          </p>
          <label>
            Satıcı ID (Supplier ID)
            <input className="ps-input" value={sellerId} onChange={(e) => setSellerId(e.target.value)} placeholder="123456" />
          </label>
          <label>
            API Key {cfg?.apiKey && <em className="ps-sub"> ({cfg.apiKey})</em>}
            <input className="ps-input" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="yeni key" autoComplete="off" />
          </label>
          <label>
            API Secret
            <input className="ps-input" type="password" value={apiSecret} onChange={(e) => setApiSecret(e.target.value)} placeholder={cfg?.apiSecret ? "kayıtlı, değiştirmek için yaz" : "secret"} autoComplete="off" />
          </label>
          <label className="ps-check">
            <input type="checkbox" checked={cfg?.autoPush !== false} onChange={(e) => save({ autoPush: e.target.checked })} />
            Ürün kaydedilince / stok düşünce Trendyol’u güncelle
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="ps-btn ps-btn-dark" onClick={test} disabled={!!busy}>
              Kaydet ve dene
            </button>
            <button type="button" className="ps-btn" onClick={hook} disabled={!!busy}>
              Webhook kur
            </button>
          </div>
          {cfg?.lastError && <p className="ps-sub is-warn">{cfg.lastError}</p>}
          {cfg?.lastSync && <p className="ps-sub">Son sipariş senkronu: {when(cfg.lastSync)}</p>}

          <h2 style={{ marginTop: 8 }}>Marka</h2>
          <p className="ps-sub">Trendyol’daki marka kaydı. Yoksa satıcı panelinden marka talebi aç.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <input className="ps-input" value={brandQ} onChange={(e) => setBrandQ(e.target.value)} placeholder={brand.name || "Marka adı"} />
            <button type="button" className="ps-btn" onClick={searchBrand}>
              Ara
            </button>
          </div>
          {cfg?.brandId ? (
            <p className="ps-sub">
              Seçili: {cfg.brandName} (#{cfg.brandId})
            </p>
          ) : null}
          <ul className="ps-list">
            {brands.map((b) => (
              <li key={b.id}>
                <button type="button" className="ps-btn" onClick={() => save({ brandId: b.id, brandName: b.name })}>
                  {b.name} #{b.id}
                </button>
              </li>
            ))}
          </ul>

          <h2>Kategori eşleme</h2>
          <p className="ps-sub">Shop kategorisi → Trendyol yaprak kategori. Ürün gönderimi bunu kullanır.</p>
          {shopCats.map((c) => (
            <label key={c.id}>
              {c.title}
              <input
                className="ps-input"
                value={map[c.id] || ""}
                placeholder="Trendyol kategori ID"
                onChange={(e) => {
                  const next = { ...map, [c.id]: Number(e.target.value) || 0 };
                  setCfg((s) => (s ? { ...s, categoryMap: next } : s));
                }}
                onBlur={(e) => save({ categoryMap: { ...map, [c.id]: Number(e.target.value) || 0 } })}
              />
            </label>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <input className="ps-input" value={catQ} onChange={(e) => setCatQ(e.target.value)} placeholder="Trendyol kategori ara: uçucu yağ" />
            <button type="button" className="ps-btn" onClick={searchTyCat}>
              Ara
            </button>
          </div>
          <ul className="ps-list">
            {tyCats.map((c) => (
              <li key={c.id} className="ps-sub">
                {c.name} — <strong>#{c.id}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "siparis" && (
        <div className="ps-card">
          <p className="ps-sub" style={{ marginBottom: 12 }}>
            {cfg?.orderCount || 0} paket · çekince sipariş listesine de düşer, stok buradan iner.
          </p>
          {!orders.length && (
            <p className="ps-sub">
              {connected ? "Henüz Trendyol siparişi yok. “Siparişleri çek” ile al." : "Bağlantı yok. Ayarlar’dan kur."}
            </p>
          )}
          <table className="ps-table">
            <thead>
              <tr>
                <th>Paket</th>
                <th>Müşteri</th>
                <th>Ürün</th>
                <th>Tutar</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.packageId}>
                  <td>
                    <Link to={o.order ? `/ps-admin/siparisler/${o.order.id}` : "/ps-admin/siparisler"}>{o.order?.id || o.packageId}</Link>
                    <div className="ps-sub">{o.order?.trendyol?.orderNumber || ""}</div>
                  </td>
                  <td>{o.order?.customer?.name || "—"}</td>
                  <td>{(o.order?.items || []).map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                  <td>{o.order ? tl(o.order.total) : "—"}</td>
                  <td>{o.order?.status || o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "urun" && (
        <div className="ps-card">
          <h2>Seçili ürün paylaşımı</h2>
          <p className="ps-sub" style={{ marginBottom: 12 }}>
            Satışa açılacak ürünleri işaretleyin. {mapped} ürün Trendyol’da eşli.
          </p>
          <SharePicker
            products={prods}
            shareSlugs={cfg?.shareSlugs ?? null}
            shareFields={cfg?.shareFields || { product: true, price: true, stock: true }}
            busy={!!busy}
            onChange={(next) => save(next, true)}
            onPush={pushAll}
          />
          <table className="ps-table" style={{ marginTop: 18 }}>
            <thead>
              <tr>
                <th>Ürün</th>
                <th>Barkod</th>
                <th>Stok</th>
                <th>Trendyol</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {prods
                .filter((p) => p.status === "published")
                .map((p) => {
                  const hit = cfg?.products?.[p.slug];
                  return (
                    <tr key={p.slug}>
                      <td>
                        <Link to={`/ps-admin/urunler/${p.slug}`}>{p.name}</Link>
                      </td>
                      <td>{p.barcode || p.sku || "—"}</td>
                      <td>{p.stock}</td>
                      <td>{hit?.barcode || "—"}</td>
                      <td>
                        <button type="button" className="ps-btn" disabled={!!busy} onClick={() => pushOne(p.slug)}>
                          {busy === p.slug ? "…" : hit ? "Güncelle" : "Gönder"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
