import { ArrowLeft, ArrowRight, FlaskConical, Leaf, Recycle, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { lines, useHomeData } from "./useHomeData";
import TrustStrip from "./TrustStrip";

const ICONS = [Leaf, FlaskConical, ShieldCheck, Recycle];

export default function VelvetHome() {
  const { h, heroImg, values, gridCats, arrivals, offer, shop, slide, setSlide, slides, feat } = useHomeData();
  const cats = gridCats.slice(0, 6);
  const bestsellers = (arrivals.length ? arrivals : shop).slice(0, 4);

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-cream via-paper to-foam">
        <div className="grid lg:grid-cols-2 gap-6 items-center px-5 md:px-12 py-10 md:py-16">
          <div>
            {h.kicker && <p className="text-[11px] tracking-[0.22em] uppercase text-sage mb-3">{h.kicker}</p>}
            <h1 className="font-display text-4xl md:text-6xl leading-[1.08] text-forest">
              {lines(h.title || "Işıldayan cilt. Gerçek güven.")}
            </h1>
            {h.text && <p className="mt-5 text-mute max-w-md leading-relaxed">{h.text}</p>}
            <Link to={h.ctaHref || "/magaza"} className="th-btn inline-flex mt-7 bg-clay text-white px-7 py-3 text-sm font-medium">
              {h.cta || "Alışverişe başla"}
            </Link>
          </div>
          <div className="relative min-h-[320px] md:min-h-[420px]">
            {heroImg && (
              <img src={heroImg} alt="" className="absolute inset-0 w-full h-full object-contain object-center drop-shadow-xl" />
            )}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Önceki"
                  onClick={() => setSlide((s) => (s === 0 ? slides.length - 1 : s - 1))}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-paper/90 grid place-items-center shadow"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Sonraki"
                  onClick={() => setSlide((s) => (s + 1) % slides.length)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-paper/90 grid place-items-center shadow"
                >
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {values.length > 0 && (
        <section className="px-5 md:px-12 py-8 grid grid-cols-2 md:grid-cols-4 gap-4 border-b border-sand/50">
          {values.slice(0, 4).map((x, i) => {
            const Icon = ICONS[i % ICONS.length];
            return (
              <div key={x.t} className="flex items-start gap-3">
                <Icon size={20} className="text-sage mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-forest">{x.t}</div>
                  <div className="text-xs text-mute mt-0.5">{x.d}</div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {cats.length > 0 && (
        <section className="px-5 md:px-12 py-12">
          <h2 className="text-center font-display text-3xl mb-8">Kategoriye göre alışveriş</h2>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-5">
            {cats.map((c) => (
              <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="text-center group">
                <div className="mx-auto w-[92px] h-[92px] md:w-[120px] md:h-[120px] rounded-full overflow-hidden bg-foam ring-4 ring-cream">
                  <img src={c.image} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                </div>
                <p className="mt-3 text-[11px] tracking-[0.12em] uppercase text-forest">{c.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {offer && (
        <section className="px-5 md:px-12 pb-8">
          <div className="rounded-[1.6rem] overflow-hidden bg-sage/15 grid md:grid-cols-2 items-center">
            <div className="p-8 md:p-12">
              {offer.kicker && <p className="text-xs tracking-[0.16em] uppercase text-sage">{offer.kicker}</p>}
              <h2 className="font-display text-4xl md:text-5xl mt-2 text-forest">{offer.title}</h2>
              <Link to={offer.href || "/magaza"} className="th-btn inline-flex mt-6 bg-clay text-white px-6 py-3 text-sm">
                {offer.cta || "İndirimi gör"}
              </Link>
            </div>
            {offer.image && (
              <div className="min-h-[240px]">
                <img src={offer.image} alt="" className="w-full h-full object-cover min-h-[240px]" />
              </div>
            )}
          </div>
        </section>
      )}

      {bestsellers.length > 0 && (
        <section className="px-5 md:px-12 py-10">
          <div className="flex items-end justify-between mb-8">
            <h2 className="font-display text-3xl">Çok satanlar</h2>
            <Link to="/magaza" className="text-sm text-sage">Tümünü gör</Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {bestsellers.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}

      {feat && !offer && (
        <section className="px-5 md:px-12 pb-8">
          <Link to={feat.href || "/magaza"} className="block relative rounded-[1.6rem] overflow-hidden min-h-[280px]">
            <img src={feat.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-forest/35" />
            <div className="relative p-8 text-cream max-w-lg">
              <h2 className="font-display text-4xl">{feat.title}</h2>
              <p className="mt-3 text-sm text-foam/90">{feat.text}</p>
            </div>
          </Link>
        </section>
      )}

      <TrustStrip />
    </div>
  );
}
