import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type ProdRating = { slug: string; product: string; avg: number; count: number; stars: number[] };

type Ctx = {
  ready: boolean;
  avg: number;
  count: number;
  products: ProdRating[];
  of: (slug: string) => ProdRating;
  reload: () => void;
};

const empty: ProdRating = { slug: "", product: "", avg: 0, count: 0, stars: [0, 0, 0, 0, 0, 0] };

const Ctx = createContext<Ctx>({
  ready: false,
  avg: 0,
  count: 0,
  products: [],
  of: () => empty,
  reload: () => {},
});

export function ReviewsProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<ProdRating[]>([]);
  const [avg, setAvg] = useState(0);
  const [count, setCount] = useState(0);
  const [ready, setReady] = useState(false);

  const reload = useCallback(() => {
    fetch(`/api/reviews/summary?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setProducts(d.products || []);
        setAvg(d.avg || 0);
        setCount(d.count || 0);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(reload, [reload]);

  const of = useCallback(
    (slug: string) => products.find((p) => p.slug === slug) || { ...empty, slug },
    [products],
  );

  return <Ctx.Provider value={{ ready, avg, count, products, of, reload }}>{children}</Ctx.Provider>;
}

export function useReviews() {
  return useContext(Ctx);
}
