import { ArrowRight, CheckCircle2, Leaf, Play } from "lucide-react";
import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { money } from "../../data/shop";
import { lines, useHomeData } from "./useHomeData";
import TrustStrip from "./TrustStrip";

export default function HearthHome() {
  const { h, heroImg, heroProduct, values, trending, tiles, posts, offer, arrivals, sec } = useHomeData();
  const pair = values.slice(0, 2);

  return (
    <div>
      <section className="px-5 md:px-10 pt-8 md:pt-12 pb-6">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-10 items-center">
          <div>
            {h.kicker && (
              <p className="text-[12px] tracking-[0.22em] uppercase text-clay mb-4">+ {h.kicker}</p>
            )}
            <h1 className="font-display text-[2.8rem] sm:text-5xl md:text-[3.6rem] leading-[1.08] text-ink">
              {lines(h.title || "Tarzınızı her gün düzenleyin.")}
            </h1>
            {h.text && <p className="mt-5 text-mute max-w-md leading-relaxed">{h.text}</p>}
            <div className="mt-7 flex flex-wrap gap-3 items-center">
              <Link to={h.ctaHref || "/magaza"} className="th-btn bg-clay text-white px-6 py-3 text-sm font-medium">
                {h.cta || "Koleksiyonu aç"}
              </Link>
              {h.secondary && (
                <Link to={h.secondaryHref || "/kurumsal"} className="inline-flex items-center gap-2 text-sm text-forest">
                  <span className="w-9 h-9 rounded-full border border-sand grid place-items-center">
                    <Play size={12} fill="currentColor" />
                  </span>
                  {h.secondary}
                </Link>
              )}
            </div>
            {h.customers && (
              <div className="mt-8 flex items-center gap-3">
                <div className="flex -space-x-2">
                  <span className="w-8 h-8 rounded-full bg-sage border-2 border-paper" />
                  <span className="w-8 h-8 rounded-full bg-clay border-2 border-paper" />
                  <span className="w-8 h-8 rounded-full bg-forest border-2 border-paper" />
                </div>
                <p className="text-xs text-mute">{h.customers}</p>
              </div>
            )}
          </div>
          <div className="relative flex justify-center">
            <div className="hearth-orb">
              {heroImg ? <img src={heroImg} alt="" /> : <div className="w-full h-full bg-foam" />}
            </div>
            {heroProduct && (
              <div className="absolute right-0 sm:right-4 bottom-6 bg-paper rounded-2xl shadow-xl p-4 w-[200px]">
                <p className="text-sm font-semibold text-forest leading-snug">{heroProduct.name}</p>
                <p className="text-clay font-semibold mt-1">{money(heroProduct.price)}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {pair.length > 0 && (
        <section className="px-5 md:px-10 py-6 grid md:grid-cols-2 gap-4">
          {pair.map((v, i) => (
            <div key={v.t} className="rounded-[1.4rem] bg-cream/80 p-5 flex gap-4 items-start">
              <span className="w-11 h-11 rounded-full bg-paper grid place-items-center text-clay shrink-0">
                {i === 0 ? <CheckCircle2 size={20} /> : <Leaf size={20} />}
              </span>
              <div>
                <div className="font-semibold text-forest">{v.t}</div>
                <p className="text-sm text-mute mt-1">{v.d}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {sec.arrivals !== false && trending.length > 0 && (
        <section className="px-5 md:px-10 py-10">
          <div className="text-center mb-8">
            <h2 className="font-display text-3xl md:text-4xl">Öne çıkanlar</h2>
            <p className="text-sm text-mute mt-2">Eviniz için seçilmiş parçalar.</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {trending.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}

      {offer && (
        <section className="px-5 md:px-10 py-4">
          <div className="rounded-[1.6rem] overflow-hidden bg-cream grid md:grid-cols-2 items-center">
            <div className="p-8 md:p-12">
              {offer.kicker && <p className="text-xs tracking-[0.18em] uppercase text-clay">{offer.kicker}</p>}
              <h2 className="font-display text-4xl md:text-5xl mt-2">{offer.title}</h2>
              <Link to={offer.href || "/magaza"} className="th-btn inline-flex mt-6 bg-clay text-white px-6 py-3 text-sm">
                {offer.cta || "Fırsatı yakala"}
              </Link>
            </div>
            {offer.image && (
              <div className="min-h-[240px] md:min-h-[320px]">
                <img src={offer.image} alt="" className="w-full h-full object-cover min-h-[240px] md:min-h-[320px]" />
              </div>
            )}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="px-5 md:px-10 py-10">
          <div className="text-center mb-8">
            <h2 className="font-display text-3xl">Ev ilhamı</h2>
            <p className="text-sm text-mute mt-2">İpuçları ve bakım notları.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {posts.map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="rounded-[1.3rem] overflow-hidden bg-cream/70 hover:shadow-md transition">
                {p.image && <img src={p.image} alt="" className="w-full aspect-[16/10] object-cover" />}
                <div className="p-4">
                  <p className="text-[11px] text-mute">{p.at}</p>
                  <h3 className="font-semibold text-forest mt-1 leading-snug">{p.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {tiles.length > 0 && arrivals.length === 0 && (
        <section className="px-5 md:px-10 pb-8 grid grid-cols-2 md:grid-cols-4 gap-3">
          {tiles.map((c) => (
            <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="text-center">
              <div className="rounded-2xl overflow-hidden aspect-square bg-foam mb-2">
                <img src={c.image} alt={c.title} className="w-full h-full object-cover" />
              </div>
              <span className="text-sm text-forest">{c.title}</span>
            </Link>
          ))}
        </section>
      )}

      <TrustStrip />
    </div>
  );
}
