import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FileText, Landmark, Link2, Unplug, Webhook } from "lucide-react";
import { day, tl } from "./format";

type Row = {
  id: string;
  customer: string;
  total: number;
  at: string;
  no: string;
  status: string;
  provider: string;
  url: string;
  eDoc: string;
};

type Cfg = {
  enabled: boolean;
  prefix: string;
  webhook: string;
  lastNo: number;
  lastError: string;
  provider: "local" | "parasut" | "webhook";
  clientId: string;
  hasSecret: boolean;
  companyId: string;
  companyName: string;
  connected: boolean;
  vatRate: number;
  vatInclusive: boolean;
  formalize: boolean;
  redirectUri: string;
  recent: Row[];
};

const empty: Cfg = {
  enabled: true,
  prefix: "EA",
  webhook: "",
  lastNo: 0,
  lastError: "",
  provider: "local",
  clientId: "",
  hasSecret: false,
  companyId: "",
  companyName: "",
  connected: false,
  vatRate: 20,
  vatInclusive: true,
  formalize: true,
  redirectUri: "",
  recent: [],
};

const ERR: Record<string, string> = {
  api: "Client ID ve Secret gerekli",
  https: "Yönlendirme adresi HTTPS olmalı",
  bağla: "Paraşüt hesabını bağla",
  oauth: "Oturum düştü, yeniden bağla",
  state: "OAuth doğrulanamadı, tekrar dene",
  sure: "Bağlantı süresi doldu",
  firma: "Paraşüt firması bulunamadı",
};

const ST: Record<string, string> = {
  sent: "Gönderildi",
  draft: "Paraşüt taslak",
  pending: "E-belge bekleniyor",
  local: "Yerel belge",
  error: "Hata",
  "webhook-error": "Webhook hata",
};

export default function Einvoice() {
  const [params] = useSearchParams();
  const [cfg, setCfg] = useState<Cfg>(empty);
  const [secret, setSecret] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  function apply(d: Cfg) {
    setCfg({ ...empty, ...d, recent: d.recent || [] });
  }

  function load() {
    fetch("/api/einvoice", { credentials: "include" })
      .then((r) => r.json())
      .then(apply)
      .catch(() => {});
  }

  useEffect(load, []);

  useEffect(() => {
    const p = params.get("parasut");
    if (p === "ok") setMsg("Paraşüt bağlandı");
    if (p === "err") setMsg(ERR[params.get("hata") || ""] || "Paraşüt bağlanamadı");
  }, [params]);

  async function save() {
    setBusy("save");
    setMsg("");
    const r = await fetch("/api/einvoice", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...cfg, clientSecret: secret }),
    });
    setBusy("");
    if (!r.ok) {
      setMsg("Kaydedilemedi");
      return;
    }
    setSecret("");
    setMsg("Kaydedildi");
    load();
  }

  async function connect() {
    setBusy("connect");
    setMsg("");
    if (secret || cfg.clientId) {
      const put = await fetch("/api/einvoice", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...cfg, provider: "parasut", enabled: true, clientSecret: secret }),
      });
      if (!put.ok) {
        setBusy("");
        setMsg("Kaydedilemedi");
        return;
      }
    }
    const r = await fetch("/api/einvoice/parasut/start", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    if (!r.ok) {
      setMsg(ERR[d.error] || "Paraşüt açılamadı");
      load();
      return;
    }
    window.location.href = d.url;
  }

  async function ping() {
    setBusy("test");
    setMsg("");
    const r = await fetch("/api/einvoice/parasut/test", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy("");
    if (!r.ok) {
      setMsg(ERR[d.error] || d.error || "Bağlantı yok");
      load();
      return;
    }
    setMsg(d.companyName ? `Bağlı: ${d.companyName}` : "Bağlantı tamam");
    load();
  }

  async function drop() {
    setBusy("drop");
    await fetch("/api/einvoice/parasut/disconnect", { method: "POST", credentials: "include" });
    setBusy("");
    setMsg("Paraşüt bağlantısı kesildi");
    load();
  }

  function pick(provider: Cfg["provider"]) {
    setCfg({ ...cfg, provider, enabled: true });
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>E-fatura</h1>
          <p className="ps-sub">Paraşüt hesabını bağla. Siparişi tek tıkla faturaya çevirip Paraşüt’e gönder.</p>
        </div>
        <button
          type="button"
          className={"ps-switch" + (cfg.enabled ? " is-on" : "")}
          aria-label="E-fatura"
          onClick={() => setCfg({ ...cfg, enabled: !cfg.enabled })}
        />
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
      {cfg.lastError && <p className="ps-sub is-warn" style={{ marginBottom: 12 }}>{cfg.lastError}</p>}

      <div className="ps-pay-grid" style={{ marginBottom: 16 }}>
        <div className={"ps-addr-card" + (cfg.provider === "parasut" ? " is-live" : " is-off")} style={{ margin: 0 }}>
          <div className="ps-coup-top" style={{ marginBottom: 8 }}>
            <span className="ps-coup-ico" aria-hidden><Landmark size={16} /></span>
            <strong>Paraşüt</strong>
            <button type="button" className={"ps-switch" + (cfg.provider === "parasut" ? " is-on" : "")} aria-label="Paraşüt" onClick={() => pick(cfg.provider === "parasut" ? "local" : "parasut")} />
          </div>
          <span className={cfg.connected && cfg.provider === "parasut" ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-off"}>
            {cfg.connected ? cfg.companyName || "Bağlı" : "Aktivasyon yok"}
          </span>
          <p className="ps-sub" style={{ marginTop: 8 }}>Sipariş satış faturasına döner, e-arşiv / e-fatura Paraşüt üzerinden GİB’e gider.</p>
        </div>
        <div className={"ps-addr-card" + (cfg.provider === "webhook" ? " is-live" : " is-off")} style={{ margin: 0 }}>
          <div className="ps-coup-top" style={{ marginBottom: 8 }}>
            <span className="ps-coup-ico" aria-hidden><Webhook size={16} /></span>
            <strong>Webhook</strong>
            <button type="button" className={"ps-switch" + (cfg.provider === "webhook" ? " is-on" : "")} aria-label="Webhook" onClick={() => pick(cfg.provider === "webhook" ? "local" : "webhook")} />
          </div>
          <span className={cfg.provider === "webhook" && cfg.webhook ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-off"}>Logo / İyzico / diğer</span>
          <p className="ps-sub" style={{ marginTop: 8 }}>Kendi entegratörüne JSON gider. Paraşüt yoksa bu yolu kullan.</p>
        </div>
        <div className={"ps-addr-card" + (cfg.provider === "local" ? " is-live" : " is-off")} style={{ margin: 0 }}>
          <div className="ps-coup-top" style={{ marginBottom: 8 }}>
            <span className="ps-coup-ico" aria-hidden><FileText size={16} /></span>
            <strong>Yerel belge</strong>
            <button type="button" className={"ps-switch" + (cfg.provider === "local" ? " is-on" : "")} aria-label="Yerel" onClick={() => pick("local")} />
          </div>
          <span className="ps-pill ps-pill-off">GİB’e gitmez</span>
          <p className="ps-sub" style={{ marginTop: 8 }}>Yazdırılabilir HTML. Entegrasyon yoksa yedek çıktı.</p>
        </div>
      </div>

      {cfg.provider === "parasut" && (
        <article className="ps-card" style={{ marginBottom: 16 }}>
          <h2>Paraşüt aktivasyonu</h2>
          <p className="ps-sub">Paraşüt Geliştirici Portalı’nda API istemcisi aç. Yönlendirme adresini aynen kaydet, sonra bağla.</p>
          <label className="ps-lab">Yönlendirme adresi (Redirect URI)</label>
          <input className="ps-input" readOnly value={cfg.redirectUri} onFocus={(e) => e.target.select()} />
          <label className="ps-lab">Client ID</label>
          <input className="ps-input" value={cfg.clientId} onChange={(e) => setCfg({ ...cfg, clientId: e.target.value })} autoComplete="off" />
          <label className="ps-lab">Client Secret</label>
          <input
            className="ps-input"
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder={cfg.hasSecret ? "kayıtlı, değiştirmek için yaz" : "secret"}
            autoComplete="new-password"
          />
          <label className="ps-lab">Firma no (opsiyonel)</label>
          <input className="ps-input" value={cfg.companyId} onChange={(e) => setCfg({ ...cfg, companyId: e.target.value.replace(/\D/g, "") })} placeholder="Boşsa bağlarken seçilir" />
          {cfg.connected && (
            <p className="ps-sub" style={{ marginTop: 10 }}>
              Bağlı firma: <b>{cfg.companyName || cfg.companyId}</b>
            </p>
          )}
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={!!busy} onClick={connect}>
              <Link2 size={15} /> {cfg.connected ? "Yeniden bağla" : "Paraşüt hesabını bağla"}
            </button>
            {cfg.connected && (
              <>
                <button type="button" className="ps-btn" disabled={!!busy} onClick={ping}>Dene</button>
                <button type="button" className="ps-btn" disabled={!!busy} onClick={drop}><Unplug size={15} /> Kes</button>
              </>
            )}
          </div>
        </article>
      )}

      {cfg.provider === "webhook" && (
        <article className="ps-card" style={{ marginBottom: 16 }}>
          <h2>Entegratör webhook</h2>
          <label className="ps-lab">URL</label>
          <input className="ps-input" value={cfg.webhook} onChange={(e) => setCfg({ ...cfg, webhook: e.target.value })} placeholder="https://…" />
          <p className="ps-sub">Sipariş JSON olarak POST edilir. Logo, İyzico e-fatura veya özel köprü için.</p>
        </article>
      )}

      <article className="ps-card" style={{ marginBottom: 16 }}>
        <h2>Fatura ayarları</h2>
        <label className="ps-lab">Belge öneki</label>
        <input className="ps-input" value={cfg.prefix} onChange={(e) => setCfg({ ...cfg, prefix: e.target.value.toUpperCase() })} />
        <label className="ps-lab">KDV %</label>
        <input className="ps-input" value={String(cfg.vatRate)} onChange={(e) => setCfg({ ...cfg, vatRate: Number(e.target.value.replace(",", ".")) || 0 })} />
        <label className="ps-check" style={{ marginTop: 12 }}>
          <input type="checkbox" checked={cfg.vatInclusive} onChange={(e) => setCfg({ ...cfg, vatInclusive: e.target.checked })} />
          Fiyatlar KDV dahil
        </label>
        <label className="ps-check">
          <input type="checkbox" checked={cfg.formalize} onChange={(e) => setCfg({ ...cfg, formalize: e.target.checked })} />
          Paraşüt’te e-arşiv / e-fatura olarak resmileştir
        </label>
        {cfg.lastNo > 0 && <p className="ps-sub">Son yerel sıra: {cfg.lastNo}</p>}
        <div className="ps-head-actions" style={{ marginTop: 14 }}>
          <button type="button" className="ps-btn ps-btn-dark" disabled={!!busy} onClick={save}>Kaydet</button>
        </div>
        <p className="ps-sub" style={{ marginTop: 16 }}>
          Satıcı unvanı <Link to="/ps-admin/ayarlar/sistem">Sistem ayarları</Link> fatura bloğundan gelir. Belge sipariş detayından kesilir.
        </p>
      </article>

      <article className="ps-card">
        <h2>Son faturalar</h2>
        {!cfg.recent.length && <p className="ps-empty">Henüz siparişten fatura yok</p>}
        {!!cfg.recent.length && (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Sipariş</th>
                  <th>Müşteri</th>
                  <th>Belge</th>
                  <th>Durum</th>
                  <th>Tutar</th>
                  <th>Tarih</th>
                </tr>
              </thead>
              <tbody>
                {cfg.recent.map((r) => (
                  <tr key={r.id}>
                    <td className="ps-mono"><Link to={`/ps-admin/siparisler/${r.id}#fatura`}>#{r.id}</Link></td>
                    <td>{r.customer || "—"}</td>
                    <td>
                      {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.no || "aç"}</a> : r.no || "—"}
                      {r.eDoc ? <div className="ps-sub">{r.eDoc === "einvoice" ? "e-Fatura" : "e-Arşiv"}</div> : null}
                    </td>
                    <td><span className={r.status === "sent" ? "ps-pill ps-pill-ok" : r.status === "error" ? "ps-pill ps-pill-off" : "ps-pill ps-pill-wait"}>{ST[r.status] || r.status || "—"}</span></td>
                    <td>{tl(r.total)}</td>
                    <td className="ps-mute">{day(r.at)}</td>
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
