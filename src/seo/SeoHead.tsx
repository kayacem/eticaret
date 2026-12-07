import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useCatalog } from "../catalog/CatalogProvider";
import { useCms } from "../cms/CmsProvider";
import { useShop } from "../shop/ShopProvider";
import { useSeo } from "./SeoProvider";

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

function applyTitle(tpl: string, page: string, brand: string) {
  const p = page.trim();
  const b = brand.trim() || "Shop";
  if (p.includes("|")) return p;
  const t = tpl || "{page} | {brand}";
  return t.replaceAll("{page}", p || b).replaceAll("{brand}", b).replaceAll("{name}", b).replace(/^\s*\|\s*|\s*\|\s*$/g, "").trim() || b;
}

function abs(origin: string, p: string) {
  if (!p) return "";
  if (p.startsWith("http")) return p;
  return `${origin}${p.startsWith("/") ? p : `/${p}`}`;
}

export default function SeoHead() {
  const loc = useLocation();
  const seo = useSeo();
  const { brand } = useShop();
  const { ready, products, catByUrl, bySlug } = useCatalog();
  const cms = useCms();

  useEffect(() => {
    const path = (loc.pathname.length > 1 ? loc.pathname.replace(/\/$/, "") : loc.pathname) || "/";
    const seoReady = seo.pages.length > 0 || !!seo.description;
    if (!ready && (path.startsWith("/urun/") || path.startsWith("/magaza/") || path.startsWith("/blog/"))) return;
    if (!seoReady && path === "/") return;
    const origin = seo.canonical || window.location.origin;
    const page = seo.pages.find((p) => p.path === path);
    let title = page?.title || "";
    let desc = page?.description || seo.description;
    let image = page?.ogImage || seo.ogImage;
    let type = "website";
    let noindex = !seo.index || path.startsWith("/ps-admin") || path === "/sepet";

    const prod = path.match(/^\/urun\/([^/]+)$/);
    if (prod) {
      const slug = decodeURIComponent(prod[1]);
      const raw = products.find((x) => x.slug === slug);
      const shop = bySlug(slug);
      if (raw || shop) {
        title = raw?.seoTitle || shop?.name || title;
        desc = raw?.seoDesc || shop?.blurb || desc;
        image = raw?.ogImage || raw?.images?.[0] || shop?.image || image;
        type = "product";
        noindex = noindex || !!raw?.noindex;
      }
    }
    const mag = path.match(/^\/magaza\/([^/]+)$/);
    if (mag) {
      const c = catByUrl(decodeURIComponent(mag[1]));
      if (c) {
        title = c.seoTitle || c.title;
        desc = c.seoDesc || c.description || desc;
        image = c.ogImage || c.image || image;
      }
    }
    const blog = path.match(/^\/blog\/([^/]+)$/);
    if (blog) {
      const post = cms.posts.find((x) => x.slug === decodeURIComponent(blog[1]));
      if (post) {
        title = post.title;
        desc = post.excerpt || desc;
        image = post.image || image;
        type = "article";
      }
    }

    const full = applyTitle(seo.title, title || brand.name, brand.name);
    const url = abs(origin, path === "/" ? "/" : path);
    const img = abs(origin, image);
    document.title = full;
    setMeta("name", "description", desc);
    setMeta("name", "robots", noindex ? "noindex,nofollow" : "index,follow");
    if (seo.gsc) setMeta("name", "google-site-verification", seo.gsc);
    setLink("canonical", url);
    setMeta("property", "og:type", type);
    setMeta("property", "og:title", full);
    setMeta("property", "og:description", desc);
    setMeta("property", "og:url", url);
    if (img) setMeta("property", "og:image", img);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", full);
    setMeta("name", "twitter:description", desc);
    if (img) setMeta("name", "twitter:image", img);

    const prev = document.getElementById("seo-jsonld");
    if (prev) prev.remove();
    if (type === "product" && prod) {
      const raw = products.find((x) => x.slug === decodeURIComponent(prod[1]));
      if (raw) {
        const s = document.createElement("script");
        s.id = "seo-jsonld";
        s.type = "application/ld+json";
        const price = raw.salePrice > 0 && raw.salePrice < raw.price ? raw.salePrice : raw.price;
        s.text = JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: raw.name,
          description: desc,
          image: img,
          sku: raw.sku || raw.slug,
          offers: {
            "@type": "Offer",
            priceCurrency: "TRY",
            price,
            availability: raw.stockMode === "out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
            url,
          },
        });
        document.head.appendChild(s);
      }
    }
  }, [loc.pathname, seo, brand.name, products, catByUrl, bySlug, cms.posts, ready]);

  return null;
}
