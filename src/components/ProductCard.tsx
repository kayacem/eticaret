import { useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "../cart";
import { money, type ShopProduct } from "../data/shop";
import { useFav } from "../fav";
import { useGrow } from "../grow/GrowProvider";
import { useReviews } from "../reviews/ReviewsProvider";
import { useShop } from "../shop/ShopProvider";
import { themeById } from "../shop/themes";
import Stars from "./Stars";

export default function ProductCard({ p }: { p: ShopProduct }) {
  const { add } = useCart();
  const { has, toggle } = useFav();
  const { favorites } = useGrow();
  const { theme } = useShop();
  const card = themeById(theme).card;
  const rating = useReviews().of(p.slug);
  const on = has(p.slug);
  const [added, setAdded] = useState(false);
  return (
    <article className="group">
      <div className="relative rounded-2xl overflow-hidden bg-foam aspect-square">
        <Link to={`/urun/${p.slug}`} className="block h-full">
          <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500" />
        </Link>
        {favorites && (
        <button
          type="button"
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-paper/90 grid place-items-center text-forest shadow-sm"
          aria-label="Favori"
          onClick={() => toggle(p.slug)}
        >
          <Heart size={16} className={on ? "fill-earth text-earth" : ""} />
        </button>
        )}
      </div>
      <Link to={`/urun/${p.slug}`}>
        <h3 className="mt-3 font-medium text-forest leading-snug">{p.name}</h3>
      </Link>
      <p className="text-sm text-mute mt-0.5">
        {p.listPrice && p.listPrice > p.price ? (
          <>
            <span className="line-through mr-1.5">{money(p.listPrice)}</span>
            <span className="text-earth">{money(p.price)}</span>
          </>
        ) : (
          money(p.price)
        )}
      </p>
      {rating.count > 0 && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-mute">
          <Stars value={rating.avg} size={12} className="text-earth" />
          {rating.avg} ({rating.count})
        </p>
      )}
      {p.stockMode === "out" || (p.stockMode !== "preorder" && (p.stock ?? 1) <= 0) ? (
        <p className="mt-3 text-[11px] tracking-[0.16em] uppercase text-earth">Stokta yok</p>
      ) : card !== "quiet" ? (
        <button
          type="button"
          onClick={() => {
            add(p.slug);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1800);
          }}
          className={
            card === "solid"
              ? `th-btn mt-3 w-full py-2.5 text-[12px] font-semibold transition ${
                  added ? "bg-forest text-cream" : "bg-clay text-white hover:opacity-90"
                }`
              : `mt-3 w-full rounded-full py-2 text-[11px] tracking-[0.16em] uppercase transition ${
                  added
                    ? "bg-forest text-cream border border-forest"
                    : "border border-forest/25 hover:bg-forest hover:text-cream"
                }`
          }
        >
          {added ? "Eklendi" : p.stockMode === "preorder" ? "Ön sipariş" : "Sepete ekle"}
        </button>
      ) : null}
    </article>
  );
}
