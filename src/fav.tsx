import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const KEY = "shop_favs";
const Ctx = createContext<{ slugs: string[]; has: (s: string) => boolean; toggle: (s: string) => void } | null>(null);

function read(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw.map(String).filter(Boolean).slice(0, 80) : [];
  } catch {
    return [];
  }
}

export function FavProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>(read);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(slugs));
  }, [slugs]);
  const value = useMemo(
    () => ({
      slugs,
      has: (s: string) => slugs.includes(s),
      toggle: (s: string) =>
        setSlugs((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [s, ...prev].slice(0, 80))),
    }),
    [slugs],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFav() {
  const v = useContext(Ctx);
  if (!v) throw new Error("FavProvider");
  return v;
}
