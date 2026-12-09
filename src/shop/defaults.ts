import type { ShopConfig, ShopSettings } from "./types";

export const DEFAULT_SHOP: ShopSettings = {
  logo: "",
  favicon: "",
  currency: "TRY",
  vatDefault: 20,
  vatRates: [0, 1, 10, 20],
  pricesIncludeVat: true,
  locale: "tr",
  languages: [
    { id: "tr", label: "Türkçe", enabled: true },
    { id: "en", label: "English", enabled: true },
  ],
  maintenance: false,
  maintenanceMsg: "Mağaza kısa süreliğine bakımda. Lütfen sonra tekrar deneyin.",
  social: { instagram: "", facebook: "", twitter: "", youtube: "", tiktok: "", linkedin: "" },
  contact: { phone: "", email: "", whatsapp: "", address: "", hours: "", map: "" },
  invoice: { title: "", taxOffice: "", taxNo: "", mersis: "", tradeReg: "", address: "", city: "", email: "", phone: "" },
  colors: { forest: "", sage: "", clay: "", cream: "", paper: "", ink: "" },
};

export const DEFAULT_CONFIG: ShopConfig = {
  theme: "sage-earth",
  brand: {
    name: "",
    tagline: "",
    email: "",
    whatsapp: "",
    promoBar: "",
  },
  campaign: {
    enabled: false,
    kicker: "",
    title: "",
    cta: "",
    href: "/magaza",
    image: "",
  },
  shop: DEFAULT_SHOP,
};
