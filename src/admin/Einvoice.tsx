import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

type Cfg = { enabled: boolean; prefix: string; webhook: string; lastNo: number; lastError: string };

export default function Einvoice() {
  const [cfg, setCfg] = useState<Cfg>({ enabled: true, prefix: "EA", webhook: "", lastNo: 0, lastError: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    fetch("/api/einvoice", { credentials: "include" })
      .then((r) => r.json())
      .then(setCfg)
      .catch(() => {});
  }

  useEffect(load, []);

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/einvoice", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    });
    setBusy(false);
    if (!r.ok) {
      setMsg("Kaydedilemedi");
      return;
    }
    setMsg("Kaydedildi");
    load();
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>E-fatura / e-arşiv</h1>
          <p className="ps-sub">Siparişten yazdırılabilir e-arşiv belgesi. İstersen entegratöre webhook gider. GİB’e doğrudan bağlanılmaz.</p>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
      <article className="ps-card">
        <label className="ps-check">
          <input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />
          E-fatura açık
        </label>
        <label className="ps-lab">Belge öneki</label>
        <input className="ps-input" value={cfg.prefix} onChange={(e) => setCfg({ ...cfg, prefix: e.target.value.toUpperCase() })} />
        <label className="ps-lab">Entegratör webhook (opsiyonel)</label>
        <input className="ps-input" value={cfg.webhook} onChange={(e) => setCfg({ ...cfg, webhook: e.target.value })} placeholder="https://…" />
        <p className="ps-sub">Paraşüt / Logo / İyzico e-fatura gibi servise JSON gider. Boşsa yalnızca yerel HTML üretilir.</p>
        {cfg.lastNo > 0 && <p className="ps-sub">Son sıra no: {cfg.lastNo}</p>}
        {cfg.lastError && <p className="ps-sub">{cfg.lastError}</p>}
        <div className="ps-head-actions" style={{ marginTop: 14 }}>
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>Kaydet</button>
        </div>
        <p className="ps-sub" style={{ marginTop: 16 }}>
          Satıcı unvanı <Link to="/ps-admin/ayarlar/sistem">Sistem ayarları</Link> fatura bloğundan gelir. Belge sipariş detayından kesilir.
        </p>
      </article>
    </div>
  );
}
