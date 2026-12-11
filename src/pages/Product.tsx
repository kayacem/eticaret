import { useMemo, useState } from "react";
import { Heart } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useCart } from "../cart";
import { useCatalog } from "../catalog/CatalogProvider";
import { KIND_LABEL, money, sellPrice } from "../catalog/types";
import ProductQuestions from "../components/ProductQuestions";
import ProductReviews from "../components/ProductReviews";
import ProductShare from "../components/ProductShare";
import Breadcrumb from "../components/Breadcrumb";
import RelatedProducts from "../components/RelatedProducts";
import Stars from "../components/Stars";
import { useFav } from "../fav";
import { useGrow } from "../grow/GrowProvider";
import { useReviews } from "../reviews/ReviewsProvider";

export default function Product() {
  const { slug } = useParams();
  const { bySlug, products, catById } = useCatalog();
  const { of } = useReviews();
  const p = slug ? bySlug(slug) : undefined;
  const raw = products.find((x) => x.slug === slug);
  const { add } = useCart();
  const { has, toggle } = useFav();
  const { favorites, stockAlert } = useGrow();
  const [added, setAdded] = useState(false);
  const [img, setImg] = useState(0);
  const [opt, setOpt] = useState<Record<string, string>>({});
  const [alertMail, setAlertMail] = useState("");
  const [alertMsg, setAlertMsg] = useState("");

  const images = raw?.images?.length ? raw.images : p?.image ? [p.image] : [];
  const variantPrice = useMemo(() => {
    if (!raw?.variants?.length) return raw ? sellPrice(raw) : p?.price || 0;
    let price = sellPrice(raw);
    for (const v of raw.variants) {
      const id = opt[v.name];
      const o = v.options.find((x) => x.id === id || x.label === id);
      if (o && o.price > 0) price = o.price;
    }
    return price;
  }, [raw, opt, p]);

  if (!p) {
    return (
      <div className="p-10 text-center">
        Ürün bulunamadı. <Link to="/magaza" className="underline">Mağaza</Link>
      </div>
    );
  }

  const cat = catById(raw?.subcategoryId || raw?.categoryId || p.kind);
  const list = raw?.price || p.price;
  const onSale = raw && raw.salePrice > 0 && raw.salePrice < raw.price;
  const mode = raw?.stockMode || (typeof raw?.stock === "number" && raw.stock <= 0 ? "out" : "in_stock");
  const out = mode === "out";

  const rating = of(p.slug);

  return (
    <>
    <div className="px-5 md:px-8 py-10 grid md:grid-cols-2 gap-10">
      <div>
        <div className="rounded-[2rem] overflow-hidden bg-foam aspect-square">
          {images[img] && <img src={images[img]} alt={`${p.name} ürün görseli`} className="w-full h-full object-cover" />}
        </div>
        {images.length > 1 && (
          <div className="flex gap-2 mt-3">
            {images.map((src, i) => (
              <button key={src + i} type="button" className={`w-16 h-16 rounded-xl overflow-hidden border ${i === img ? "border-forest" : "border-sand"}`} onClick={() => setImg(i)}>
                <img src={src} alt={`${p.name} ${i + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
        {raw?.video && (
          <video src={raw.video} controls className="mt-4 w-full rounded-2xl" />
        )}
      </div>
      <div className="flex flex-col justify-center">
        <Breadcrumb
          items={[
            { to: "/", label: "Ana sayfa" },
            { to: "/magaza", label: "Mağaza" },
            ...(cat?.seoUrl ? [{ to: `/magaza/${cat.seoUrl}`, label: cat.title }] : []),
            { label: p.name },
          ]}
        />
        <p className="text-[11px] tracking-[0.2em] uppercase text-sage">
          {cat?.title || KIND_LABEL[p.kind] || p.kind}
          {p.volume ? ` · ${p.volume}` : ""}
        </p>
        <h1 className="font-display text-4xl md:text-5xl mt-2 uppercase">{p.name}</h1>
        {p.latin && <p className="italic text-mute mt-1">{p.latin}</p>}
        <p className="text-2xl text-earth mt-4">
          {onSale && <span className="text-mute line-through text-lg mr-2">{money(list)}</span>}
          {money(variantPrice)}
        </p>
        {rating.count > 0 && (
          <p className="mt-2 flex items-center gap-2 text-sm text-mute">
            <Stars value={rating.avg} size={15} className="text-earth" />
            {rating.avg} · {rating.count} yorum
          </p>
        )}
        <p className="mt-4 text-mute leading-relaxed">{p.blurb}</p>
        {raw?.variants?.map((v) => (
          <div key={v.name} className="mt-4">
            <p className="text-sm font-medium text-forest">{v.name}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {v.options.map((o) => {
                const on = opt[v.name] === o.id || opt[v.name] === o.label;
                return (
                  <button
                    key={o.id || o.label}
                    type="button"
                    onClick={() => setOpt((s) => ({ ...s, [v.name]: o.id || o.label }))}
                    className={`px-3 py-1.5 rounded-full text-sm border ${on ? "bg-forest text-cream border-forest" : "border-sand"}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {raw?.attrs?.length ? (
          <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
            {raw.attrs.map((a) => (
              <div key={a.k} className="bg-cream rounded-xl px-3 py-2">
                <dt className="text-[11px] text-mute">{a.k}</dt>
                <dd className="text-forest">{a.v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {mode === "preorder" && <p className="mt-4 text-sm text-earth">Ön sipariş — stok gelince gönderilir.</p>}
        {out && <p className="mt-4 text-sm text-earth">Stokta yok.</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            disabled={out}
            onClick={() => {
              add(p.slug);
              setAdded(true);
              window.setTimeout(() => setAdded(false), 1800);
            }}
            className={`rounded-full px-8 py-3 text-sm tracking-wide disabled:opacity-40 transition ${
              added ? "bg-sage text-cream" : "bg-forest text-cream"
            }`}
          >
            {out ? "Stokta yok" : added ? "Eklendi" : mode === "preorder" ? "Ön sipariş ver" : "Sepete ekle"}
          </button>
          {favorites && (
          <button
            type="button"
            onClick={() => toggle(p.slug)}
            className="border border-sand rounded-full px-5 py-3 text-sm text-forest inline-flex items-center gap-2"
          >
            <Heart size={16} className={has(p.slug) ? "fill-earth text-earth" : ""} />
            {has(p.slug) ? "Favoride" : "Favoriye ekle"}
          </button>
          )}
        </div>
        <ProductShare name={p.name} slug={p.slug} />
        {out && stockAlert && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch("/api/grow/alert", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug: p.slug, email: alertMail }),
              });
              const d = await r.json();
              setAlertMsg(d.ok ? "Stok gelince haber vereceğiz." : "E-posta gerekli");
            }}
          >
            <input
              value={alertMail}
              onChange={(e) => setAlertMail(e.target.value)}
              type="email"
              required
              placeholder="E-posta — stokta haber ver"
              className="flex-1 border border-sand rounded-full px-4 py-2.5 text-sm outline-none bg-paper"
            />
            <button type="submit" className="bg-forest text-cream rounded-full px-4 text-sm">Kaydet</button>
          </form>
        )}
        {alertMsg && <p className="text-sm text-sage mt-2">{alertMsg}</p>}
        <div className="mt-8 space-y-4 text-sm">
          {p.benefits.length > 0 && (
            <div>
              <h2 className="font-medium text-forest">Faydaları</h2>
              <ul className="list-disc pl-5 text-mute mt-1 space-y-1">{p.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
          )}
          {p.content && (
            <div>
              <h2 className="font-medium text-forest">İçerik</h2>
              <p className="text-mute mt-1">{p.content}</p>
            </div>
          )}
          {p.use.length > 0 && (
            <div>
              <h2 className="font-medium text-forest">Kullanım</h2>
              <ul className="list-disc pl-5 text-mute mt-1 space-y-1">{p.use.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </div>
    <ProductReviews slug={p.slug} name={p.name} />
    <ProductQuestions slug={p.slug} name={p.name} />
    <RelatedProducts slug={p.slug} />
    </>
  );
}
