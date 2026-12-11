import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { day, tl } from "./format";

type Row = {
  id: string;
  email: string;
  phone: string;
  name: string;
  activated: boolean;
  google: boolean;
  provider: string;
  createdAt: string;
  lastLoginAt: string;
  credit: number;
};

type Google = { clientId: string; clientSecret: string; secretSet?: boolean };

export default function Members() {
  const [rows, setRows] = useState<Row[]>([]);
  const [google, setGoogle] = useState<Google>({ clientId: "", clientSecret: "" });
  const [q, setQ] = useState("");
  const [flag, setFlag] = useState("all");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [credit, setCredit] = useState<{ id: string; name: string; amount: string; note: string } | null>(null);

  function load() {
    fetch("/api/members", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setRows(d.members || []);
        setGoogle({
          clientId: d.google?.clientId || "",
          clientSecret: d.google?.clientSecret || "",
          secretSet: d.google?.secretSet,
        });
      })
      .catch(() => {});
  }

  useEffect(load, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((m) => {
      if (flag === "on" && !m.activated) return false;
      if (flag === "off" && m.activated) return false;
      if (flag === "google" && !m.google) return false;
      if (!s) return true;
      return (
        m.name.toLocaleLowerCase("tr").includes(s) ||
        m.email.includes(s) ||
        (m.phone || "").includes(s.replace(/\s/g, ""))
      );
    });
  }, [rows, q, flag]);

  async function saveGoogle() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/members/google", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(google),
    });
    setBusy(false);
    setMsg(r.ok ? "Google ayarları kaydedildi." : "Kayıt başarısız");
    if (r.ok) load();
  }

  async function act(id: string, action: string) {
    setBusy(true);
    const r = await fetch(`/api/members/${encodeURIComponent(id)}/action`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("İşlem olmadı");
      return;
    }
    setMsg(action === "resend" ? (d.mailed ? "Aktivasyon e-postası gönderildi." : "SMTP kapalı, e-posta gitmedi.") : "Güncellendi.");
    load();
  }

  async function saveCredit() {
    if (!credit) return;
    const amount = Number(credit.amount.replace(",", "."));
    if (!Number.isFinite(amount) || !amount) {
      setMsg("Tutar girin (eksi tutar bakiyeden düşer)");
      return;
    }
    setBusy(true);
    setMsg("");
    const r = await fetch(`/api/members/${encodeURIComponent(credit.id)}/credit`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, note: credit.note }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(d.error === "bakiye" ? "Bakiye yetersiz" : d.error === "yok" ? "Üye yok" : "Bakiye güncellenemedi");
      return;
    }
    setMsg(`${credit.name || "Üye"} bakiyesi ${tl(d.credit)}`);
    setCredit(null);
    load();
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Üyeler</h1>
          <p className="ps-sub">Vitrin kaydı, Google girişi ve hesap aktivasyonu</p>
        </div>
      </div>

      <article className="ps-card" style={{ marginBottom: 14 }}>
        <h2>Google ile giriş</h2>
        <p className="ps-sub">
          Google Cloud → APIs &amp; Services → Credentials. Yetkili JavaScript kaynağı site adresi, yönlendirme URI{" "}
          <code>/api/member/google/callback</code>. Client ID yeter; sunucu yönlendirmesi için Client Secret de kaydedin.
        </p>
        <label className="ps-lab">Client ID</label>
        <input className="ps-input" value={google.clientId} onChange={(e) => setGoogle({ ...google, clientId: e.target.value })} autoComplete="off" />
        <label className="ps-lab">Client Secret</label>
        <input
          className="ps-input"
          type="password"
          value={google.clientSecret}
          onChange={(e) => setGoogle({ ...google, clientSecret: e.target.value })}
          autoComplete="new-password"
        />
        <div className="ps-head-actions" style={{ marginTop: 14 }}>
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveGoogle}>
            Kaydet
          </button>
          <Link className="ps-btn" to="/ps-admin/ayarlar/sistem">SMTP (aktivasyon maili)</Link>
        </div>
      </article>

      {msg && <p className="ps-sub" style={{ marginBottom: 10 }}>{msg}</p>}

      {credit && (
        <article className="ps-card" style={{ marginBottom: 14 }}>
          <h2>Bakiye · {credit.name || "Üye"}</h2>
          <p className="ps-sub">Artı tutar yükler, eksi tutar düşer. Sepette bakiyeyle ödeme bu hesaptan gider.</p>
          <label className="ps-lab">Tutar (₺)</label>
          <input className="ps-input" value={credit.amount} onChange={(e) => setCredit({ ...credit, amount: e.target.value })} placeholder="100 veya -50" />
          <label className="ps-lab">Not</label>
          <input className="ps-input" value={credit.note} onChange={(e) => setCredit({ ...credit, note: e.target.value })} placeholder="İade, hediye, düzeltme…" />
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn" onClick={() => setCredit(null)}>Vazgeç</button>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveCredit}>Kaydet</button>
          </div>
        </article>
      )}

      <article className="ps-card">
        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ad, e-posta, telefon" />
          </label>
          <div className="ps-filters">
            <select value={flag} onChange={(e) => setFlag(e.target.value)}>
              <option value="all">Durum</option>
              <option value="on">Aktif</option>
              <option value="off">Bekleyen</option>
              <option value="google">Google</option>
            </select>
          </div>
        </div>
        {!filtered.length && <p className="ps-empty">Üye yok</p>}
        {!!filtered.length && (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Üye</th>
                  <th>E-posta</th>
                  <th>Bakiye</th>
                  <th>Kayıt</th>
                  <th>Durum</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name || "—"}</strong>
                      <div className="ps-mute">{m.phone || m.provider}</div>
                    </td>
                    <td className="ps-mono">{m.email}</td>
                    <td>{tl(m.credit || 0)}</td>
                    <td>{m.createdAt ? day(m.createdAt) : "—"}</td>
                    <td>
                      <span className={`ps-pill ${m.activated ? "ps-pill-ok" : "ps-pill-wait"}`}>
                        {m.activated ? (m.google ? "Aktif · Google" : "Aktif") : "Aktivasyon bekliyor"}
                      </span>
                    </td>
                    <td className="ps-row-act">
                      <button
                        type="button"
                        className="ps-btn"
                        disabled={busy}
                        onClick={() => setCredit({ id: m.id, name: m.name || m.email, amount: "", note: "" })}
                      >
                        Bakiye
                      </button>
                      {!m.activated && (
                        <>
                          <button type="button" className="ps-btn" disabled={busy} onClick={() => act(m.id, "activate")}>Aktif et</button>
                          <button type="button" className="ps-btn" disabled={busy} onClick={() => act(m.id, "resend")}>Mail gönder</button>
                        </>
                      )}
                      {m.activated && (
                        <button type="button" className="ps-btn" disabled={busy} onClick={() => act(m.id, "deactivate")}>Pasif</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
