import { useEffect, useState, type ReactNode } from "react";
import { DEFAULT_CONFIG, DEFAULT_SHOP } from "../shop/defaults";
import type { ShopConfig } from "../shop/types";

export default function SettingsBrand() {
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

  const b = cfg.brand;

  return (
    <article className="ps-card">
      <div className="ps-head" style={{ marginBottom: 8 }}>
        <h2>Marka</h2>
        <button type="button" disabled={busy} onClick={save} className="ps-btn ps-btn-dark">
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
      <div className="ps-fields" style={{ marginTop: 8 }}>
        <Field label="İsim">
          <input value={b.name} onChange={(e) => setCfg((x) => ({ ...x, brand: { ...b, name: e.target.value } }))} className="ps-input" />
        </Field>
        <Field label="Alt yazı">
          <input value={b.tagline} onChange={(e) => setCfg((x) => ({ ...x, brand: { ...b, tagline: e.target.value } }))} className="ps-input" />
        </Field>
        <Field label="Üst bant">
          <input value={b.promoBar} onChange={(e) => setCfg((x) => ({ ...x, brand: { ...b, promoBar: e.target.value } }))} className="ps-input" />
        </Field>
        <Field label="WhatsApp (90…)">
          <input value={b.whatsapp} onChange={(e) => setCfg((x) => ({ ...x, brand: { ...b, whatsapp: e.target.value } }))} className="ps-input" />
        </Field>
        <Field label="E-posta">
          <input value={b.email} onChange={(e) => setCfg((x) => ({ ...x, brand: { ...b, email: e.target.value } }))} className="ps-input" />
        </Field>
      </div>
    </article>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label>
      <span className="ps-lab">{label}</span>
      {children}
    </label>
  );
}
