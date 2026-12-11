import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { money } from "../data/shop";
import { ORDER_ST, ReturnPanel, type OrderRow } from "./ReturnFlow";

export default function Iade() {
  const [id, setId] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");
  const [row, setRow] = useState<OrderRow | null>(null);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setRow(null);
    const q = new URLSearchParams({ id: id.trim(), phone: phone.replace(/\D/g, "") });
    const r = await fetch(`/api/order/return?${q}`);
    const d = await r.json();
    if (!d.ok) {
      setErr("Sipariş bulunamadı. Numara ve telefonu kontrol edin.");
      return;
    }
    setRow(d);
  }

  return (
    <div className="max-w-xl mx-auto px-5 py-14">
      <h1 className="font-display text-4xl uppercase">İade talebi</h1>
      <p className="mt-3 text-sm text-mute">
        Sipariş numarası ve telefondaki son 10 hane ile talebinizi açın. Süreç panelimizden ilerler.
      </p>
      <form className="mt-8 space-y-3" onSubmit={lookup}>
        <input value={id} onChange={(e) => setId(e.target.value)} placeholder="Sipariş no" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefon" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <button type="submit" className="w-full bg-forest text-cream rounded-full py-3 text-sm">Sorgula</button>
      </form>
      {err && <p className="text-sm text-earth mt-4">{err}</p>}
      {row && (
        <div className="mt-8 bg-cream rounded-2xl p-5 border border-sand space-y-2 text-sm">
          <p className="font-medium text-forest">#{row.id} · {ORDER_ST[row.status] || row.status}</p>
          <p className="text-mute">{row.payment} · {row.paid ? "Ödendi" : "Ödenmedi"} · {money(row.total)}</p>
          <ul className="mt-3 space-y-1">
            {row.items.map((i) => (
              <li key={i.slug || i.name}>{i.qty}× {i.name}</li>
            ))}
          </ul>
          <ReturnPanel row={row} phone={phone} onUpdate={setRow} />
        </div>
      )}
      <p className="mt-8 text-sm text-mute">
        Koşullar: <Link to="/iade-iptal" className="underline text-sage">İptal ve iade</Link>
      </p>
    </div>
  );
}
