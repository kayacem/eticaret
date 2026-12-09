import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useCatalog } from "./catalog/CatalogProvider";
import { type ShopProduct } from "./data/shop";

type Line = { slug: string; qty: number };
type LastAdded = { slug: string; at: number };

type CartCtx = {
  lines: Line[];
  add: (slug: string, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  count: number;
  items: { product: ShopProduct; qty: number }[];
  total: number;
  lastAdded: LastAdded | null;
};

const KEY = "shop_cart";
const Ctx = createContext<CartCtx | null>(null);

function readLines(): Line[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .map((x) => ({ slug: String(x?.slug || ""), qty: Math.max(1, Math.round(Number(x?.qty) || 1)) }))
      .filter((x) => x.slug)
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>(readLines);
  const [lastAdded, setLastAdded] = useState<LastAdded | null>(null);
  const { bySlug } = useCatalog();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines]);

  const value = useMemo<CartCtx>(() => {
    const items = lines
      .map((l) => {
        const product = bySlug(l.slug);
        return product ? { product, qty: l.qty } : null;
      })
      .filter((x): x is { product: ShopProduct; qty: number } => x !== null);
    const cap = (slug: string, qty: number) => {
      const p = bySlug(slug);
      if (!p || p.stockMode === "preorder") return Math.max(1, qty);
      if (p.stockMode === "out") return 0;
      if (typeof p.stock !== "number") return Math.max(1, qty);
      if (p.stock <= 0) return 0;
      return Math.min(p.stock, Math.max(1, qty));
    };
    return {
      lines,
      lastAdded,
      add: (slug, qty = 1) => {
        const p = bySlug(slug);
        const blocked = !p || p.stockMode === "out" || (p.stockMode !== "preorder" && typeof p.stock === "number" && p.stock <= 0);
        setLines((prev) => {
          const i = prev.find((x) => x.slug === slug);
          const nextQty = cap(slug, (i?.qty || 0) + qty);
          if (nextQty <= 0) return prev;
          if (i) return prev.map((x) => (x.slug === slug ? { ...x, qty: nextQty } : x));
          return [...prev, { slug, qty: nextQty }];
        });
        if (!blocked) setLastAdded({ slug, at: Date.now() });
      },
      setQty: (slug, qty) =>
        setLines((prev) => {
          const nextQty = cap(slug, qty);
          if (nextQty <= 0) return prev.filter((p) => p.slug !== slug);
          return prev.map((p) => (p.slug === slug ? { ...p, qty: nextQty } : p));
        }),
      remove: (slug) => setLines((prev) => prev.filter((p) => p.slug !== slug)),
      clear: () => setLines([]),
      count: items.reduce((s, l) => s + l.qty, 0),
      items,
      total: items.reduce((s, i) => s + i.product.price * i.qty, 0),
    };
  }, [lines, bySlug, lastAdded]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("cart");
  return c;
}
