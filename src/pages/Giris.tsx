import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import GoogleBtn from "../member/GoogleBtn";
import { useMember } from "../member/MemberProvider";
import { useGrow } from "../grow/GrowProvider";

const GOOGLE_ERR: Record<string, string> = {
  google: "Google girişi ayarlanmamış",
  state: "Google oturumu zaman aşımına uğradı, yeniden deneyin",
  dogrulama: "Google e-postası doğrulanmamış",
  kapalı: "Üyelik kapalı",
};

export default function Giris() {
  const { members } = useGrow();
  const { member, cfg, refresh } = useMember();
  const [sp] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState(GOOGLE_ERR[sp.get("google") || ""] || "");
  const [busy, setBusy] = useState(false);
  const [needAct, setNeedAct] = useState("");

  if (!members) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Giriş</h1>
        <p className="mt-3 text-mute">Üyelik bu mağazada kapalı.</p>
      </div>
    );
  }

  if (member) return <Navigate to="/hesap" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setNeedAct("");
    const r = await fetch("/api/member/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const d = await r.json();
    setBusy(false);
    if (d.error === "aktivasyon") {
      setNeedAct(d.email || email);
      setErr("Hesabınız henüz aktif değil. E-postadaki bağlantıya tıklayın.");
      return;
    }
    if (!d.ok) {
      setErr(
        d.error === "limit"
          ? "Çok fazla deneme, biraz bekleyin"
          : d.error === "kapalı"
            ? "Üyelik kapalı"
            : "E-posta veya şifre hatalı",
      );
      return;
    }
    await refresh();
  }

  async function resend() {
    setBusy(true);
    await fetch("/api/member/resend", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: needAct || email }),
    });
    setBusy(false);
    setErr("Aktivasyon e-postası yeniden gönderildi (SMTP açıksa).");
  }

  return (
    <div className="max-w-md mx-auto px-5 py-14">
      <h1 className="font-display text-4xl uppercase">Giriş yap</h1>
      <p className="mt-3 text-sm text-mute">Üye hesabınızla alışverişe devam edin.</p>
      <form className="mt-8 space-y-3" onSubmit={onSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-posta"
          required
          autoComplete="email"
          className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Şifre"
          required
          autoComplete="current-password"
          className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
        />
        <button type="submit" disabled={busy} className="w-full bg-forest text-cream rounded-full py-3 text-sm disabled:opacity-50">
          {busy ? "…" : "Giriş yap"}
        </button>
      </form>
      {err && <p className="text-sm text-earth mt-4">{err}</p>}
      {needAct && (
        <button type="button" className="mt-2 text-sm text-sage underline" onClick={resend}>
          Aktivasyon e-postasını tekrar gönder
        </button>
      )}
      {cfg.google && <GoogleBtn onErr={setErr} />}
      <p className="mt-8 text-sm text-mute flex flex-wrap gap-4">
        <Link to="/uye-ol" className="underline text-sage">Üye ol</Link>
        <Link to="/sifre-sifirla" className="underline">Şifremi unuttum</Link>
      </p>
    </div>
  );
}
