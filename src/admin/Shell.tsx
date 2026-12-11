import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  PackagePlus,
  Layers,
  ShoppingBag,
  Users,
  UserRound,
  Warehouse,
  TicketPercent,
  Megaphone,
  CreditCard,
  Truck,
  Store,
  Building2,
  Receipt,
  FileText,
  Scale,
  Star,
  PieChart,
  RotateCcw,
  Printer,
  Search,
  Send,
  MessageCircle,
  Bell,
  Shield,
  Settings,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import { useShop } from "../shop/ShopProvider";
import { roleLabel, useAuth } from "./auth";
import { NotifyBell } from "./Notify";
import {
  EMPTY_ALERTS,
  NAV_COUNT_OF,
  SETUP_NAV,
  readCachedCounts,
  writeCachedCounts,
  type NavCounts,
  type SetupAlerts,
} from "./setup";

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; page: string; end?: boolean; admin?: boolean };
type NavGroup = { id: string; label: string; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    id: "sales",
    label: "Satış",
    items: [
      { to: "/ps-admin", label: "Dashboard", icon: LayoutDashboard, page: "home", end: true },
      { to: "/ps-admin/urunler", label: "Ürünler", icon: Package, page: "products" },
      { to: "/ps-admin/kategoriler", label: "Kategoriler", icon: Layers, page: "products" },
      { to: "/ps-admin/siparisler", label: "Siparişler", icon: ShoppingBag, page: "orders" },
      { to: "/ps-admin/iadeler", label: "İadeler", icon: RotateCcw, page: "orders" },
      { to: "/ps-admin/etiketler", label: "Etiketler", icon: Printer, page: "orders" },
      { to: "/ps-admin/stok", label: "Stok ve Depo", icon: Warehouse, page: "stock" },
    ],
  },
  {
    id: "people",
    label: "Müşteri",
    items: [
      { to: "/ps-admin/musteriler", label: "Müşteriler", icon: Users, page: "customers" },
      { to: "/ps-admin/uyeler", label: "Üyeler", icon: UserRound, page: "customers" },
      { to: "/ps-admin/sorular", label: "Ürün soruları", icon: MessageCircle, page: "questions" },
    ],
  },
  {
    id: "money",
    label: "Ödeme",
    items: [
      { to: "/ps-admin/odemeler", label: "Ödemeler", icon: CreditCard, page: "payments" },
      { to: "/ps-admin/kargo", label: "Kargo", icon: Truck, page: "shipping" },
      { to: "/ps-admin/gonderiler", label: "Sipariş dışı", icon: PackagePlus, page: "shipping" },
      { to: "/ps-admin/e-fatura", label: "E-fatura", icon: Receipt, page: "einvoice" },
      { to: "/ps-admin/raporlar", label: "Raporlar", icon: PieChart, page: "reports" },
    ],
  },
  {
    id: "grow",
    label: "Pazarlama",
    items: [
      { to: "/ps-admin/kampanyalar", label: "Kampanyalar", icon: TicketPercent, page: "campaigns" },
      { to: "/ps-admin/pazarlama", label: "Pazarlama", icon: Megaphone, page: "campaigns" },
      { to: "/ps-admin/ilan", label: "Tek tıkla ilan", icon: Send, page: "ilan" },
      { to: "/ps-admin/trendyol", label: "Trendyol", icon: Store, page: "trendyol" },
      { to: "/ps-admin/hepsiburada", label: "Hepsiburada", icon: Building2, page: "hepsiburada" },
    ],
  },
  {
    id: "shop",
    label: "Mağaza",
    items: [
      { to: "/ps-admin/icerik", label: "İçerik Yönetimi", icon: FileText, page: "content" },
      { to: "/ps-admin/yasal", label: "Yasal sayfalar", icon: Scale, page: "content" },
      { to: "/ps-admin/yorumlar", label: "Yorumlar", icon: Star, page: "reviews" },
      { to: "/ps-admin/seo", label: "SEO", icon: Search, page: "seo" },
      { to: "/ps-admin/bildirimler", label: "Bildirimler", icon: Bell, page: "notify" },
    ],
  },
  {
    id: "sys",
    label: "Sistem",
    items: [
      { to: "/ps-admin/kullanicilar", label: "Kullanıcı ve Yetkiler", icon: Shield, page: "settings", admin: true },
      { to: "/ps-admin/ayarlar", label: "Ayarlar", icon: Settings, page: "settings" },
    ],
  },
];

function navActive(n: NavItem, path: string) {
  if (n.end) return path === n.to;
  return path === n.to || path.startsWith(n.to + "/");
}

const SET_NAV = [
  { to: "/ps-admin/ayarlar/sistem", label: "Sistem" },
  { to: "/ps-admin/ayarlar", end: true, label: "Site temaları" },
  { to: "/ps-admin/ayarlar/marka", label: "Marka" },
  { to: "/ps-admin/ayarlar/kampanya", label: "Kampanya" },
];

export default function Shell({ onLogout, children }: { onLogout: () => void; children: ReactNode }) {
  const { brand, shop } = useShop();
  const { user, can, isAdmin } = useAuth();
  const loc = useLocation();
  const inSettings = loc.pathname.startsWith("/ps-admin/ayarlar");
  const [setOpen, setSetOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) init[g.id] = g.items.some((n) => navActive(n, loc.pathname));
    return init;
  });
  const [alerts, setAlerts] = useState<SetupAlerts>(EMPTY_ALERTS);
  const [counts, setCounts] = useState<NavCounts | null>(readCachedCounts);
  const initial = (user?.name || brand.name || "A").trim().charAt(0).toUpperCase();

  useEffect(() => {
    let last = 0;
    function load() {
      last = Date.now();
      fetch("/api/setup", { credentials: "include" })
        .then((r) => r.json())
        .then((d) => {
          setAlerts({ ...EMPTY_ALERTS, ...d });
          if (d.counts && typeof d.counts.products === "number") {
            setCounts(d.counts);
            writeCachedCounts(d.counts);
          }
        })
        .catch(() => {});
    }
    function onFocus() {
      if (Date.now() - last < 20000) return;
      last = Date.now();
      load();
    }
    load();
    window.addEventListener("ps-setup", load);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("ps-setup", load);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    if (inSettings) setSetOpen(true);
  }, [inSettings]);

  useEffect(() => {
    setNavOpen(false);
    setOpenGroups((prev) => {
      const next = { ...prev };
      for (const g of NAV_GROUPS) {
        if (g.items.some((n) => navActive(n, loc.pathname))) next[g.id] = true;
      }
      return next;
    });
  }, [loc.pathname]);

  useEffect(() => {
    function onResize() {
      if (window.innerWidth > 860) setNavOpen(false);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("ps-nav-lock", navOpen);
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setNavOpen(false);
    }
    if (navOpen) window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("ps-nav-lock");
      window.removeEventListener("keydown", onKey);
    };
  }, [navOpen]);

  function BrandLink() {
    return (
      <Link to="/ps-admin" className="ps-brand" title="Dashboard" onClick={() => setNavOpen(false)}>
        {shop.logo ? (
          <img src={shop.logo} alt="" className="ps-logo-img" />
        ) : (
          <span className="ps-logo">{(brand.name || "A").trim().charAt(0).toUpperCase()}</span>
        )}
        <span className="ps-brand-text">
          <span className="ps-brand-kicker">Yönetim paneli</span>
          <span className="ps-brand-name">{brand.name}</span>
        </span>
      </Link>
    );
  }

  return (
    <>
      <header className="ps-topbar">
        <button
          type="button"
          className="ps-burger"
          aria-label={navOpen ? "Menüyü kapat" : "Menüyü aç"}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((v) => !v)}
        >
          {navOpen ? <X size={20} strokeWidth={2} /> : <Menu size={20} strokeWidth={2} />}
        </button>
        <BrandLink />
        <div className="ps-topbar-right">
          <NotifyBell />
        </div>
      </header>
      {navOpen && <button type="button" className="ps-scrim" aria-label="Menüyü kapat" onClick={() => setNavOpen(false)} />}
      <aside className={"ps-side" + (navOpen ? " is-open" : "")}>
        <div className="ps-side-head">
          <BrandLink />
          <button type="button" className="ps-side-close" aria-label="Menüyü kapat" onClick={() => setNavOpen(false)}>
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <nav className="ps-nav">
          {NAV_GROUPS.map((g) => {
            const items = g.items.filter((n) => (n.admin ? isAdmin : can(n.page)));
            if (!items.length) return null;
            const groupOpen = !!openGroups[g.id];
            const groupOn = items.some((n) => navActive(n, loc.pathname));
            const groupWarn = items.find((n) => SETUP_NAV[n.to] && alerts[SETUP_NAV[n.to]]);
            return (
              <div key={g.id} className={"ps-nav-group" + (groupOpen ? " is-open" : "")}>
                <button
                  type="button"
                  className={"ps-nav-a ps-nav-g" + (groupOn ? " is-on-group" : "") + (groupOpen ? " is-open" : "")}
                  onClick={() => setOpenGroups((p) => ({ ...p, [g.id]: !p[g.id] }))}
                >
                  <span className="ps-nav-lab">{g.label}</span>
                  {groupWarn && !groupOpen ? (
                    <span className="ps-nav-warn" title={alerts[SETUP_NAV[groupWarn.to]]} />
                  ) : null}
                  <ChevronDown className="ps-nav-chev" size={14} strokeWidth={2} />
                </button>
                {groupOpen &&
                  items.map((n) =>
                    n.to === "/ps-admin/ayarlar" ? (
                      <div key={n.to} className={"ps-nav-group" + (setOpen ? " is-open" : "")}>
                        <button
                          type="button"
                          className={"ps-nav-a" + (setOpen ? " is-open" : inSettings ? " is-on" : "")}
                          onClick={() => setSetOpen((v) => !v)}
                        >
                          <n.icon size={16} strokeWidth={1.8} />
                          <span className="ps-nav-lab">{n.label}</span>
                          <ChevronDown className="ps-nav-chev" size={14} strokeWidth={2} />
                        </button>
                        {setOpen && (
                          <div className="ps-nav-sub">
                            {SET_NAV.map((s) => (
                              <NavLink
                                key={s.to + (s.end ? "-end" : "")}
                                to={s.to}
                                end={s.end}
                                className={({ isActive }) => "ps-nav-a" + (isActive ? " is-on" : "")}
                              >
                                {s.label}
                              </NavLink>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => "ps-nav-a" + (isActive ? " is-on" : "")}>
                        <n.icon size={16} strokeWidth={1.8} />
                        <span className="ps-nav-lab">{n.label}</span>
                        {NAV_COUNT_OF[n.to] && counts ? (
                          <span className="ps-nav-count">{counts[NAV_COUNT_OF[n.to]].toLocaleString("tr-TR")}</span>
                        ) : null}
                        {SETUP_NAV[n.to] && alerts[SETUP_NAV[n.to]] ? (
                          <span className="ps-nav-warn" title={alerts[SETUP_NAV[n.to]]} aria-label={alerts[SETUP_NAV[n.to]]} />
                        ) : null}
                      </NavLink>
                    ),
                  )}
              </div>
            );
          })}
        </nav>
        <div className="ps-user">
          <span className="ps-bell-side">
            <NotifyBell />
          </span>
          <span className="ps-avatar">{initial}</span>
          <span className="ps-user-meta">
            <Link to="/ps-admin/hesap" className="ps-user-name" title="Hesabım">
              {user?.name || "Yönetici"}
            </Link>
            {user?.role && user.role !== "admin" && <em className="ps-user-role">{roleLabel(user.role)}</em>}
          </span>
          <button type="button" className="ps-out" onClick={onLogout}>
            Çıkış
          </button>
        </div>
      </aside>
      <div className="ps-main">
        <div className="ps-rail">
          <NotifyBell />
          {isAdmin && (
            <button type="button" className="ps-posa" title="Yakında" aria-label="posa360, yakında" disabled>
              <svg className="ps-posa-mark" viewBox="0 0 28 28" width="22" height="22" aria-hidden>
                <rect width="28" height="28" rx="8" fill="currentColor" />
                <circle cx="14" cy="14" r="7.2" fill="none" stroke="#fff" strokeWidth="1.7" />
                <path d="M19.4 9a7.4 7.4 0 0 1 0 10" fill="none" stroke="#c8f542" strokeWidth="2" strokeLinecap="round" />
                <text x="14" y="17.6" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="800" fontFamily="Outfit,system-ui,sans-serif">
                  P
                </text>
              </svg>
              <span className="ps-posa-word">
                posa<span>360</span>
              </span>
            </button>
          )}
        </div>
        {children}
      </div>
    </>
  );
}
