import { ArrowRight, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { money } from "../../data/shop";
import { lines, useHomeData } from "./useHomeData";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function Countdown() {
  const [left, setLeft] = useState({ d: 2, h: 14, m: 36, s: 18 });
  useEffect(() => {
    const end = Date.now() + 2 * 86400000 + 14 * 3600000;
    const tick = () => {
      const ms = Math.max(0, end - Date.now());
      setLeft({
        d: Math.floor(ms / 86400000),
        h: Math.floor((ms % 86400000) / 3600000),
        m: Math.floor((ms % 3600000) / 60000),
        s: Math.floor((ms % 60000) / 1000),
      });
    };
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);
  const cells = [
    [left.d, "gün"],
    [left.h, "sa"],
    [left.m, "dk"],
    [left.s, "sn"],
  ];
  return (
    <div className="flex gap-3">
      {cells.map(([n, l]) => (
        <div key={String(l)} className="text-center">
          <div className="font-display text-3xl text-forest">{pad(Number(n))}</div>
          <div className="text-[10px] uppercase tracking-wider text-mute">{l}</div>
        </div>
      ))}
    </div>
  );
}

export default function LumenHome() {
  const { h, heroImg, gridCats, arrivals, slides, feat, shop, brand } = useHomeData();
  const curated = gridCats.slice(0, 5);
  const stories = (slides.length ? slides : feat ? [feat] : []).slice(0, 3);
  const pick = shop[0];

  return (
    <div>
      <section className="px-4 md:px-8 pt-4">
        <div className="relative overflow-hidden rounded-[1.8rem] min-h-[380px] md:min-h-[460px]">
          {heroImg && <img src={heroImg} alt="" className="absolute inset-0 w-full h-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-r from-paper via-paper/80 to-transparent" />
          <div className="relative z-10 p-8 md:p-14 max-w-xl min-h-[380px] md:min-h-[460px] flex flex-col justify-center">
            <h1 className="font-display text-4xl md:text-6xl leading-[1.05] text-ink">
              {lines(h.title || "Hayatınıza ilham verenleri keşfedin.")}
            </h1>
            {h.text && <p className="mt-4 text-mute max-w-md">{h.text}</p>}
            <Link
              to={h.ctaHref || "/magaza"}
              className="mt-7 self-start th-btn bg-forest text-cream px-6 py-3 text-sm inline-flex items-center gap-2"
            >
              {h.cta || "Hikâyeleri keşfet"} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="absolute right-8 top-8 hidden md:grid place-items-center w-28 h-28 rounded-full border border-forest/20 bg-paper/80">
            <div className="text-center">
              <Star size={16} className="mx-auto text-forest" />
              <p className="text-[10px] tracking-[0.14em] uppercase mt-1 text-forest">Editör seçimi</p>
            </div>
          </div>
        </div>
      </section>

      {curated.length > 0 && (
        <section className="px-5 md:px-8 py-10">
          <div className="flex items-end justify-between mb-5">
            <h2 className="text-lg font-semibold text-forest">Sizin için seçildi</h2>
            <Link to="/magaza" className="text-sm text-mute inline-flex items-center gap-1">
              Tümü <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {curated.map((c) => (
              <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="group">
                <div className="rounded-2xl overflow-hidden aspect-square bg-foam">
                  <img src={c.image} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                </div>
                <p className="mt-2 text-sm text-forest font-medium">{c.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {arrivals.length > 0 && (
        <section className="px-5 md:px-8 pb-6">
          <div className="flex items-end justify-between mb-5">
            <h2 className="text-lg font-semibold text-forest">Önerilenler</h2>
            <Link to="/magaza" className="text-sm text-mute">Kişiselleştir</Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {arrivals.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}

      {stories.length > 0 && (
        <section className="px-5 md:px-8 py-8">
          <div className="flex items-end justify-between mb-5">
            <h2 className="text-lg font-semibold text-forest">Trend hikâyeler</h2>
            <Link to="/blog" className="text-sm text-mute inline-flex items-center gap-1">
              Tümü <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {stories.map((s) => (
              <Link key={s.id || s.title} to={s.href || "/magaza"} className="relative rounded-[1.4rem] overflow-hidden min-h-[240px] group">
                <img src={s.image} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 to-ink/10" />
                <div className="relative p-5 min-h-[240px] flex flex-col justify-end text-cream">
                  {s.kicker && <span className="text-[10px] tracking-[0.16em] uppercase text-sand">{s.kicker}</span>}
                  <h3 className="font-display text-2xl mt-1">{s.title}</h3>
                  <span className="mt-3 text-sm inline-flex items-center gap-1">
                    {s.cta || "Keşfet"} <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="px-5 md:px-8 py-8 grid md:grid-cols-2 gap-4">
        <div className="rounded-[1.4rem] bg-cream/80 p-6 md:p-8 flex flex-col justify-between min-h-[220px]">
          <div>
            <h3 className="font-display text-3xl">Sınırlı süre</h3>
            <p className="text-sm text-mute mt-2">Seçili parçalarda stok bitene kadar.</p>
          </div>
          <div className="mt-6 flex items-end justify-between gap-4">
            <Countdown />
            {pick && (
              <Link to={`/urun/${pick.slug}`} className="hidden sm:block w-20 h-20 rounded-2xl overflow-hidden bg-foam">
                <img src={pick.image} alt="" className="w-full h-full object-cover" />
              </Link>
            )}
          </div>
        </div>
        <div className="rounded-[1.4rem] bg-foam/80 p-6 md:p-8">
          <h3 className="font-display text-3xl">Müşteri favorileri</h3>
          <p className="text-sm text-mute mt-2">{brand.name} alışverişlerinde güvenilir yorumlar.</p>
          <div className="mt-5 flex items-center gap-3">
            <div className="flex -space-x-2">
              <span className="w-8 h-8 rounded-full bg-sage border-2 border-paper" />
              <span className="w-8 h-8 rounded-full bg-clay border-2 border-paper" />
              <span className="w-8 h-8 rounded-full bg-forest border-2 border-paper" />
            </div>
            <div>
              <div className="flex items-center gap-1 text-forest font-semibold">
                <Star size={14} className="fill-earth text-earth" /> 4.8
              </div>
              <p className="text-xs text-mute">Doğrulanmış alışverişler</p>
            </div>
          </div>
          {pick && <p className="mt-4 text-sm text-forest">{pick.name} · {money(pick.price)}</p>}
        </div>
      </section>
    </div>
  );
}
