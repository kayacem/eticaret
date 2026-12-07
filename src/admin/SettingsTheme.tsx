import { useEffect, useState } from "react";
import { DEFAULT_CONFIG, DEFAULT_SHOP } from "../shop/defaults";
import { applyTheme, THEMES } from "../shop/themes";
import type { ShopConfig } from "../shop/types";

export default function SettingsTheme() {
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

  useEffect(() => {
    applyTheme(cfg.theme);
  }, [cfg.theme]);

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
    setMsg(r.ok ? "Kaydedildi. Mağazayı yenileyin." : "Kayıt başarısız");
  }

  return (
    <>
      <article className="ps-card">
        <div className="ps-head" style={{ marginBottom: 8 }}>
          <div>
            <h2>Site teması</h2>
            <p className="ps-sub">Seçince vitrin bu temaya geçer.</p>
          </div>
          <button type="button" disabled={busy} onClick={save} className="ps-btn ps-btn-dark">
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
        {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
        <div className="ps-theme-grid">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCfg((x) => ({ ...x, theme: t.id }))}
              className={"ps-theme" + (cfg.theme === t.id ? " is-on" : "")}
            >
              <div className="ps-swatches">
                {["--color-forest", "--color-sage", "--color-clay", "--color-cream"].map((k) => (
                  <span key={k} style={{ background: t.vars[k] }} />
                ))}
              </div>
              <div>{t.name}</div>
              <div className="ps-sub">{t.hint}</div>
            </button>
          ))}
        </div>
      </article>
    </>
  );
}
