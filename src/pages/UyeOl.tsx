import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import GoogleBtn from "../member/GoogleBtn";
import { useMember } from "../member/MemberProvider";
import { useGrow } from "../grow/GrowProvider";

export default function UyeOl() {
  const { members } = useGrow();
  const { member, cfg } = useMember();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ mailed: boolean } | null>(null);

  if (!members) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Üye ol</h1>
        <p className="mt-3 text-mute">Üyelik bu mağazada kapalı.</p>
      </div>
    );
  }

  if (member) return <Navigate to="/hesap" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/member/register", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, password }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setErr(
        d.error === "var"
          ? "Bu e-posta ile kayıtlı hesap var"
          : d.error === "sifre"
            ? "Şifre en az 8 karakter olmalı"
            : d.error === "email"
              ? "Geçerli bir e-posta girin"
              : d.error === "ad"
                ? "Ad soyad gerekli"
                : d.error === "limit"
                  ? "Çok fazla deneme"
                  : "Kayıt tamamlanamadı",
      );
      return;
    }
    setDone({ mailed: !!d.mailed });
  }

  if (done) {
    return (
      <div className="max-w-md mx-auto px-5 py-14">
        <h1 className="font-display text-4xl uppercase">E-postanızı kontrol edin</h1>
        <p className="mt-4 text-sm text-mute leading-relaxed">
          {done.mailed
            ? "Hesabınız oluşturuldu. Aktivasyon bağlantısını e-postanıza gönderdik. Bağlantıya tıklayınca giriş yapabilirsiniz."
            : "Hesabınız oluşturuldu fakat aktivasyon e-postası gönderilemedi (SMTP kapalı veya hatalı). Mağaza yöneticisi hesabı açabilir veya SMTP kaydedildikten sonra giriş sayfasından e-postayı tekrar isteyebilirsiniz."}
        </p>
        <p className="mt-6 text-sm">
          <Link to="/giris" className="underline text-sage">Giriş sayfasına dön</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-5 py-14">
      <h1 className="font-display text-4xl uppercase">Üye ol</h1>
      <p className="mt-3 text-sm text-mute">Kayıttan sonra e-postanızdaki bağlantı ile hesabı aktifleştirin.</p>
      <form className="mt-8 space-y-3" onSubmit={onSubmit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ad soyad"
          required
          autoComplete="name"
          className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
        />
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
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Telefon (isteğe bağlı)"
          autoComplete="tel"
          className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Şifre (en az 8 karakter)"
          required
          minLength={8}
          autoComplete="new-password"
          className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
        />
        <button type="submit" disabled={busy} className="w-full bg-forest text-cream rounded-full py-3 text-sm disabled:opacity-50">
          {busy ? "…" : "Kayıt ol"}
        </button>
      </form>
      {err && <p className="text-sm text-earth mt-4">{err}</p>}
      {cfg.google && <GoogleBtn onErr={setErr} />}
      <p className="mt-8 text-sm text-mute">
        Hesabınız var mı? <Link to="/giris" className="underline text-sage">Giriş yap</Link>
      </p>
    </div>
  );
}
