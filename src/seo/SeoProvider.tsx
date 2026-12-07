import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

export type SeoPage = { id: string; path: string; title: string; description: string; ogImage: string };
export type SeoPublic = {
  title: string;
  description: string;
  ogImage: string;
  canonical: string;
  index: boolean;
  gsc: string;
  pages: SeoPage[];
  redirects: { from: string; to: string }[];
};

const empty: SeoPublic = {
  title: "{page} | {brand}",
  description: "",
  ogImage: "",
  canonical: "",
  index: true,
  gsc: "",
  pages: [],
  redirects: [],
};

const Ctx = createContext<SeoPublic>(empty);

export function SeoProvider({ children }: { children: ReactNode }) {
  const [seo, setSeo] = useState<SeoPublic>(empty);

  useEffect(() => {
    fetch(`/api/seo?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setSeo({ ...empty, ...d, pages: d.pages || [], redirects: d.redirects || [] }))
      .catch(() => {});
  }, []);

  return <Ctx.Provider value={seo}>{children}</Ctx.Provider>;
}

export function useSeo() {
  return useContext(Ctx);
}

function cleanPath(p: string) {
  const s = p.split("?")[0] || "/";
  return s.length > 1 ? s.replace(/\/$/, "") : s;
}

export function SeoRedirects({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { redirects } = useSeo();
  const hit = useMemo(() => {
    const p = cleanPath(pathname);
    return redirects.find((r) => r.from === p);
  }, [pathname, redirects]);
  if (hit?.to) return <Navigate to={hit.to} replace />;
  return <>{children}</>;
}
