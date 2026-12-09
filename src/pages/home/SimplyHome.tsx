import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { lines, useHomeData } from "./useHomeData";

export default function SimplyHome() {
  const { h, heroImg, brand, menuCats, gridCats, arrivals, shop, offer } = useHomeData();
  const cats = (gridCats.length ? gridCats : menuCats).slice(0, 3);
  const secret = (arrivals.length ? arrivals : shop).slice(0, 4);
  const swatches = menuCats.slice(0, 3);

  return (
    <div>
      <section className="relative min-h-[520px] md:min-h-[620px] bg-sage overflow-hidden">
        {heroImg && (
          <img
            src={heroImg}
            alt=""
            className="absolute inset-0 w-full h-full object-cover object-center mix-blend-multiply opacity-90"
          />
        )}
        <div className="absolute inset-0 bg-sage/55" />
        <div className="relative z-10 px-6 md:px-12 py-16 md:py-24 min-h-[520px] md:min-h-[620px] flex flex-col justify-end">
          <p className="font-display text-[18vw] md:text-[11rem] leading-[0.8] text-cream/95 tracking-tight lowercase">
            {brand.name.split(/\s+/)[0]?.toLowerCase() || "simply"}
          </p>
          <p className="text-cream/90 text-lg md:text-xl mt-2 max-w-md">
            {h.text || "Yumuşak formlarla sade bir hayat."}
          </p>
        </div>
        {swatches.length > 0 && (
          <div className="absolute right-5 top-1/2 -translate-y-1/2 hidden md:flex flex-col gap-3 z-10">
            {swatches.map((c) => (
              <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="w-20 rounded-2xl overflow-hidden bg-paper shadow-lg">
                {c.image && <img src={c.image} alt={c.title} className="w-full aspect-square object-cover" />}
                <p className="text-[10px] text-center py-1 text-forest truncate px-1">{c.title}</p>
              </Link>
            ))}
            <Link to="/magaza" className="th-btn bg-clay text-cream text-xs text-center py-2 px-3">
              Daha fazla
            </Link>
          </div>
        )}
      </section>

      <section className="px-5 md:px-12 py-14 grid lg:grid-cols-2 gap-8 items-center">
        <div>
          <h2 className="font-display text-4xl md:text-5xl text-forest leading-tight">
            {lines(h.title || "Yumuşak formlarla hayatı sadeleştirin")}
          </h2>
          {h.text && <p className="mt-4 text-mute max-w-md leading-relaxed">{h.text}</p>}
        </div>
        {heroImg && (
          <div className="rounded-[1.4rem] overflow-hidden aspect-[16/9] bg-foam">
            <img src={heroImg} alt="" className="w-full h-full object-cover" />
          </div>
        )}
      </section>

      {cats.length > 0 && (
        <section className="px-5 md:px-12 pb-12">
          <p className="text-mute mb-6">Popüler kategoriler</p>
          <div className="grid md:grid-cols-3 gap-4">
            {cats.map((c) => (
              <Link key={c.id} to={`/magaza/${c.seoUrl || c.id}`} className="group">
                <div className="rounded-[1.3rem] overflow-hidden aspect-[4/3] bg-foam">
                  <img src={c.image} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-semibold text-forest">{c.title}</span>
                  <span className="text-sm text-mute inline-flex items-center gap-1">
                    Mağaza <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="bg-forest text-cream py-12 md:py-16">
        <div className="px-5 md:px-12">
          <p className="text-[11px] tracking-[0.22em] uppercase text-sand mb-3">
            {offer?.kicker || "Gizli koleksiyon · sınırlı adet"}
          </p>
          <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center">
            <div>
              <h2 className="font-display text-4xl md:text-5xl">
                {offer?.title || "Oturun. Uzanın. Şimdi dinlenin."}
              </h2>
              <p className="mt-4 text-foam/80 max-w-lg">
                {h.text || "Rahatlamak ve evde kalmak için seçilmiş parçalar."}
              </p>
              <Link to={offer?.href || "/magaza"} className="inline-flex mt-6 text-sm underline underline-offset-4">
                {offer?.cta || "Koleksiyonu gör"}
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {secret.map((p) => (
                <Link key={p.slug} to={`/urun/${p.slug}`} className="rounded-2xl overflow-hidden bg-moss/40">
                  <img src={p.image} alt={p.name} className="w-full aspect-square object-cover" />
                  <p className="text-[11px] p-2 truncate">{p.name}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {arrivals.length > 0 && (
        <section className="px-5 md:px-12 py-12">
          <h2 className="font-display text-3xl mb-6">Koleksiyon</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {arrivals.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
