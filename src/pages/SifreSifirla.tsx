import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useMember } from "../member/MemberProvider";
import { useGrow } from "../grow/GrowProvider";

export default function SifreSifirla() {
  const { members } = useGrow();
  const { member, refresh } = useMember();
  const [sp] = useSearchParams();
  const token = sp.get("token") || "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!members) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Şifre</h1>
        <p className="mt-3 text-mute">Üyelik kapalı.</p>
      </div>
    );
  }

  if (member && !token) return <Navigate to="/hesap" replace />;

  async function sendMail(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    const r = await fetch("/api/member/forgot", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setErr("İstek alınamadı");
      return;
    }
    setMsg(
      d.mailed
        ? "Varsa bu adrese şifre sıfırlama bağlantısı gönderildi."
        : "İstek alındı. SMTP kapalıysa yönetici hesabı açabilir.",
    );
  }

  async function savePass(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/member/reset", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setErr(d.error === "sure" ? "Bağlantının süresi doldu" : d.error === "sifre" ? "Şifre en az 8 karakter" : "Bağlantı geçersiz");
      return;
    }
    await refresh();
  }

  return (
    <div className="max-w-md mx-auto px-5 py-14">
      <h1 className="font-display text-4xl uppercase">{token ? "Yeni şifre" : "Şifremi unuttum"}</h1>
      {token ? (
        <form className="mt-8 space-y-3" onSubmit={savePass}>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Yeni şifre (en az 8)"
            required
            minLength={8}
            className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
          />
          <button type="submit" disabled={busy} className="w-full bg-forest text-cream rounded-full py-3 text-sm">
            Kaydet ve giriş yap
          </button>
        </form>
      ) : (
        <form className="mt-8 space-y-3" onSubmit={sendMail}>
          <p className="text-sm text-mute">Kayıtlı e-postanıza sıfırlama bağlantısı gider.</p>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-posta"
            required
            className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
          />
          <button type="submit" disabled={busy} className="w-full bg-forest text-cream rounded-full py-3 text-sm">
            Gönder
          </button>
        </form>
      )}
      {err && <p className="text-sm text-earth mt-4">{err}</p>}
      {msg && <p className="text-sm text-sage mt-4">{msg}</p>}
      <p className="mt-8 text-sm">
        <Link to="/giris" className="underline text-sage">Giriş</Link>
      </p>
    </div>
  );
}
