import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useMember } from "../member/MemberProvider";

const HATA: Record<string, string> = {
  token: "Bağlantı geçersiz veya kullanılmış.",
  sure: "Aktivasyon süresi doldu. Giriş sayfasından e-postayı yeniden isteyin.",
};

export default function Aktivasyon() {
  const { member, refresh } = useMember();
  const [sp] = useSearchParams();
  const token = sp.get("token") || "";
  const hata = sp.get("hata") || "";
  const [err, setErr] = useState(HATA[hata] || (hata ? "Aktivasyon başarısız." : ""));
  const [busy, setBusy] = useState(!!token);

  useEffect(() => {
    if (!token) return;
    let gone = false;
    fetch("/api/member/activate", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then(async (d) => {
        if (gone) return;
        if (!d.ok) {
          setErr(HATA[d.error] || "Aktivasyon başarısız.");
          setBusy(false);
          return;
        }
        await refresh();
      })
      .catch(() => {
        if (!gone) {
          setErr("Bağlantı kurulamadı.");
          setBusy(false);
        }
      });
    return () => {
      gone = true;
    };
  }, [token, refresh]);

  if (member) return <Navigate to="/hesap?aktivasyon=ok" replace />;

  return (
    <div className="max-w-md mx-auto px-5 py-14">
      <h1 className="font-display text-4xl uppercase">Hesap aktivasyonu</h1>
      {busy && <p className="mt-4 text-sm text-mute">Hesabınız açılıyor…</p>}
      {err && <p className="mt-4 text-sm text-earth">{err}</p>}
      {!token && !hata && (
        <p className="mt-4 text-sm text-mute">E-postanızdaki bağlantıyı kullanın.</p>
      )}
      <p className="mt-8 text-sm">
        <Link to="/giris" className="underline text-sage">Giriş yap</Link>
      </p>
    </div>
  );
}
