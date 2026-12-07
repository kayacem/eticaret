const DICT: Record<string, Record<string, string>> = {
  tr: {
    store: "Mağaza",
    cart: "Sepet",
    contact: "İletişim",
    about: "Kurumsal",
    search: "Ara",
    home: "Anasayfa",
    rights: "Tüm hakları saklıdır.",
    maint: "Bakımdayız",
    admin: "Yönetim paneli",
    signup: "Kaydol",
  },
  en: {
    store: "Shop",
    cart: "Cart",
    contact: "Contact",
    about: "About",
    search: "Search",
    home: "Home",
    rights: "All rights reserved.",
    maint: "We’ll be back soon",
    admin: "Admin",
    signup: "Join",
  },
};

export function t(locale: string, key: string) {
  const loc = DICT[locale] ? locale : "tr";
  return DICT[loc][key] || DICT.tr[key] || key;
}
