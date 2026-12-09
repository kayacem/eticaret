import { ArrowRight, Headphones, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { lines, useHomeData } from "./useHomeData";

const TRUST = [
  { Icon: Truck, t: "Hızlı teslimat", d: "Kargo takip" },
  { Icon: ShieldCheck, t: "Güvenli ödeme", d: "3D Secure" },
  { Icon: Headphones, t: "Müşteri hizmeti", d: "Sipariş yardımı" },
  { Icon: RotateCcw, t: "Kolay iade", d: "14 gün" },
];

export default function MarketHome() {
  const { h, heroImg, gridCats, popular, shop, offer, brand } = useHomeData();
  const cats = gridCats.slice(0, 6);
  const tabs = [{ id: "", title: "Tümü" }, ...gridCats.slice(0, 4)];
  const [tab, setTab] = useState("");
  const list = (tab ? shop.filter((p) => p.kind === tab) : popular.length ? popular : shop).slice(0, 5);

  return (
    <div>
      <section className="px-5 md:px-8 pt-6">
        <div className="rounded-[1.5rem] bg-cream overflow-hidden grid lg:grid-cols-[1.05fr_0.95fr] items-center">
          <div className="p-7 md:p-12">
            {h.kicker && <p className="text-[11px] tracking-[0.18em] uppercase text-clay mb-3">{h.kicker}</p>}
            <h1 className="font-display text-4xl md:text-5xl font-extrabold leading-[1.08] text-forest">
              {lines(h.title || `Stil, kalite ve ${brand.name}`)}
            </h1>
            {h.text && <p className="mt-4 text-mute max-w-md">{h.text}</p>}
            <Link
              to={h.ctaHref || "/magaza"}
              className="th-btn inline-flex items-center gap-2 mt-6 bg-clay text-white px-6 py-3 text-sm font-semibold"
            >
              {h.cta || "Alışverişe başla"} <ArrowRight size={16} />
            </Link>
            <div className="mt-6 flex flex-wrap gap-4 text-[11px] text-mute">
              {TRUST.slice(0, 3).map(({ Icon, t }) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <Icon size={14} className="text-sage" /> {t}
                </span>
              ))}
            </div>
          </div>
          <div className="relative min-h-[260px] md:min-h-[360px] p-6">
            {heroImg && (
              <img src={heroImg} alt="" className="w-full h-full object-contain max-h-[360px] mx-auto" />
            )}
          </div>
        </div>
      </section>

      {cats.length > 0 && (
        <section className="px-5 md:px-8 py-10">
          <div className="flex items-end justify-between mb-5">
            <h2 className="font-display text-2xl font-bold text-forest">Kategorileri keşfet</h2>
            <Link to="/magaza" className="text-sm text-mute inline-flex items-center gap-1">
              Tüm kategoriler <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {cats.map((c) => (
              <Link
                key={c.id}
                to={`/magaza/${c.seoUrl || c.id}`}
                className="rounded-2xl border border-sand/70 bg-paper p-3 hover:shadow-md transition"
              >
                <div className="rounded-xl overflow-hidden aspect-[4/3] bg-foam mb-2">
                  <img src={c.image} alt={c.title} className="w-full h-full object-cover" />
                </div>
                <p className="text-sm font-semibold text-forest">{c.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {offer && (
        <section className="px-5 md:px-8 pb-6">
          <div className="rounded-[1.5rem] overflow-hidden bg-forest text-cream grid md:grid-cols-[1.2fr_0.8fr] items-center">
            <div className="p-8 md:p-10">
              {offer.kicker && <p className="text-xs tracking-[0.16em] uppercase text-sand">{offer.kicker}</p>}
              <h2 className="font-display text-3xl md:text-4xl font-bold mt-2">{offer.title}</h2>
              <Link to={offer.href || "/magaza"} className="th-btn inline-flex mt-5 bg-clay text-white px-5 py-2.5 text-sm font-semibold">
                {offer.cta || "Seçimi gör"}
              </Link>
            </div>
            <div className="hidden md:flex justify-center p-6">
              <div className="rotate-6 bg-clay text-white rounded-2xl px-6 py-4 text-center shadow-lg">
                <p className="text-xs uppercase tracking-wider">İndirim</p>
                <p className="text-3xl font-extrabold">%50</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {list.length > 0 && (
        <section className="px-5 md:px-8 py-8">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <h2 className="font-display text-2xl font-bold text-forest">En popülerler</h2>
            <div className="flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t.id || "all"}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                    tab === t.id ? "bg-clay text-white" : "bg-foam text-forest"
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {list.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}

      <section className="px-5 md:px-8 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {TRUST.map(({ Icon, t, d }) => (
            <div key={t} className="rounded-2xl bg-cream/80 p-5 text-center">
              <Icon size={22} className="mx-auto text-clay" />
              <p className="mt-2 text-sm font-semibold text-forest">{t}</p>
              <p className="text-xs text-mute mt-0.5">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
