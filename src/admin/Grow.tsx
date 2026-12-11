import { useEffect, useState } from "react";
import { day, num, tl } from "./format";

type Cart = { id: string; email: string; phone: string; total: number; at: string; items: { name: string; qty: number }[] };
type Alert = { id: string; slug: string; name: string; email: string; phone: string; at: string };
type News = { email: string; at: string };
type Popup = { enabled: boolean; title: string; text: string; coupon: string; delaySec: number };
type Feat = Record<string, boolean>;

const FEATS: { id: string; label: string; hint: string }[] = [
  { id: "whatsapp", label: "WhatsApp butonu", hint: "Sağ alt sabit sohbet" },
  { id: "popup", label: "Karşılama popup", hint: "İlk ziyarette bülten penceresi" },
  { id: "newsletter", label: "Bülten formu", hint: "Footer e-posta kaydı" },
  { id: "favorites", label: "Favoriler", hint: "Kalp ve /favoriler sayfası" },
  { id: "related", label: "Birlikte alınanlar", hint: "Ürün ve sepet önerileri" },
  { id: "stockAlert", label: "Stok bildirimi", hint: "Gelince haber ver" },
  { id: "abandonCart", label: "Terk sepet", hint: "Hatırlatma kaydı ve SMS/e-posta" },
  { id: "orderTrack", label: "Sipariş takip", hint: "Müşteri sipariş sorgusu" },
  { id: "bulkDiscount", label: "Katlı indirim", hint: "Çok al az öde kampanyaları" },
  { id: "hepsiburada", label: "Hepsiburada", hint: "Sipariş çek / stok gönder" },
  { id: "einvoice", label: "E-fatura / e-arşiv", hint: "Paraşüt veya siparişten belge kes" },
  { id: "members", label: "Üyelik", hint: "Kayıt, giriş, Google ve aktivasyon e-postası" },
];

export default function Grow() {
  const [tab, setTab] = useState<"feat" | "popup" | "carts" | "alerts" | "mail">("feat");
  const [popup, setPopup] = useState<Popup>({ enabled: true, title: "", text: "", coupon: "", delaySec: 8 });
  const [feat, setFeat] = useState<Feat>({});
  const [carts, setCarts] = useState<Cart[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [counts, setCounts] = useState({ newsletter: 0, alert: 0, cart: 0 });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    fetch("/api/grow", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d.popup) setPopup(d.popup);
        if (d.features) setFeat(d.features);
        setCarts(d.carts || []);
        setAlerts(d.alerts || []);
        setNews(d.newsletter || []);
        setCounts({ newsletter: d.newsletterCount || 0, alert: d.alertCount || 0, cart: d.cartCount || 0 });
      })
      .catch(() => {});
  }

  useEffect(load, []);

  async function savePopup() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/grow/popup", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ popup }),
    });
    setBusy(false);
    if (!r.ok) {
      setMsg("Kaydedilemedi");
      return;
    }
    setMsg("Popup kaydedildi");
    load();
  }

  async function saveFeat() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/grow/features", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ features: feat }),
    });
    setBusy(false);
    if (!r.ok) {
      setMsg("Kaydedilemedi");
      return;
    }
    setMsg("Özellikler kaydedildi");
    load();
  }

  async function remind(id: string) {
    setBusy(true);
    setMsg("");
    const r = await fetch(`/api/grow/remind/${encodeURIComponent(id)}`, { method: "POST", credentials: "include" });
    setBusy(false);
    if (!r.ok) {
      setMsg("Gönderilemedi");
      return;
    }
    setMsg("Hatırlatma gönderildi");
    load();
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Pazarlama</h1>
          <p className="ps-sub">Dönüşüm araçları, katlı indirim, Hepsiburada ve e-fatura — hepsi buradan açılıp kapanır.</p>
        </div>
      </div>
      <div className="ps-kpis cols-6">
        <div className="ps-kpi">
          <div className="ps-k">Terk sepet</div>
          <div className="ps-kpi-v">{num(counts.cart)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Stok bildirimi</div>
          <div className="ps-kpi-v">{num(counts.alert)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Bülten</div>
          <div className="ps-kpi-v">{num(counts.newsletter)}</div>
        </div>
      </div>
      <div className="ps-tabs">
        {([
          ["feat", "Özellikler"],
          ["popup", "Popup"],
          ["carts", "Sepet terk"],
          ["alerts", "Stok bildirimi"],
          ["mail", "Bülten"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" className={"ps-tab" + (tab === id ? " is-on" : "")} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "feat" && (
        <article className="ps-card">
          <h2>Açık / kapalı</h2>
          <p className="ps-sub">Kapalı olan vitrinde ve ilgili API’de görünmez. Hepsiburada ve e-fatura sayfalarındaki anahtar da burayla senkron.</p>
          <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
            {FEATS.map((f) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #f1f3f5" }}>
                <div>
                  <b>{f.label}</b>
                  <p className="ps-sub">{f.hint}</p>
                </div>
                <button
                  type="button"
                  className={"ps-switch" + (feat[f.id] !== false ? " is-on" : "")}
                  aria-label={f.label}
                  onClick={() => setFeat({ ...feat, [f.id]: feat[f.id] === false })}
                />
              </div>
            ))}
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveFeat}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "popup" && (
        <article className="ps-card">
          <h2>Karşılama popup</h2>
          <label className="ps-check">
            <input type="checkbox" checked={popup.enabled} onChange={(e) => setPopup({ ...popup, enabled: e.target.checked })} />
            Sitede göster
          </label>
          <label className="ps-lab">Başlık</label>
          <input className="ps-input" value={popup.title} onChange={(e) => setPopup({ ...popup, title: e.target.value })} />
          <label className="ps-lab">Metin</label>
          <input className="ps-input" value={popup.text} onChange={(e) => setPopup({ ...popup, text: e.target.value })} />
          <label className="ps-lab">Kupon kodu (opsiyonel)</label>
          <input className="ps-input" value={popup.coupon} onChange={(e) => setPopup({ ...popup, coupon: e.target.value.toUpperCase() })} />
          <label className="ps-lab">Gecikme (sn)</label>
          <input className="ps-input" type="number" value={popup.delaySec} onChange={(e) => setPopup({ ...popup, delaySec: Number(e.target.value) })} />
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={savePopup}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "carts" && (
        <article className="ps-card">
          <h2>Terk edilen sepetler</h2>
          <p className="ps-sub">Müşteri sepette e-posta veya telefon bıraktıysa kayıt düşer. Hatırlatma e-posta / SMS gider.</p>
          <table className="ps-table">
            <thead>
              <tr><th>Tarih</th><th>İletişim</th><th>Sepet</th><th>Tutar</th><th /></tr>
            </thead>
            <tbody>
              {carts.map((c) => (
                <tr key={c.id}>
                  <td>{day(c.at)}</td>
                  <td>{c.email || c.phone}</td>
                  <td>{(c.items || []).map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                  <td>{tl(c.total)}</td>
                  <td>
                    <button type="button" className="ps-btn" disabled={busy} onClick={() => remind(c.id)}>Hatırlat</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!carts.length && <p className="ps-empty">Kayıt yok</p>}
        </article>
      )}

      {tab === "alerts" && (
        <article className="ps-card">
          <h2>Tekrar stokta bekleyenler</h2>
          <p className="ps-sub">Ürün stoka girince otomatik e-posta veya SMS gider.</p>
          <table className="ps-table">
            <thead>
              <tr><th>Tarih</th><th>Ürün</th><th>İletişim</th></tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id}>
                  <td>{day(a.at)}</td>
                  <td>{a.name}</td>
                  <td>{a.email || a.phone}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!alerts.length && <p className="ps-empty">Bekleyen yok</p>}
        </article>
      )}

      {tab === "mail" && (
        <article className="ps-card">
          <h2>Bülten listesi</h2>
          <table className="ps-table">
            <thead>
              <tr><th>Tarih</th><th>E-posta</th></tr>
            </thead>
            <tbody>
              {news.map((n) => (
                <tr key={n.email + n.at}>
                  <td>{day(n.at)}</td>
                  <td>{n.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!news.length && <p className="ps-empty">Kayıt yok</p>}
        </article>
      )}
    </div>
  );
}
