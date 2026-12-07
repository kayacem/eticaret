import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { money } from "../data/shop";
import { useGrow } from "../grow/GrowProvider";

const ST: Record<string, string> = {
  pending: "Bekliyor",
  packing: "Hazırlanıyor",
  shipping: "Kargoda",
  complete: "Teslim edildi",
  cancel: "İptal",
  return: "İade",
  exchange: "Değişim",
};

export default function TrackOrder() {
  const { orderTrack } = useGrow();
  const [id, setId] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");
  const [row, setRow] = useState<{
    id: string;
    status: string;
    payment: string;
    paid: boolean;
    total: number;
    items: { name: string; qty: number }[];
    cargo: { company: string; tracking: string; trackUrl: string };
  } | null>(null);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setRow(null);
    const q = new URLSearchParams({ id: id.trim(), phone: phone.replace(/\D/g, "") });
    const r = await fetch(`/api/order/track?${q}`);
    const d = await r.json();
    if (!d.ok) {
      setErr("Sipariş bulunamadı. Numara ve telefonu kontrol edin.");
      return;
    }
    setRow(d);
  }

  if (!orderTrack) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Sipariş takip</h1>
        <p className="mt-3 text-mute">Bu özellik kapalı.</p>
        <Link to="/magaza" className="inline-block mt-6 bg-forest text-cream rounded-full px-6 py-2.5 text-sm">Mağazaya dön</Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-5 py-14">
      <h1 className="font-display text-4xl uppercase">Sipariş takip</h1>
      <p className="mt-3 text-sm text-mute">Sipariş numarası ve siparişteki telefon ile sorgulayın.</p>
      <form className="mt-8 space-y-3" onSubmit={lookup}>
        <input value={id} onChange={(e) => setId(e.target.value)} placeholder="Sipariş no" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefon" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <button type="submit" className="w-full bg-forest text-cream rounded-full py-3 text-sm">Sorgula</button>
      </form>
      {err && <p className="text-sm text-earth mt-4">{err}</p>}
      {row && (
        <div className="mt-8 bg-cream rounded-2xl p-5 border border-sand space-y-2 text-sm">
          <p className="font-medium text-forest">#{row.id} · {ST[row.status] || row.status}</p>
          <p className="text-mute">{row.payment} · {row.paid ? "Ödendi" : "Ödenmedi"} · {money(row.total)}</p>
          <ul className="mt-3 space-y-1">
            {row.items.map((i, n) => (
              <li key={n}>{i.qty}× {i.name}</li>
            ))}
          </ul>
          {row.cargo.company && <p className="mt-3">{row.cargo.company} {row.cargo.tracking}</p>}
          {row.cargo.trackUrl && (
            <a className="text-sage underline" href={row.cargo.trackUrl} target="_blank" rel="noreferrer">Kargo takip</a>
          )}
        </div>
      )}
    </div>
  );
}
