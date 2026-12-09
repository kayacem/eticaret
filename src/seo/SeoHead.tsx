import { useEffect } from "react";
import { useLocation } from "react-router-dom";

type Crumb = { name: string; path: string };
type Meta = {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: string;
  noindex?: boolean;
  gsc?: string;
  jsonld?: unknown[];
  h1?: string;
  brand?: string;
  locale?: string;
  crumbs?: Crumb[];
};

function setMeta(attr: "name" | "property", key: string, value: string) {
  if (!value) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

function setLink(rel: string, href: string) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function apply(m: Meta) {
  if (!m?.title) return;
  document.title = m.title;
  document.documentElement.lang = "tr";
  setMeta("name", "description", m.description || "");
  setMeta("name", "robots", m.noindex ? "noindex,nofollow" : "index,follow");
  if (m.gsc) setMeta("name", "google-site-verification", m.gsc);
  setLink("canonical", m.url || "");
  setMeta("property", "og:locale", m.locale || "tr_TR");
  setMeta("property", "og:site_name", m.brand || "BIO INTENSE");
  setMeta("property", "og:type", m.type === "product" ? "product" : m.type === "article" ? "article" : "website");
  setMeta("property", "og:title", m.title);
  setMeta("property", "og:description", m.description || "");
  setMeta("property", "og:url", m.url || "");
  if (m.image) {
    setMeta("property", "og:image", m.image);
    setMeta("property", "og:image:alt", m.h1 || m.title);
    setMeta("name", "twitter:image", m.image);
  }
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", m.title);
  setMeta("name", "twitter:description", m.description || "");

  const prev = document.getElementById("seo-jsonld");
  if (prev) prev.remove();
  if (Array.isArray(m.jsonld) && m.jsonld.length) {
    const s = document.createElement("script");
    s.id = "seo-jsonld";
    s.type = "application/ld+json";
    s.text = JSON.stringify({ "@context": "https://schema.org", "@graph": m.jsonld });
    document.head.appendChild(s);
  }
}

export default function SeoHead() {
  const loc = useLocation();

  useEffect(() => {
    const path = (loc.pathname.length > 1 ? loc.pathname.replace(/\/$/, "") : loc.pathname) || "/";
    const ac = new AbortController();
    fetch(`/api/seo/meta?path=${encodeURIComponent(path)}`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && apply(d))
      .catch(() => {});
    return () => ac.abort();
  }, [loc.pathname]);

  return null;
}
