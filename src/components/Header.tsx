import { Heart, Leaf, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useCart } from "../cart";
import { useCatalog } from "../catalog/CatalogProvider";
import { useCms } from "../cms/CmsProvider";
import { t } from "../shop/i18n";
import { useGrow } from "../grow/GrowProvider";
import { useShop } from "../shop/ShopProvider";

export default function Header() {
  const { count, lastAdded } = useCart();
  const { brand, shop } = useShop();
  const { favorites, orderTrack } = useGrow();
  const loc = shop.locale || "tr";
  const FALLBACK = [
    { to: "/", label: t(loc, "home") },
    { to: "/magaza", label: t(loc, "store") },
    { to: "/kurumsal", label: t(loc, "about") },
    { to: "/iletisim", label: t(loc, "contact") },
  ];
  const { shop: catalog } = useCatalog();
  const { menu } = useCms();
  const NAV = menu.length ? menu.filter((m) => m.enabled !== false) : FALLBACK;
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return catalog.filter((p) => p.name.toLowerCase().includes(s) || p.slug.includes(s)).slice(0, 6);
  }, [q, catalog]);

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-paper/95 backdrop-blur border-b border-sand/70">
        <div className="px-5 md:px-8 h-[72px] md:h-20 flex items-center gap-4">
          <button className="md:hidden text-forest" onClick={() => setOpen(true)} aria-label="Menü">
            <Menu size={22} />
          </button>
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            {shop.logo ? (
              <img src={shop.logo} alt={brand.name} className="h-9 w-auto max-w-[140px] object-contain" />
            ) : (
            <span className="w-9 h-9 rounded-xl bg-forest text-cream grid place-items-center">
              <Leaf size={18} />
            </span>
            )}
            <span className="leading-none">
              <span className="block font-serif text-[1.35rem] tracking-wide text-forest">{brand.name}</span>
              <span className="block text-[10px] tracking-[0.22em] uppercase text-mute mt-1">{brand.tagline}</span>
            </span>
          </Link>
          <nav className="hidden md:flex flex-1 justify-center gap-8 text-[13px] tracking-[0.12em] uppercase text-forest">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) => (isActive ? "font-semibold" : "hover:text-sage")}
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3.5 text-forest">
            {shop.languages.filter((l) => l.enabled).length > 1 && (
              <select
                className="bg-transparent text-[11px] tracking-[0.12em] uppercase outline-none"
                value={shop.locale}
                aria-label="Dil"
                onChange={(e) => {
                  localStorage.setItem("shop_locale", e.target.value);
                  location.reload();
                }}
              >
                {shop.languages.filter((l) => l.enabled).map((l) => (
                  <option key={l.id} value={l.id}>{l.id}</option>
                ))}
              </select>
            )}
            <button type="button" aria-label={t(loc, "search")} onClick={() => setSearch(true)}>
              <Search size={18} />
            </button>
            {orderTrack && (
            <Link to="/siparis-takip" className="hidden sm:block" aria-label="Sipariş takip">
              <User size={18} />
            </Link>
            )}
            {favorites && (
            <Link to="/favoriler" className="hidden sm:block relative" aria-label="Favoriler">
              <Heart size={18} />
            </Link>
            )}
            <Link to="/sepet" className="relative" aria-label="Sepet">
              <ShoppingBag key={lastAdded?.at || 0} size={18} className={lastAdded ? "cart-pop" : ""} />
              {count > 0 && (
                <span
                  key={`n-${lastAdded?.at || count}`}
                  className={`absolute -top-2 -right-2 bg-clay text-white text-[10px] w-4 h-4 rounded-full grid place-items-center ${lastAdded ? "cart-pop" : ""}`}
                >
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>

      {search && (
        <div className="fixed inset-0 z-50 bg-ink/40" onClick={() => setSearch(false)}>
          <div className="max-w-lg mx-auto mt-24 bg-paper rounded-3xl p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-sand pb-3">
              <Search size={18} className="text-mute" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Yağ ara…"
                className="flex-1 bg-transparent outline-none text-sm"
              />
              <button type="button" onClick={() => setSearch(false)} aria-label="Kapat"><X size={18} /></button>
            </div>
            <ul className="mt-3 space-y-1">
              {hits.map((p) => (
                <li key={p.slug}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-foam flex items-center gap-3"
                    onClick={() => {
                      setSearch(false);
                      setQ("");
                      nav(`/urun/${p.slug}`);
                    }}
                  >
                    <img src={p.image} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    <span className="text-sm">{p.name}</span>
                  </button>
                </li>
              ))}
              {q.trim().length >= 2 && hits.length === 0 && <li className="text-sm text-mute px-3 py-4">Sonuç yok</li>}
            </ul>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 bg-ink/40 z-50 md:hidden" onClick={() => setOpen(false)}>
          <aside className="bg-paper w-72 h-full p-6" onClick={(e) => e.stopPropagation()}>
            <button className="mb-6" onClick={() => setOpen(false)} aria-label="Kapat"><X /></button>
            <nav className="flex flex-col gap-4 font-serif text-2xl text-forest">
              {NAV.map((n) => (
                <Link key={n.to} to={n.to} onClick={() => setOpen(false)}>{n.label}</Link>
              ))}
              {favorites && <Link to="/favoriler" onClick={() => setOpen(false)}>Favoriler</Link>}
              {orderTrack && <Link to="/siparis-takip" onClick={() => setOpen(false)}>Sipariş takip</Link>}
            </nav>
          </aside>
        </div>
      )}
    </header>
  );
}
