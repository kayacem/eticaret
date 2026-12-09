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
  contact: { phone: "", email: "info@biointense.com.tr", whatsapp: "905070069211", address: "", hours: "", map: "" },
  invoice: { title: "", taxOffice: "", taxNo: "", mersis: "", tradeReg: "", address: "", city: "", email: "", phone: "" },
  colors: { forest: "", sage: "", clay: "", cream: "", paper: "", ink: "" },
};

export const DEFAULT_CONFIG: ShopConfig = {
  theme: "sage-earth",
  brand: {
    name: "BIO INTENSE",
    tagline: "Doğal yağlar",
    email: "info@biointense.com.tr",
    whatsapp: "905070069211",
    promoBar: "499 ₺ üzeri kargo bedava · PURE20 kodu ile %20",
  },
  campaign: {
    enabled: true,
    kicker: "Cildin için iyi.\nGezegen için iyi.",
    title: "Site genelinde\n%25’e varan",
    cta: "Teklifleri gör",
    href: "/magaza",
    image: "/images/masaj-gorsel.jpg",
  },
  shop: DEFAULT_SHOP,
};
