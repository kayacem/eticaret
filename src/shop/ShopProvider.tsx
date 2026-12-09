import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { setMoney } from "./currency";
import { DEFAULT_CONFIG, DEFAULT_SHOP } from "./defaults";
import { applyColors, applyTheme } from "./themes";
import type { ShopConfig } from "./types";

const Ctx = createContext<ShopConfig>(DEFAULT_CONFIG);
const ReadyCtx = createContext(false);

function merge(data: Partial<ShopConfig> | null): ShopConfig {
  if (!data) return DEFAULT_CONFIG;
  return {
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
      languages: data.shop?.languages?.length ? data.shop.languages : DEFAULT_SHOP.languages,
      vatRates: data.shop?.vatRates?.length ? data.shop.vatRates : DEFAULT_SHOP.vatRates,
    },
  };
}

function withLocale(cfg: ShopConfig): ShopConfig {
  try {
    const loc = localStorage.getItem("shop_locale") || "";
    if (loc && cfg.shop.languages.some((l) => l.id === loc && l.enabled)) {
      return { ...cfg, shop: { ...cfg.shop, locale: loc } };
    }
  } catch {
    /* */
  }
  return cfg;
}

function applyShop(cfg: ShopConfig) {
  applyTheme(cfg.theme);
  applyColors(cfg.shop.colors);
  const moneyLoc =
    cfg.shop.currency === "USD" ? "en-US" : cfg.shop.currency === "EUR" ? "de-DE" : cfg.shop.currency === "GBP" ? "en-GB" : "tr-TR";
  const symbol = cfg.shop.currency === "USD" ? "$" : cfg.shop.currency === "EUR" ? "€" : cfg.shop.currency === "GBP" ? "£" : "₺";
  setMoney({ locale: moneyLoc, symbol });
  document.documentElement.lang = cfg.shop.locale || "tr";
  let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
  if (cfg.shop.favicon) {
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = cfg.shop.favicon;
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<ShopConfig>(DEFAULT_CONFIG);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch(`/config.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const next = withLocale(merge(data));
        setCfg(next);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    applyShop(cfg);
  }, [cfg]);

  return (
    <Ctx.Provider value={cfg}>
      <ReadyCtx.Provider value={ready}>{children}</ReadyCtx.Provider>
    </Ctx.Provider>
  );
}

export function useShop() {
  return useContext(Ctx);
}

export function useShopReady() {
  return useContext(ReadyCtx);
}
