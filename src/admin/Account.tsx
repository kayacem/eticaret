import { useEffect, useState } from "react";
import { useAuth } from "./auth";

export default function Account() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(!!user?.totp);
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState<string[]>([]);
  const [pass, setPass] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/me/2fa", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setEnabled(!!d.enabled))
      .catch(() => {});
  }, []);

  async function start() {
    setBusy(true);
    setMsg("");
    setBackup([]);
    const r = await fetch("/api/me/2fa/start", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("2FA başlatılamadı");
      return;
    }
    setSecret(d.secret || "");
    setOtpauth(d.otpauth || "");
  }

  async function confirm() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/me/2fa/confirm", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("Kod hatalı");
      return;
    }
    setEnabled(true);
    setSecret("");
    setOtpauth("");
    setCode("");
    setBackup(d.backup || []);
    setMsg("İki aşamalı doğrulama açıldı.");
    setTimeout(() => location.reload(), 1200);
  }

  async function disable() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/me/2fa/disable", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pass, code }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(d.error === "otp" ? "Kod hatalı" : "Şifre veya kod hatalı");
      return;
    }
    setEnabled(false);
    setPass("");
    setCode("");
    setMsg("2FA kapatıldı.");
  }

  async function savePass() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/me/password", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pass, next }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(d.error === "password" ? "Yeni şifre en az 6 karakter" : "Mevcut şifre hatalı");
      return;
    }
    setPass("");
    setNext("");
    setMsg("Şifre güncellendi.");
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Hesabım</h1>
          <p className="ps-sub">{user?.name} · {user?.username}</p>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <article className="ps-card" style={{ marginBottom: 14 }}>
        <h2>İki aşamalı doğrulama</h2>
        <p className="ps-sub">Google Authenticator veya benzeri uygulama. Yedek kodları bir kez gösterir.</p>
        {user?.require2fa && !enabled && <p className="ps-sub is-warn">Sistem 2FA zorunlu kılıyor. Lütfen etkinleştirin.</p>}
        {!enabled && !otpauth && (
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={start} style={{ marginTop: 12 }}>
            2FA’yı aç
          </button>
        )}
        {otpauth && (
          <div className="ps-2fa">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(otpauth)}`}
              alt="QR"
              width={180}
              height={180}
            />
            <div>
              <p className="ps-sub">Uygulamada QR tarat veya sırrı elle gir:</p>
              <p className="ps-mono ps-2fa-secret">{secret.replace(/(.{4})/g, "$1 ").trim()}</p>
              <label className="ps-lab">Doğrulama kodu</label>
              <input className="ps-input" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="000000" />
              <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={confirm} style={{ marginTop: 12 }}>
                Doğrula ve aç
              </button>
            </div>
          </div>
        )}
        {enabled && !otpauth && (
          <div style={{ marginTop: 12 }}>
            <p className="ps-pill ps-pill-ok">2FA açık</p>
            <label className="ps-lab">Mevcut şifre</label>
            <input className="ps-input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
            <label className="ps-lab">Authenticator kodu</label>
            <input className="ps-input" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="000000" />
            {user?.require2fa ? (
              <p className="ps-sub" style={{ marginTop: 12 }}>Sistem 2FA zorunlu; kapatılamaz.</p>
            ) : (
            <button type="button" className="ps-btn" disabled={busy} onClick={disable} style={{ marginTop: 12 }}>
              2FA’yı kapat
            </button>
            )}
          </div>
        )}
        {backup.length > 0 && (
          <div className="ps-backup">
            <p className="ps-sub">Yedek kodlar — bir kez gösterilir, sakla:</p>
            <ul>{backup.map((c) => <li key={c} className="ps-mono">{c}</li>)}</ul>
          </div>
        )}
      </article>

      <article className="ps-card">
        <h2>Şifre değiştir</h2>
        <div className="ps-split">
          <div>
            <label className="ps-lab">Mevcut şifre</label>
            <input className="ps-input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
          </div>
          <div>
            <label className="ps-lab">Yeni şifre</label>
            <input className="ps-input" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
        <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={savePass} style={{ marginTop: 14 }}>
          Şifreyi güncelle
        </button>
      </article>
    </div>
  );
}
