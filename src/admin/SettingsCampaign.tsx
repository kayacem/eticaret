import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DEFAULT_CONFIG, DEFAULT_SHOP } from "../shop/defaults";
import type { ShopConfig } from "../shop/types";

export default function SettingsCampaign() {
  const [cfg, setCfg] = useState<ShopConfig>(DEFAULT_CONFIG);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/config.json?t=${Date.now()}`)
      .then((r) => r.json())
      .then((data) =>
        setCfg({
          ...DEFAULT_CONFIG,
          ...data,
          brand: { ...DEFAULT_CONFIG.brand, ...data.brand },
          campaign: { ...DEFAULT_CONFIG.campaign, ...data.campaign },
          shop: {
            ...DEFAULT_SHOP,
            ...data.shop,
            social: { ...DEFAULT_SHOP.social, ...data.shop?.social },
            contact: { ...DEFAULT_SHOP.contact, ...data.shop?.contact },
            invoice: { ...DEFAULT_SHOP.invoice, ...data.shop?.invoice },
            colors: { ...DEFAULT_SHOP.colors, ...data.shop?.colors },
          },
        }),
      )
      .catch(() => {});
  }, []);

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(cfg),
    });
    setBusy(false);
    setMsg(r.ok ? "Kaydedildi." : "Kayıt başarısız");
  }

  async function onImage(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const data = await fileToB64(file);
    const r = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name: file.name, data }),
    });
    const d = await r.json();
    setBusy(false);
    if (d.url) setCfg((c) => ({ ...c, campaign: { ...c.campaign, image: d.url } }));
    else setMsg(d.error || "Yükleme başarısız");
  }

  const c = cfg.campaign;

  return (
    <article className="ps-card">
      <div className="ps-head" style={{ marginBottom: 8 }}>
        <div>
          <h2>Kampanya</h2>
          <p className="ps-sub">
            Yedek tek banner. Anasayfa kampanyaları <Link to="/ps-admin/icerik">İçerik → Banner</Link> üzerinden yönetilir.
          </p>
        </div>
        <button type="button" disabled={busy} onClick={save} className="ps-btn ps-btn-dark">
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
      <label className="ps-check">
        <input
          type="checkbox"
          checked={c.enabled}
          onChange={(e) => setCfg((x) => ({ ...x, campaign: { ...c, enabled: e.target.checked } }))}
        />
        Kampanyayı göster
      </label>
      {c.image && <img src={c.image} alt="" className="ps-camp-img" />}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onImage(e.target.files?.[0])} />
      <div className="ps-fields">
        <label>
          <span className="ps-lab">Üst satır</span>
          <textarea className="ps-input ps-area" rows={2} value={c.kicker} onChange={(e) => setCfg((x) => ({ ...x, campaign: { ...c, kicker: e.target.value } }))} />
        </label>
        <label>
          <span className="ps-lab">Başlık</span>
          <textarea className="ps-input ps-area" rows={2} value={c.title} onChange={(e) => setCfg((x) => ({ ...x, campaign: { ...c, title: e.target.value } }))} />
        </label>
        <label>
          <span className="ps-lab">Buton yazısı</span>
          <input className="ps-input" value={c.cta} onChange={(e) => setCfg((x) => ({ ...x, campaign: { ...c, cta: e.target.value } }))} />
        </label>
        <label>
          <span className="ps-lab">Tıklanınca gideceği adres</span>
          <input className="ps-input" value={c.href} onChange={(e) => setCfg((x) => ({ ...x, campaign: { ...c, href: e.target.value } }))} placeholder="/magaza" />
        </label>
      </div>
    </article>
  );
}

function fileToB64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      resolve(s.includes(",") ? s.split(",")[1] : s);
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
