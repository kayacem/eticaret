import { createContext, useContext, type ReactNode } from "react";

export const PAGES = [
  { id: "home", label: "Dashboard", to: "/ps-admin" },
  { id: "products", label: "Ürünler", to: "/ps-admin/urunler" },
  { id: "orders", label: "Siparişler", to: "/ps-admin/siparisler" },
  { id: "customers", label: "Müşteriler", to: "/ps-admin/musteriler" },
  { id: "stock", label: "Stok ve Depo", to: "/ps-admin/stok" },
  { id: "campaigns", label: "Kampanyalar", to: "/ps-admin/kampanyalar" },
  { id: "payments", label: "Ödemeler", to: "/ps-admin/odemeler" },
  { id: "shipping", label: "Kargo", to: "/ps-admin/kargo" },
  { id: "trendyol", label: "Trendyol", to: "/ps-admin/trendyol" },
  { id: "hepsiburada", label: "Hepsiburada", to: "/ps-admin/hepsiburada" },
  { id: "ilan", label: "Tek tıkla ilan", to: "/ps-admin/ilan" },
  { id: "einvoice", label: "E-fatura", to: "/ps-admin/e-fatura" },
  { id: "content", label: "İçerik Yönetimi", to: "/ps-admin/icerik" },
  { id: "reviews", label: "Yorumlar", to: "/ps-admin/yorumlar" },
  { id: "questions", label: "Ürün soruları", to: "/ps-admin/sorular" },
  { id: "reports", label: "Raporlar", to: "/ps-admin/raporlar" },
  { id: "seo", label: "SEO", to: "/ps-admin/seo" },
  { id: "notify", label: "Bildirimler", to: "/ps-admin/bildirimler" },
  { id: "settings", label: "Ayarlar", to: "/ps-admin/ayarlar" },
] as const;

export type PageId = (typeof PAGES)[number]["id"];

export const ROLES = [
  { id: "admin", label: "Süper Admin", hint: "Tüm panel", pages: PAGES.map((p) => p.id) },
  { id: "products", label: "Ürün Yöneticisi", hint: "Ürün ve stok", pages: ["home", "products", "stock", "trendyol", "hepsiburada", "ilan", "questions", "notify"] },
  { id: "orders", label: "Sipariş Yöneticisi", hint: "Sipariş ve kargo", pages: ["home", "orders", "shipping", "customers", "trendyol", "hepsiburada", "ilan", "questions", "notify"] },
  { id: "content", label: "İçerik Editörü", hint: "Sayfa ve blog", pages: ["home", "content", "seo", "campaigns", "reviews", "questions", "notify"] },
  { id: "finance", label: "Muhasebe", hint: "Ödeme ve raporlar", pages: ["home", "payments", "reports", "orders", "einvoice", "notify"] },
  { id: "staff", label: "Özel yetki", hint: "Sayfa bazlı erişim", pages: ["home", "orders", "notify"] },
] as const;

export type RoleId = (typeof ROLES)[number]["id"];

export type AdminUser = {
  id: string;
  username: string;
  name: string;
  role: RoleId | string;
  pages: string[];
  pagesOverride?: boolean;
  active: boolean;
  totp?: boolean;
  require2fa?: boolean;
  lastLoginAt?: string;
};

type Auth = {
  user: AdminUser | null;
  can: (page: string) => boolean;
  isAdmin: boolean;
};

const Ctx = createContext<Auth>({ user: null, can: () => false, isAdmin: false });

export function AuthProvider({ user, children }: { user: AdminUser | null; children: ReactNode }) {
  const isAdmin = user?.role === "admin";
  const can = (page: string) => {
    if (!user) return false;
    if (isAdmin) return true;
    return user.pages.includes(page);
  };
  return <Ctx.Provider value={{ user, can, isAdmin }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}

export function roleLabel(id: string) {
  return ROLES.find((r) => r.id === id)?.label || id;
}

export function pageOf(pathname: string): PageId {
  if (pathname.startsWith("/ps-admin/siparisler") || pathname.startsWith("/ps-admin/iadeler") || pathname.startsWith("/ps-admin/etiketler")) return "orders";
  if (pathname.startsWith("/ps-admin/odemeler") || pathname.startsWith("/ps-admin/ayarlar/odemeler")) return "payments";
  if (pathname.startsWith("/ps-admin/kargo") || pathname.startsWith("/ps-admin/gonderiler")) return "shipping";
  if (pathname.startsWith("/ps-admin/trendyol")) return "trendyol";
  if (pathname.startsWith("/ps-admin/hepsiburada")) return "hepsiburada";
  if (pathname.startsWith("/ps-admin/ilan")) return "ilan";
  if (pathname.startsWith("/ps-admin/e-fatura")) return "einvoice";
  if (pathname.startsWith("/ps-admin/urunler") || pathname.startsWith("/ps-admin/kategoriler")) return "products";
  if (pathname.startsWith("/ps-admin/stok")) return "stock";
  if (pathname.startsWith("/ps-admin/musteriler") || pathname.startsWith("/ps-admin/uyeler")) return "customers";
  if (pathname.startsWith("/ps-admin/yorumlar")) return "reviews";
  if (pathname.startsWith("/ps-admin/sorular")) return "questions";
  if (pathname.startsWith("/ps-admin/kampanyalar") || pathname.startsWith("/ps-admin/pazarlama")) return "campaigns";
  if (pathname.startsWith("/ps-admin/icerik") || pathname.startsWith("/ps-admin/yasal")) return "content";
  if (pathname.startsWith("/ps-admin/seo")) return "seo";
  if (pathname.startsWith("/ps-admin/bildirimler")) return "notify";
  if (pathname.startsWith("/ps-admin/raporlar")) return "reports";
  if (pathname.startsWith("/ps-admin/kullanicilar") || pathname.startsWith("/ps-admin/ayarlar/kullanicilar")) return "settings";
  if (pathname.startsWith("/ps-admin/ayarlar")) return "settings";
  return "home";
}

export function firstAllowed(user: AdminUser | null) {
  if (!user) return "/ps-admin";
  if (user.role === "admin") return "/ps-admin";
  const hit = PAGES.find((p) => user.pages.includes(p.id));
  return hit?.to || "/ps-admin";
}
