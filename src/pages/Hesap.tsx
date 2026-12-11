import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { money } from "../data/shop";
import { useMember } from "../member/MemberProvider";
import { useGrow } from "../grow/GrowProvider";

type Ord = {
  id: string;
  status: string;
  total: number;
  payment: string;
  paid: boolean;
  createdAt: string;
  items: { name: string; qty: number }[];
};

const ST: Record<string, string> = {
  pending: "Alındı",
  packing: "Hazırlanıyor",
  shipping: "Kargoda",
  complete: "Tamamlandı",
  cancel: "İptal",
  return: "İade",
};

export default function Hesap() {
  const { members } = useGrow();
  const { member, logout, refresh } = useMember();
  const [sp] = useSearchParams();
  const [name, setName] = useState(member?.name || "");
  const [phone, setPhone] = useState(member?.phone || "");
  const [password, setPassword] = useState("");
  const [current, setCurrent] = useState("");
  const [msg, setMsg] = useState(sp.get("aktivasyon") === "ok" ? "Hesabınız aktif." : sp.get("google") === "ok" ? "Google ile giriş yapıldı." : "");
  const [err, setErr] = useState("");
  const [orders, setOrders] = useState<Ord[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (member) {
      setName(member.name);
      setPhone(member.phone || "");
    }
  }, [member]);

  useEffect(() => {
    if (!member) return;
    fetch("/api/member/orders", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
  }, [member]);

  if (!members) return <Navigate to="/" replace />;
  if (!member) return <Navigate to="/giris" replace />;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    const r = await fetch("/api/member/me", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, password: password || undefined, current: current || undefined }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setErr(d.error === "mevcut" ? "Mevcut şifre hatalı" : d.error === "sifre" ? "Yeni şifre en az 8 karakter" : "Kaydedilemedi");
      return;
    }
    setPassword("");
    setCurrent("");
    setMsg("Kaydedildi.");
    await refresh();
  }

  return (
    <div className="max-w-xl mx-auto px-5 py-14">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl uppercase">Hesabım</h1>
          <p className="mt-2 text-sm text-mute">{member.email}</p>
          <p className="mt-1 text-sm text-forest">Bakiye: {money(member.credit || 0)}</p>
        </div>
        <button
          type="button"
          className="text-sm underline text-mute"
          onClick={async () => {
            await logout();
          }}
        >
          Çıkış
        </button>
      </div>

      {msg && <p className="text-sm text-sage mt-4">{msg}</p>}
      {err && <p className="text-sm text-earth mt-4">{err}</p>}

      <form className="mt-8 space-y-3" onSubmit={save}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad soyad" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefon" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        {member.google && !password && (
          <p className="text-xs text-mute">Google ile bağlı. İsterseniz e-posta şifresi de ekleyin.</p>
        )}
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Mevcut şifre (değiştirirken)" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Yeni şifre" minLength={8} className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
        <button type="submit" disabled={busy} className="w-full bg-forest text-cream rounded-full py-3 text-sm">
          Bilgileri kaydet
        </button>
      </form>

      <h2 className="font-display text-2xl uppercase mt-12">Siparişlerim</h2>
      {!orders.length && <p className="mt-3 text-sm text-mute">Henüz sipariş yok.</p>}
      <ul className="mt-4 space-y-3">
        {orders.map((o) => (
          <li key={o.id} className="bg-cream rounded-2xl p-4 border border-sand text-sm">
            <p className="font-medium text-forest">#{o.id} · {ST[o.status] || o.status}</p>
            <p className="text-mute mt-1">{money(o.total)} · {o.payment} · {o.paid ? "Ödendi" : "Ödenmedi"}</p>
            <ul className="mt-2 text-mute">
              {o.items.map((i, n) => (
                <li key={n}>{i.qty}× {i.name}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-mute">
        <Link to="/siparis-takip" className="underline">Sipariş takip</Link>
        {" · "}
        <Link to="/iade" className="underline">İade talebi</Link>
      </p>
    </div>
  );
}
