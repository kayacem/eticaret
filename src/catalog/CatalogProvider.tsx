import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { CATS, SHOP, type ShopProduct } from "../data/shop";
import { sellPrice, type CatalogProduct, type Cat } from "./types";

type Ctx = {
  ready: boolean;
  cats: Cat[];
  menuCats: Cat[];
  products: CatalogProduct[];
  shop: ShopProduct[];
  bySlug: (slug: string) => ShopProduct | undefined;
  catById: (id: string) => Cat | undefined;
  catByUrl: (url: string) => Cat | undefined;
};

const Ctx = createContext<Ctx | null>(null);

function fallbackCats(): Cat[] {
  return CATS.map((c, i) => ({
    id: c.id,
    title: c.title,
    image: c.image,
    description: c.hint,
    parentId: "",
    menu: true,
    sort: i + 1,
    seoUrl: c.id,
    seoTitle: c.title,
    seoDesc: c.hint,
    ogImage: c.image,
  }));
}

function toShop(p: CatalogProduct): ShopProduct {
  return {
    slug: p.slug,
    name: p.name,
    latin: p.latin || undefined,
    kind: (p.kind || p.categoryId || "ucucu") as ShopProduct["kind"],
    featured: p.featured,
    image: p.images[0] || "",
    blurb: p.description,
    benefits: p.benefits,
    content: p.content,
    method: p.method,
    use: p.use,
    warnings: p.warnings,
    price: sellPrice(p),
    listPrice: p.price,
    volume: p.volume,
    stock: p.stock,
    stockMode: p.stockMode || (p.stock <= 0 ? "out" : "in_stock"),
  };
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const [cats, setCats] = useState<Cat[]>(fallbackCats);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [ready, setReady] = useState(false);
  const shopPath = loc.pathname.startsWith("/ps-admin") ? "admin" : loc.pathname;

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.categories) setCats(d.categories);
        if (d?.products) setProducts(d.products);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [shopPath]);

  const value = useMemo<Ctx>(() => {
    const shop = products.length ? products.map(toShop) : SHOP;
    return {
      ready,
      cats,
      menuCats: cats.filter((c) => c.menu).sort((a, b) => a.sort - b.sort),
      products,
      shop,
      bySlug: (slug) => shop.find((p) => p.slug === slug),
      catById: (id) => cats.find((c) => c.id === id),
      catByUrl: (url) => cats.find((c) => c.seoUrl === url || c.id === url),
    };
  }, [cats, products, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const c = useContext(Ctx);
  if (!c) throw new Error("catalog");
  return c;
}
