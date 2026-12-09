import { ArrowLeft, ArrowRight, FlaskConical, Leaf, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import CampaignBanner from "../components/CampaignBanner";
import ProductCard from "../components/ProductCard";
import { useCatalog } from "../catalog/CatalogProvider";
import { useCms } from "../cms/CmsProvider";

const ICONS = [Leaf, FlaskConical, ShieldCheck, Sparkles];

function lines(s: string) {
  return s.split("\n").map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line}
    </span>
  ));
}

export default function Home() {
  const [slide, setSlide] = useState(0);
  const { shop, menuCats } = useCatalog();
  const cms = useCms();
  const h = cms.hero;
  const slides = cms.slides.filter((s) => s.enabled !== false && s.image);
  const feat = slides[slide] || slides[0];
  const arrivals = shop.filter((p) => p.featured).slice(0, 4);
  const showArrivals = arrivals.length ? arrivals : shop.slice(0, 4);
  const tiles = menuCats.slice(0, 4);
  const gridCats = menuCats;
  const sec = cms.sections;
  const values = cms.values.length
    ? cms.values
    : [
        { t: "Doğal içerik", d: "Katkısız, toksinsiz" },
        { t: "Klinik özen", d: "Saf distilasyon" },
        { t: "Hayvan dostu", d: "Test edilmez" },
        { t: "Her cilt tipi", d: "Nazik ve etkili" },
      ];

  return (
    <div>
      <section className="px-5 md:px-8 pt-6 md:pt-8">
        <div className="relative overflow-hidden rounded-[1.6rem] bg-gradient-to-br from-cream via-paper to-foam">
          <div className="grid lg:grid-cols-[1.05fr_1.15fr] gap-4 items-center p-6 md:p-10 lg:p-12">
            <div className="relative z-10">
              {h.kicker && <p className="text-[11px] tracking-[0.28em] uppercase text-sage mb-4">{h.kicker}</p>}
              <h1 className="font-display text-[2.6rem] sm:text-5xl md:text-[3.5rem] uppercase">
                {lines(h.title || "TASARIM.\nSICAKLIK.\nDAHA İYİ BAKIM.")}
              </h1>
              {h.text && <p className="mt-5 text-mute max-w-md leading-relaxed">{h.text}</p>}
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to={h.ctaHref || "/magaza"} className="bg-clay text-white rounded-full px-6 py-3 text-sm inline-flex items-center gap-2">
                  {h.cta || "Koleksiyonu keşfet"} <ArrowRight size={16} />
                </Link>
                {h.secondary && (
                  <Link to={h.secondaryHref || "/kurumsal"} className="border border-forest/25 rounded-full px-6 py-3 text-sm text-forest">
                    {h.secondary}
                  </Link>
                )}
              </div>
              {h.customers && (
                <div className="mt-7 flex items-center gap-3">
                  <div className="flex -space-x-2">
                    <span className="w-8 h-8 rounded-full bg-sage border-2 border-paper" />
                    <span className="w-8 h-8 rounded-full bg-clay border-2 border-paper" />
                    <span className="w-8 h-8 rounded-full bg-forest border-2 border-paper" />
                    <img src="/images/founder.jpg" alt="" className="w-8 h-8 rounded-full object-cover object-top border-2 border-paper" />
                  </div>
                  <p className="text-xs text-mute">{h.customers}</p>
                </div>
              )}
            </div>

            <div className="relative min-h-[340px] md:min-h-[420px]">
              <img
                src={h.image || "/images/masaj-gorsel.jpg"}
                alt={h.title ? h.title.replace(/\n/g, " ") : "BIO INTENSE doğal yağlar"}
                className="absolute inset-0 w-full h-full object-cover rounded-[1.4rem]"
              />
              {(h.badgeTitle || h.badgeImage) && (
                <div className="absolute top-4 right-4 bg-paper rounded-2xl p-3 shadow-lg w-[210px] hidden sm:block">
                  <div className="flex gap-3 items-center">
                    <img src={h.badgeImage || "/images/gul-yagi.jpeg"} alt={h.badgeTitle || "Sezon ürünü"} className="w-12 h-12 rounded-xl object-cover" />
                    <div>
                      <div className="text-[11px] text-mute">Sezon</div>
                      <div className="font-medium text-sm text-forest">{h.badgeTitle}</div>
                      <div className="text-[11px] text-sage">{h.badgeSub}</div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-3">
                    <span className="w-7 h-7 rounded-full border border-sand grid place-items-center text-mute">
                      <ArrowLeft size={12} />
                    </span>
                    <span className="w-7 h-7 rounded-full border border-sand grid place-items-center text-mute">
                      <ArrowRight size={12} />
                    </span>
                  </div>
                </div>
              )}
              {(h.trust1Title || h.trust2Title) && (
                <div className="absolute bottom-4 right-4 space-y-2 hidden md:block w-52">
                  {h.trust1Title && (
                    <div className="bg-paper rounded-2xl p-3 shadow-md flex gap-2 items-start">
                      <Truck size={16} className="text-sage mt-0.5 shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-forest">{h.trust1Title}</div>
                        <div className="text-[11px] text-mute">{h.trust1Text}</div>
                      </div>
                    </div>
                  )}
                  {h.trust2Title && (
                    <div className="bg-paper rounded-2xl p-3 shadow-md flex gap-2 items-start">
                      <ShieldCheck size={16} className="text-sage mt-0.5 shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-forest">{h.trust2Title}</div>
                        <div className="text-[11px] text-mute">{h.trust2Text}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {sec.tiles && tiles.length > 0 && (
        <section className="px-5 md:px-8 py-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {tiles.map((c) => (
              <Link
                key={c.id}
                to={`/magaza/${c.seoUrl || c.id}`}
                className="rounded-[1.4rem] bg-cream/80 p-4 text-center hover:shadow-md transition"
              >
                <div className="rounded-2xl overflow-hidden aspect-square mb-3 bg-paper">
                  <img src={c.image} alt={c.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex items-center justify-center gap-2 text-forest">
                  <span className="font-medium">{c.title}</span>
                  <span className="w-6 h-6 rounded-full bg-white grid place-items-center">
                    <ArrowRight size={12} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {sec.slider && feat && (
        <section className="px-5 md:px-8 pb-4">
          <div className="relative rounded-[1.6rem] overflow-hidden min-h-[320px] md:min-h-[380px]">
            <img src={feat.image} alt={feat.title || "BIO INTENSE koleksiyon"} className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-forest/80 via-forest/40 to-transparent" />
            <div className="relative p-8 md:p-12 text-cream max-w-lg min-h-[320px] md:min-h-[380px] flex flex-col justify-center">
              <p className="text-[11px] tracking-[0.22em] uppercase text-sand">{feat.kicker}</p>
              <h2 className="font-display text-4xl md:text-5xl mt-2 uppercase text-cream">{feat.title}</h2>
              <p className="mt-4 text-foam/85 leading-relaxed">{feat.text}</p>
              <Link to={feat.href || "/magaza"} className="mt-6 self-start bg-paper text-forest rounded-full px-5 py-2.5 text-sm inline-flex items-center gap-2">
                {feat.cta || "Koleksiyonu aç"} <ArrowRight size={14} />
              </Link>
              {slides.length > 1 && (
                <div className="flex gap-2 mt-8">
                  <button
                    type="button"
                    onClick={() => setSlide((s) => (s === 0 ? slides.length - 1 : s - 1))}
                    className="w-10 h-10 rounded-full bg-clay text-white grid place-items-center"
                    aria-label="Önceki"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlide((s) => (s + 1) % slides.length)}
                    className="w-10 h-10 rounded-full bg-paper text-forest grid place-items-center"
                    aria-label="Sonraki"
                  >
                    <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {sec.values && (
        <section className="px-5 md:px-10 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {values.map((x, i) => {
            const Icon = ICONS[i % ICONS.length];
            return (
              <div key={x.t || i}>
                <Icon className="mx-auto text-sage mb-2" size={22} />
                <div className="text-sm font-medium text-forest">{x.t}</div>
                <div className="text-xs text-mute mt-0.5">{x.d}</div>
              </div>
            );
          })}
        </section>
      )}

      {sec.categories && (
        <section className="px-5 md:px-8 py-4">
          <h2 className="text-center font-display text-3xl uppercase mb-8">{sec.catsTitle || "Kategoriye göre alışveriş"}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {gridCats.map((c) => (
              <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="group">
                <div className="rounded-2xl overflow-hidden aspect-[4/5] bg-foam">
                  <img src={c.image} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                </div>
                <div className="mt-2 text-center text-[12px] tracking-[0.14em] uppercase text-forest">{c.title}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {sec.campaign !== false && <CampaignBanner />}

      {sec.arrivals && (
        <section className="px-5 md:px-8 py-10">
          <div className="flex items-end justify-between mb-8">
            <h2 className="font-display text-3xl uppercase">{sec.arrivalsTitle || "Yeni gelenler"}</h2>
            <Link to="/magaza" className="text-sm tracking-wide uppercase text-sage">Tümünü gör</Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 md:gap-6">
            {showArrivals.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
