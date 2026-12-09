import { useEffect, useState } from "react";
import { DEFAULT_CONFIG, DEFAULT_SHOP } from "../shop/defaults";
import { PICKER_THEMES, themeById } from "../shop/themes";
import type { ShopConfig } from "../shop/types";

function colorsFromTheme(id: string) {
  const v = themeById(id).vars;
  return {
    forest: v["--color-forest"],
    sage: v["--color-sage"],
    clay: v["--color-clay"],
    cream: v["--color-cream"],
    paper: v["--color-paper"],
    ink: v["--color-ink"],
  };
}

function Mini({ id }: { id: string }) {
  return (
    <div className={`th-mini th-mini--${id}`} aria-hidden>
      <i className="th-mini-bar" />
      <div className="th-mini-hero">
        <div className="th-mini-copy">
          <b />
          <b />
          <em />
        </div>
        <span className="th-mini-pic" />
      </div>
      <div className="th-mini-row">
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export default function SettingsTheme() {
  const [cfg, setCfg] = useState<ShopConfig>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/config.json?t=${Date.now()}`)
      .then((r) => r.json())
      .then((data) => {
        const next = {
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
        };
        setCfg(next);
        setSaved(next.theme);
      })
      .catch(() => {});
  }, []);

  async function save() {
    setBusy(true);
    setMsg("");
    const payload: ShopConfig = {
      ...cfg,
      shop: { ...cfg.shop, colors: colorsFromTheme(cfg.theme) },
    };
    const r = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    if (r.ok) setCfg(payload);
    setBusy(false);
    if (r.ok) {
      setSaved(cfg.theme);
      setMsg("Tema değişti. Mağazayı yenileyin.");
    } else {
      setMsg("Kayıt başarısız");
    }
  }

  return (
    <article className="ps-card">
      <div className="ps-head" style={{ marginBottom: 8 }}>
        <div>
          <h2>Site temaları</h2>
          <p className="ps-sub">Birini seçin, Değiştir’e basın. Vitrin o tasarıma geçer. Renkler Ayarlar → Sistem’den ince ayarlanır.</p>
        </div>
        <button type="button" disabled={busy || cfg.theme === saved} onClick={save} className="ps-btn ps-btn-dark">
          {busy ? "Değiştiriliyor…" : "Değiştir"}
        </button>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
      <div className="ps-theme-grid">
        {PICKER_THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCfg((x) => ({ ...x, theme: t.id }))}
            className={"ps-theme" + (cfg.theme === t.id ? " is-on" : "")}
          >
            <Mini id={t.id} />
            <div className="ps-swatches" style={{ marginTop: 10 }}>
              {["--color-forest", "--color-sage", "--color-clay", "--color-cream"].map((k) => (
                <span key={k} style={{ background: t.vars[k] }} />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
              <div>{t.name}</div>
              {saved === t.id && <span className="ps-pill ps-pill-ok">Aktif</span>}
            </div>
            <div className="ps-sub">{t.hint}</div>
          </button>
        ))}
      </div>
    </article>
  );
}
