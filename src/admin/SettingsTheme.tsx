import { useEffect, useState } from "react";
import { DEFAULT_CONFIG, DEFAULT_SHOP } from "../shop/defaults";
import { PICKER_THEMES, themeById } from "../shop/themes";
import type { ShopConfig } from "../shop/types";
import bioPreview from "./previews/biointense.jpg";
import hearthPreview from "./previews/hearth.jpg";
import lumenPreview from "./previews/lumen.jpg";
import marketPreview from "./previews/market.jpg";
import simplyPreview from "./previews/simply.jpg";
import velvetPreview from "./previews/velvet.jpg";

const PREVIEWS: Record<string, string> = {
  "sage-earth": bioPreview,
  hearth: hearthPreview,
  lumen: lumenPreview,
  simply: simplyPreview,
  velvet: velvetPreview,
  market: marketPreview,
};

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
          <p className="ps-sub">Görseldeki temayı seçip Değiştir’e basın. Vitrin o tasarıma geçer.</p>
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
            <span className="ps-theme-shot">
              <img src={PREVIEWS[t.id]} alt={t.name} />
            </span>
            <span className="ps-theme-meta">
              <span>
                <strong>{t.name}</strong>
                {t.hint ? <small>{t.hint}</small> : null}
              </span>
              {saved === t.id && <em className="ps-pill ps-pill-ok">Aktif</em>}
            </span>
          </button>
        ))}
      </div>
    </article>
  );
}
