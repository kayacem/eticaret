import { Heart, Leaf, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useCart } from "../cart";
import { useCatalog } from "../catalog/CatalogProvider";
import { useCms } from "../cms/CmsProvider";
import { t } from "../shop/i18n";
import { useGrow } from "../grow/GrowProvider";
import { useMember } from "../member/MemberProvider";
import { useShop } from "../shop/ShopProvider";
import { themeById } from "../shop/themes";

export default function Header() {
  const { count, lastAdded } = useCart();
  const { brand, shop, theme } = useShop();
  const header = themeById(theme).header;
  const { favorites, orderTrack, members } = useGrow();
  const { member } = useMember();
  const loc = shop.locale || "tr";
  const FALLBACK = [
    { to: "/", label: t(loc, "home") },
    { to: "/magaza", label: t(loc, "store") },
    { to: "/kurumsal", label: t(loc, "about") },
    { to: "/iletisim", label: t(loc, "contact") },
  ];
  const { shop: catalog, menuCats } = useCatalog();
  const { menu } = useCms();
  const NAV = menu.length ? menu.filter((m) => m.enabled !== false) : FALLBACK;
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");
  const hideTag = header === "editorial" || header === "mark" || header === "search";
  const mark = header === "mark";

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return catalog.filter((p) => p.name.toLowerCase().includes(s) || p.slug.includes(s)).slice(0, 6);
  }, [q, catalog]);

  function goSearch(e?: FormEvent) {
    e?.preventDefault();
    const s = q.trim();
    if (hits[0]) {
      nav(`/urun/${hits[0].slug}`);
      setSearch(false);
      setQ("");
      return;
    }
    if (s) nav(`/magaza`);
    setSearch(false);
  }

  const tools = (
    <div className={`${header === "search" ? "" : "ml-auto"} flex items-center gap-3.5 text-forest shrink-0`}>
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
      {header !== "search" && (
        <button type="button" aria-label={t(loc, "search")} onClick={() => setSearch(true)}>
          <Search size={18} />
        </button>
      )}
      {members ? (
        <Link to={member ? "/hesap" : "/giris"} className="hidden sm:block" aria-label={member ? "Hesabım" : "Giriş"}>
          <User size={18} />
        </Link>
      ) : (
        orderTrack && (
          <Link to="/siparis-takip" className="hidden sm:block" aria-label="Sipariş takip">
            <User size={18} />
          </Link>
        )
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
      {header === "cta" && (
        <Link to="/magaza" className="hidden md:inline-flex th-btn bg-clay text-white px-4 py-2 text-[12px] font-semibold">
          Mağazaya git
        </Link>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-paper/95 backdrop-blur border-b border-sand/70">
        <div className={`px-5 md:px-8 h-[72px] md:h-20 flex items-center gap-4 ${header === "search" ? "md:gap-5" : ""}`}>
          <button className="md:hidden text-forest" onClick={() => setOpen(true)} aria-label="Menü">
            <Menu size={22} />
          </button>
          {header === "editorial" && (
            <button className="hidden md:inline-flex text-forest" onClick={() => setOpen(true)} aria-label="Menü">
              <Menu size={22} />
            </button>
          )}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            {shop.logo ? (
              <img src={shop.logo} alt={brand.name} className="h-9 w-auto max-w-[140px] object-contain" />
            ) : mark ? (
              <span className="w-9 h-9 rounded-full bg-forest text-cream grid place-items-center font-display text-lg">
                {(brand.name || "S").charAt(0)}
              </span>
            ) : (
              <span className="w-9 h-9 rounded-xl bg-forest text-cream grid place-items-center">
                <Leaf size={18} />
              </span>
            )}
            <span className="leading-none">
              <span className={`block font-serif tracking-wide text-forest ${mark ? "text-lg" : "text-[1.35rem]"}`}>
                {brand.name}
              </span>
              {!hideTag && brand.tagline && (
                <span className="block text-[10px] tracking-[0.22em] uppercase text-mute mt-1">{brand.tagline}</span>
              )}
            </span>
          </Link>

          {header === "search" ? (
            <form className="hidden md:flex flex-1 max-w-xl mx-auto" onSubmit={goSearch}>
              <div className="flex-1 flex items-center gap-2 bg-foam/80 border border-sand rounded-full px-4 h-11">
                <Search size={16} className="text-mute" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Ürün, marka veya kategori ara"
                  className="flex-1 bg-transparent outline-none text-sm"
                />
              </div>
            </form>
          ) : (
            <nav className={`hidden md:flex flex-1 ${header === "editorial" ? "justify-start ml-6" : "justify-center"} gap-8 text-[13px] tracking-[0.12em] uppercase text-forest`}>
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
          )}
          {tools}
        </div>
        {header === "search" && menuCats.length > 0 && (
          <nav className="hidden md:flex px-5 md:px-8 h-11 items-center gap-5 text-[13px] text-forest border-t border-sand/50 overflow-x-auto">
            <Link to="/magaza" className="font-semibold shrink-0">Tüm kategoriler</Link>
            {menuCats.slice(0, 8).map((c) => (
              <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="shrink-0 hover:text-sage">
                {c.title}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {search && (
        <div className="fixed inset-0 z-50 bg-ink/40" onClick={() => setSearch(false)}>
          <div className="max-w-lg mx-auto mt-24 bg-paper rounded-3xl p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <form className="flex items-center gap-3 border-b border-sand pb-3" onSubmit={goSearch}>
              <Search size={18} className="text-mute" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ürün ara…"
                className="flex-1 bg-transparent outline-none text-sm"
              />
              <button type="button" onClick={() => setSearch(false)} aria-label="Kapat"><X size={18} /></button>
            </form>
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
        <div className="fixed inset-0 bg-ink/40 z-50" onClick={() => setOpen(false)}>
          <aside className="bg-paper w-72 h-full p-6" onClick={(e) => e.stopPropagation()}>
            <button className="mb-6" onClick={() => setOpen(false)} aria-label="Kapat"><X /></button>
            <nav className="flex flex-col gap-4 font-serif text-2xl text-forest">
              {NAV.map((n) => (
                <Link key={n.to} to={n.to} onClick={() => setOpen(false)}>{n.label}</Link>
              ))}
              {members && (
                <Link to={member ? "/hesap" : "/giris"} onClick={() => setOpen(false)}>
                  {member ? "Hesabım" : "Giriş / Üye ol"}
                </Link>
              )}
              {favorites && <Link to="/favoriler" onClick={() => setOpen(false)}>Favoriler</Link>}
              {orderTrack && <Link to="/siparis-takip" onClick={() => setOpen(false)}>Sipariş takip</Link>}
              <Link to="/iade" onClick={() => setOpen(false)}>İade talebi</Link>
            </nav>
          </aside>
        </div>
      )}
    </header>
  );
}
