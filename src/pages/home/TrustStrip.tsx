import { Clock, CreditCard, RotateCcw, Truck } from "lucide-react";

const ITEMS = [
  { Icon: Truck, t: "Ücretsiz kargo", d: "Belirlenen tutarın üzerinde" },
  { Icon: RotateCcw, t: "Kolay iade", d: "14 gün cayma hakkı" },
  { Icon: CreditCard, t: "Güvenli ödeme", d: "3D Secure ödeme" },
  { Icon: Clock, t: "Destek", d: "Sipariş ve ürün yardımı" },
];

export default function TrustStrip({ dark = false }: { dark?: boolean }) {
  return (
    <section className={`px-5 md:px-8 py-8 ${dark ? "bg-forest text-foam" : "border-t border-sand/60"}`}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {ITEMS.map(({ Icon, t, d }) => (
          <div key={t} className="flex items-start gap-3">
            <Icon size={22} className={dark ? "text-sand" : "text-sage"} />
            <div>
              <div className={`text-sm font-semibold ${dark ? "text-cream" : "text-forest"}`}>{t}</div>
              <div className={`text-xs mt-0.5 ${dark ? "text-foam/70" : "text-mute"}`}>{d}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
