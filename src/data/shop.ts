import { PRODUCTS, KIND_LABEL, type Kind, type Product, productBySlug, featuredProducts } from "./products";

export type ShopProduct = Product & {
  price: number;
  listPrice?: number;
  volume: string;
  stock?: number;
  stockMode?: "in_stock" | "out" | "preorder";
};

const PRICE: Record<string, number> = {
  "gul-yagi": 549,
  "lavanta-yagi": 429,
  "argan-yagi": 469,
  "jojoba-yagi": 389,
  "cay-agaci-yagi": 349,
  "vanilya-yagi": 399,
  "masaj-yagi": 329,
  "sac-bakim-yagi": 359,
};

export const SHOP: ShopProduct[] = PRODUCTS.map((p) => ({
  ...p,
  price: PRICE[p.slug] ?? (p.kind === "ucucu" ? 379 : p.kind === "karisim" ? 329 : 359),
  volume: p.kind === "ucucu" ? "10 ml" : p.kind === "karisim" ? "100 ml" : "50 ml",
}));

export { KIND_LABEL, type Kind, type Product, productBySlug, featuredProducts };

export function shopBySlug(slug: string) {
  return SHOP.find((p) => p.slug === slug);
}

export { money } from "../shop/currency";

export const CATS = [
  { id: "ucucu", title: "Uçucu yağlar", image: "/images/lavanta-yagi.jpeg", hint: "Aromaterapi" },
  { id: "sabit", title: "Sabit yağlar", image: "/images/argan-yagi.jpeg", hint: "Soğuk sıkım" },
  { id: "cilt", title: "Cilt bakımı", image: "/images/gul-yagi.jpeg", hint: "Yüz & vücut" },
  { id: "sac", title: "Saç bakımı", image: "/images/sac-bakim-yagi.jpeg", hint: "Besleyici" },
  { id: "masaj", title: "Masaj", image: "/images/masaj-yagi.jpeg", hint: "Rahatlama" },
  { id: "karisim", title: "Karışımlar", image: "/images/selulit-karsiti-yagi.jpeg", hint: "Hazır bakım" },
] as const;
