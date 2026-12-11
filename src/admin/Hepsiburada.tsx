import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { tl, when } from "./format";
import SharePicker, { type ShareFields, type ShareProd } from "./SharePicker";

type Pub = {
  enabled: boolean;
  live: boolean;
  merchantId: string;
  username: string;
  password: string;
  hasKey: boolean;
  autoPush: boolean;
  lastSync: string;
  lastError: string;
  products: Record<string, { sku?: string; qty?: number }>;
  orderCount: number;
  shareSlugs: string[] | null;
  shareFields: ShareFields;
};

type Prod = ShareProd & { sku: string; barcode: string };
type HbOrder = {
  orderNumber: string;
  orderId: string;
  status: string;
  at: string;
  order: {
    id: string;
    total: number;
    status: string;
    customer?: { name?: string };
    items?: { name: string; qty: number }[];
  } | null;
};

type Tab = "siparis" | "urun" | "baglanti";
const TABS: { id: Tab; label: string }[] = [
  { id: "siparis", label: "Siparişler" },
  { id: "urun", label: "Ürünler" },
  { id: "baglanti", label: "Ayarlar" },
];

const ERR: Record<string, string> = {
  api: "Merchant ID, kullanıcı ve şifre gerekli",
  kapalı: "Bağlantı kapalı veya bilgiler eksik",
  sku: "Üründe barkod/SKU yok",
  ürün: "Ürün bulunamadı",
  secim: "Bu ürün paylaşım listesinde değil",
  alan: "Paylaşılan alan kapalı",
};

export default function Hepsiburada() {
  const [tab, setTab] = useState<Tab>("baglanti");
  const [cfg, setCfg] = useState<Pub | null>(null);
  const [merchantId, setMerchantId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [prods, setProds] = useState<Prod[]>([]);
  const [orders, setOrders] = useState<HbOrder[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  function applyCfg(d: Pub) {
    setCfg(d);
    setMerchantId(d.merchantId || "");
    setUsername(d.username || "");
  }

  function loadCfg() {
    fetch("/api/hepsiburada", { credentials: "include" })
      .then((r) => r.json())
      .then(applyCfg)
      .catch(() => {});
  }

  useEffect(() => {
    fetch("/api/hepsiburada", { credentials: "include" })
      .then((r) => r.json())
      .then((d: Pub) => {
        applyCfg(d);
        setTab(d.hasKey && d.enabled ? "siparis" : "baglanti");
      })
      .catch(() => {});
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) =>
        setProds(
          (d.products || []).map((p: Prod) => ({
            slug: p.slug,
            name: p.name,
            sku: p.sku,
            barcode: p.barcode,
            status: p.status,
            stock: p.stock,
            images: p.images,
            price: p.price,
            salePrice: p.salePrice,
          })),
        ),
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tab !== "siparis") return;
    fetch("/api/hepsiburada/orders", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
  }, [tab]);

  async function save(extra: Record<string, unknown> = {}, quiet = false) {
    if (!quiet) {
      setBusy("save");
      setMsg("");
    }
    const r = await fetch("/api/hepsiburada", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: extra.enabled ?? cfg?.enabled,
        live: extra.live ?? cfg?.live,
        autoPush: extra.autoPush ?? cfg?.autoPush,
        merchantId,
        username,
        password,
        shareSlugs: extra.shareSlugs !== undefined ? extra.shareSlugs : cfg?.shareSlugs,
        shareFields: extra.shareFields ?? cfg?.shareFields,
      }),
    });
    const d = await r.json();
    if (!quiet) setBusy("");
    if (!r.ok) {
      if (!quiet) setMsg(ERR[d.error] || "Kayıt başarısız");
      return;
    }
    applyCfg(d);
    if (!quiet) {
      setPassword("");
      setMsg("Kaydedildi");
    }
  }

  async function test() {
    setBusy("test");
    setMsg("");
    const r = await fetch("/api/hepsiburada/test", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? "Hepsiburada bağlantısı çalışıyor." : `Bağlantı yok: ${ERR[d.error] || d.error || "hata"}`);
  }

  async function sync() {
    setBusy("sync");
    setMsg("");
    const r = await fetch("/api/hepsiburada/sync", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? `${d.created || 0} yeni · ${d.updated || 0} güncellendi` : ERR[d.error] || d.error);
    if (d.ok) {
      const o = await fetch("/api/hepsiburada/orders", { credentials: "include" }).then((x) => x.json());
      setOrders(o.orders || []);
      loadCfg();
    }
  }

  async function push(slug?: string) {
    setBusy(slug || "all");
    setMsg("");
    const r = await fetch(slug ? "/api/hepsiburada/push" : "/api/hepsiburada/push-all", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slug ? { slug } : {}),
    });
    const d = await r.json();
    setBusy("");
    setMsg(d.ok ? (slug ? "Stok gönderildi" : "Tüm stoklar gönderildi") : ERR[d.error] || d.error);
    loadCfg();
  }

  const connected = !!(cfg?.hasKey && cfg?.enabled);

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Hepsiburada</h1>
          <p className="ps-sub">
            {cfg?.lastSync ? `Son çekim ${when(cfg.lastSync)}` : "Henüz çekim yok"}
            {cfg?.lastError ? ` · ${cfg.lastError}` : ""}
          </p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn" disabled={!!busy} onClick={sync}>
            <RefreshCw size={14} /> Siparişleri çek
          </button>
        </div>
      </div>
      <div className="ps-tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-tab" + (tab === t.id ? " is-on" : "")} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "baglanti" && (
        <article className="ps-card">
          <h2>Bağlantı</h2>
          <p className="ps-sub">Satıcı paneli → Entegrasyon bilgileri. Merchant ID GUID, kullanıcı ve şifre Basic Auth.</p>
          <label className="ps-check">
            <input type="checkbox" checked={!!cfg?.enabled} onChange={(e) => setCfg(cfg ? { ...cfg, enabled: e.target.checked } : cfg)} />
            Entegrasyonu aç
          </label>
          <label className="ps-check">
            <input type="checkbox" checked={cfg?.live !== false} onChange={(e) => setCfg(cfg ? { ...cfg, live: e.target.checked } : cfg)} />
            Canlı ortam (kapalıysa SIT)
          </label>
          <label className="ps-check">
            <input type="checkbox" checked={cfg?.autoPush !== false} onChange={(e) => setCfg(cfg ? { ...cfg, autoPush: e.target.checked } : cfg)} />
            Stok değişince Hepsiburada’yı güncelle
          </label>
          <label className="ps-lab">Merchant ID</label>
          <input className="ps-input" value={merchantId} onChange={(e) => setMerchantId(e.target.value)} />
          <label className="ps-lab">Kullanıcı adı</label>
          <input className="ps-input" value={username} onChange={(e) => setUsername(e.target.value)} />
          <label className="ps-lab">Şifre</label>
          <input className="ps-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={cfg?.hasKey ? "•••• (değiştirmek için yaz)" : ""} />
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn" disabled={!!busy} onClick={test}>Dene</button>
            <button type="button" className="ps-btn ps-btn-dark" disabled={!!busy} onClick={save}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "siparis" && (
        <article className="ps-card">
          <h2>HB siparişleri</h2>
          {!connected && <p className="ps-sub">Bağlantı yok. Ayarlar’dan kur.</p>}
          <table className="ps-table">
            <thead>
              <tr><th>Sipariş</th><th>Müşteri</th><th>Tutar</th><th>Durum</th><th /></tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.orderNumber}>
                  <td>{o.orderNumber}</td>
                  <td>{o.order?.customer?.name || "—"}</td>
                  <td>{o.order ? tl(o.order.total) : "—"}</td>
                  <td>{o.order?.status || o.status}</td>
                  <td>{o.orderId && <Link className="ps-more" to={`/ps-admin/siparisler/${o.orderId}`}>Aç</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!orders.length && <p className="ps-empty">Kayıt yok</p>}
        </article>
      )}

      {tab === "urun" && (
        <article className="ps-card">
          <h2>Seçili ürün paylaşımı</h2>
          <p className="ps-sub" style={{ marginBottom: 12 }}>Barkod veya SKU, Hepsiburada MerchantSku ile eşleşir.</p>
          <SharePicker
            products={prods}
            shareSlugs={cfg?.shareSlugs ?? null}
            shareFields={cfg?.shareFields || { product: true, price: true, stock: true }}
            busy={!!busy}
            onChange={(next) => save(next, true)}
            onPush={() => push()}
          />
          <table className="ps-table" style={{ marginTop: 18 }}>
            <thead>
              <tr><th>Ürün</th><th>SKU</th><th>Stok</th><th /></tr>
            </thead>
            <tbody>
              {prods.filter((p) => p.status === "published").map((p) => (
                <tr key={p.slug}>
                  <td>{p.name}</td>
                  <td>{p.barcode || p.sku || p.slug}</td>
                  <td>{p.stock}</td>
                  <td>
                    <button type="button" className="ps-btn" disabled={!!busy} onClick={() => push(p.slug)}>Gönder</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      )}
    </div>
  );
}
