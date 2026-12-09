export type Campaign = {
  enabled: boolean;
  kicker: string;
  title: string;
  cta: string;
  href: string;
  image: string;
};

export type Brand = {
  name: string;
  tagline: string;
  email: string;
  whatsapp: string;
  promoBar: string;
};

export type ShopLang = { id: string; label: string; enabled: boolean };

export type ShopSettings = {
  logo: string;
  favicon: string;
  currency: string;
  vatDefault: number;
  vatRates: number[];
  pricesIncludeVat: boolean;
  locale: string;
  languages: ShopLang[];
  maintenance: boolean;
  maintenanceMsg: string;
  social: {
    instagram: string;
    facebook: string;
    twitter: string;
    youtube: string;
    tiktok: string;
    linkedin: string;
  };
  contact: {
    phone: string;
    email: string;
    whatsapp: string;
    address: string;
    hours: string;
    map: string;
  };
  invoice: {
    title: string;
    taxOffice: string;
    taxNo: string;
    mersis: string;
    tradeReg: string;
    address: string;
    city: string;
    email: string;
    phone: string;
  };
  colors: {
    forest: string;
    sage: string;
    clay: string;
    cream: string;
    paper: string;
    ink: string;
  };
};

export type ShopConfig = {
  theme: string;
  brand: Brand;
  campaign: Campaign;
  shop: ShopSettings;
};

export type ThemeHome = "biointense" | "hearth" | "lumen" | "simply" | "velvet" | "market";
export type ThemeHeader = "classic" | "cta" | "editorial" | "mark" | "search";
export type ThemeCard = "outline" | "solid" | "quiet";

export type ThemeTokens = {
  id: string;
  name: string;
  hint: string;
  layout: "full" | "framed";
  home: ThemeHome;
  header: ThemeHeader;
  card: ThemeCard;
  picker?: boolean;
  fontDisplay: string;
  fontSerif: string;
  fontSans?: string;
  btnRadius: string;
  vars: Record<string, string>;
};
