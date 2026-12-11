export type CmsSlide = {
  id: string;
  enabled: boolean;
  kicker: string;
  title: string;
  text: string;
  image: string;
  href: string;
  cta: string;
  sort?: number;
};

export type CmsBanner = {
  id: string;
  enabled: boolean;
  kicker: string;
  title: string;
  cta: string;
  href: string;
  image: string;
  sort?: number;
};

export type CmsPost = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  image: string;
  at: string;
  published: boolean;
};

export type CmsLink = { to: string; label: string; enabled?: boolean };
export type CmsFaq = { q: string; a: string };
export type CmsPage = { title: string; body: string; sample?: boolean };

export type Cms = {
  hero: {
    kicker: string;
    title: string;
    text: string;
    cta: string;
    ctaHref: string;
    secondary: string;
    secondaryHref: string;
    image: string;
    badgeImage: string;
    badgeTitle: string;
    badgeSub: string;
    customers: string;
    trust1Title: string;
    trust1Text: string;
    trust2Title: string;
    trust2Text: string;
  };
  slides: CmsSlide[];
  sections: {
    tiles: boolean;
    slider: boolean;
    values: boolean;
    categories: boolean;
    campaign: boolean;
    arrivals: boolean;
    valuesTitle: string;
    catsTitle: string;
    arrivalsTitle: string;
  };
  values: { t: string; d: string }[];
  banners: CmsBanner[];
  about: {
    kicker: string;
    title: string;
    body: string;
    image: string;
    valuesTitle: string;
    missionTitle: string;
    mission: string;
    visionTitle: string;
    vision: string;
    socialTitle: string;
    social: string;
    founderTitle: string;
    founderLead: string;
    founderBody: string;
    founderName: string;
    founderRole: string;
    founderImage: string;
    marketTitle: string;
  };
  contact: {
    kicker: string;
    title: string;
    text: string;
    address: string;
    hours: string;
  };
  faq: CmsFaq[];
  terms: CmsPage;
  privacy: CmsPage;
  kvkk: CmsPage;
  distance: CmsPage;
  shipping: CmsPage;
  returns: CmsPage;
  posts: CmsPost[];
  menu: CmsLink[];
  footer: {
    col1Title: string;
    col1Text: string;
    col2Title: string;
    col2Text: string;
    col3Title: string;
    col3Text: string;
    col3Href: string;
    col3Cta: string;
    links: { to: string; label: string }[];
  };
};

export const EMPTY_CMS: Cms = {
  hero: {
    kicker: "",
    title: "",
    text: "",
    cta: "Koleksiyonu keşfet",
    ctaHref: "/magaza",
    secondary: "Hikâyemiz",
    secondaryHref: "/kurumsal",
    image: "",
    badgeImage: "",
    badgeTitle: "",
    badgeSub: "",
    customers: "",
    trust1Title: "",
    trust1Text: "",
    trust2Title: "",
    trust2Text: "",
  },
  slides: [],
  sections: {
    tiles: true,
    slider: true,
    values: true,
    categories: true,
    campaign: true,
    arrivals: true,
    valuesTitle: "",
    catsTitle: "Kategoriye göre alışveriş",
    arrivalsTitle: "Yeni gelenler",
  },
  values: [],
  banners: [],
  about: {
    kicker: "Kurumsal",
    title: "",
    body: "",
    image: "",
    valuesTitle: "Değerlerimiz",
    missionTitle: "Misyonumuz",
    mission: "",
    visionTitle: "Vizyonumuz",
    vision: "",
    socialTitle: "Sosyal sorumluluk",
    social: "",
    founderTitle: "Kurucumuzdan mesaj",
    founderLead: "",
    founderBody: "",
    founderName: "",
    founderRole: "",
    founderImage: "",
    marketTitle: "Pazaryerleri",
  },
  contact: { kicker: "İletişim", title: "Bize yazın", text: "", address: "", hours: "" },
  faq: [],
  terms: { title: "Kullanım koşulları", body: "" },
  privacy: { title: "Gizlilik", body: "" },
  kvkk: { title: "KVKK aydınlatma", body: "" },
  distance: { title: "Mesafeli satış sözleşmesi", body: "" },
  shipping: { title: "Teslimat ve kargo", body: "" },
  returns: { title: "İptal ve iade", body: "" },
  posts: [],
  menu: [
    { to: "/", label: "Anasayfa", enabled: true },
    { to: "/magaza", label: "Mağaza", enabled: true },
    { to: "/kurumsal", label: "Kurumsal", enabled: true },
    { to: "/iletisim", label: "İletişim", enabled: true },
  ],
  footer: {
    col1Title: "Kargo",
    col1Text: "",
    col2Title: "Bülten",
    col2Text: "",
    col3Title: "",
    col3Text: "",
    col3Href: "/kurumsal",
    col3Cta: "Daha fazla",
    links: [],
  },
};
