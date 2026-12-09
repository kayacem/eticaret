import type { ThemeTokens } from "./types";

/** Yeni müşteri teması: buraya token ekle. Admin panelden id seçilir. */
export const THEMES: ThemeTokens[] = [
  {
    id: "sage-earth",
    name: "Adaçayı & Toprak",
    hint: "Nestora + Purelis karışımı (aktif)",
    layout: "full",
    vars: {
      "--color-cream": "#f7f1e8",
      "--color-paper": "#fcfaf6",
      "--color-foam": "#eef3ea",
      "--color-sand": "#e6d7c4",
      "--color-forest": "#1e3d2f",
      "--color-sage": "#5d7a58",
      "--color-moss": "#3e5c44",
      "--color-earth": "#8a5a38",
      "--color-clay": "#c47a4a",
      "--color-ink": "#111111",
      "--color-mute": "#6a6358",
    },
  },
  {
    id: "nestora",
    name: "Nestora Sıcak",
    hint: "Krem kart, toprak çerçeve",
    layout: "framed",
    vars: {
      "--color-cream": "#f4ebe0",
      "--color-paper": "#fbf7f1",
      "--color-foam": "#f0e6d8",
      "--color-sand": "#e2d0b8",
      "--color-forest": "#2a241c",
      "--color-sage": "#8a6a4a",
      "--color-moss": "#5c4632",
      "--color-earth": "#9a5a32",
      "--color-clay": "#c46a3a",
      "--color-ink": "#1a1612",
      "--color-mute": "#6e6458",
    },
  },
  {
    id: "purelis",
    name: "Purelis Yeşil",
    hint: "Soğuk adaçayı, beyaz zemin",
    layout: "full",
    vars: {
      "--color-cream": "#f4f7f2",
      "--color-paper": "#fbfcf9",
      "--color-foam": "#e6efe4",
      "--color-sand": "#d5e0d2",
      "--color-forest": "#1b3d2a",
      "--color-sage": "#4f7a55",
      "--color-moss": "#2f5a3c",
      "--color-earth": "#5a7a58",
      "--color-clay": "#3d6b4a",
      "--color-ink": "#122018",
      "--color-mute": "#5c6a60",
    },
  },
  {
    id: "atelier",
    name: "Atölye",
    hint: "Toz gül + orman (yer tutucu)",
    layout: "full",
    vars: {
      "--color-cream": "#f6efe8",
      "--color-paper": "#fbf8f5",
      "--color-foam": "#efe6e0",
      "--color-sand": "#e4d2c8",
      "--color-forest": "#3a2a28",
      "--color-sage": "#8a5a58",
      "--color-moss": "#5c3a38",
      "--color-earth": "#a05648",
      "--color-clay": "#c45c4a",
      "--color-ink": "#1a1210",
      "--color-mute": "#6a5c58",
    },
  },
  {
    id: "nocturne",
    name: "Nocturne",
    hint: "Koyu orman (yer tutucu)",
    layout: "full",
    vars: {
      "--color-cream": "#1c241c",
      "--color-paper": "#141a14",
      "--color-foam": "#243024",
      "--color-sand": "#2c382c",
      "--color-forest": "#c5d4c0",
      "--color-sage": "#8aaa88",
      "--color-moss": "#a8c4a4",
      "--color-earth": "#c4a078",
      "--color-clay": "#d4b08a",
      "--color-ink": "#e8eee6",
      "--color-mute": "#9aaa98",
    },
  },
  {
    id: "posa",
    name: "POSA",
    hint: "Siyah zemin, örnek vitrin",
    layout: "full",
    vars: {
      "--color-cream": "#f3f4ef",
      "--color-paper": "#fbfcf8",
      "--color-foam": "#eef0e6",
      "--color-sand": "#d6dac8",
      "--color-forest": "#111111",
      "--color-sage": "#5c6b32",
      "--color-moss": "#3a4420",
      "--color-earth": "#8a8a40",
      "--color-clay": "#171717",
      "--color-ink": "#111111",
      "--color-mute": "#6a6e62",
    },
  },
  {
    id: "linen",
    name: "Keten",
    hint: "Açık keten, sade (yer tutucu)",
    layout: "full",
    vars: {
      "--color-cream": "#f3efe6",
      "--color-paper": "#faf8f3",
      "--color-foam": "#eee8dc",
      "--color-sand": "#ddd4c4",
      "--color-forest": "#3a3830",
      "--color-sage": "#6a6860",
      "--color-moss": "#4a4840",
      "--color-earth": "#8a6a48",
      "--color-clay": "#a08058",
      "--color-ink": "#1c1a16",
      "--color-mute": "#6a6860",
    },
  },
];

export const DEFAULT_THEME = THEMES[0];

export function themeById(id: string) {
  return THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;
}

export function applyTheme(id: string) {
  const t = themeById(id);
  const root = document.documentElement;
  root.dataset.theme = t.id;
  root.dataset.layout = t.layout;
  for (const [k, v] of Object.entries(t.vars)) root.style.setProperty(k, v);
}

const COLOR_MAP: Record<string, string> = {
  forest: "--color-forest",
  sage: "--color-sage",
  clay: "--color-clay",
  cream: "--color-cream",
  paper: "--color-paper",
  ink: "--color-ink",
};

export function applyColors(colors?: Record<string, string> | null) {
  if (!colors) return;
  const root = document.documentElement;
  for (const [k, css] of Object.entries(COLOR_MAP)) {
    const v = String(colors[k] || "").trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(v)) root.style.setProperty(css, v);
  }
}
