import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, X } from "lucide-react";
import { useCart } from "../cart";
import { useCatalog } from "../catalog/CatalogProvider";
import { money } from "../data/shop";

export default function CartToast() {
  const { lastAdded } = useCart();
  const { bySlug } = useCatalog();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!lastAdded) return;
    setOpen(true);
    const t = window.setTimeout(() => setOpen(false), 4200);
    return () => window.clearTimeout(t);
  }, [lastAdded]);

  if (!open || !lastAdded) return null;
  const p = bySlug(lastAdded.slug);
  if (!p) return null;

  return (
    <div
      role="status"
      className="fixed z-50 left-4 right-4 bottom-24 md:left-auto md:right-6 md:bottom-6 md:w-[380px] bg-paper border border-sand shadow-[0_16px_50px_rgba(30,40,20,0.18)] rounded-2xl p-3.5 flex gap-3 items-center"
    >
      <span className="shrink-0 w-10 h-10 rounded-full bg-forest text-cream grid place-items-center">
        <Check size={18} strokeWidth={2.4} />
      </span>
      {p.image && (
        <img src={p.image} alt="" className="w-14 h-14 rounded-xl object-cover bg-foam shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] tracking-[0.14em] uppercase text-sage">Sepete eklendi</p>
        <p className="font-medium text-forest truncate leading-snug">{p.name}</p>
        <p className="text-sm text-mute">{money(p.price)}</p>
        <Link to="/sepet" className="inline-block mt-1 text-sm text-forest underline underline-offset-2">
          Sepeti gör
        </Link>
      </div>
      <button
        type="button"
        aria-label="Kapat"
        className="self-start text-mute hover:text-forest"
        onClick={() => setOpen(false)}
      >
        <X size={16} />
      </button>
    </div>
  );
}
