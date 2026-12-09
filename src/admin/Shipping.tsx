import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { num, tl, when } from "./format";

type Carrier = {
  id: string;
  name: string;
  enabled: boolean;
  mode: "test" | "live";
  customerId: string;
  apiKey: string;
  apiSecret: string;
  trackUrl: string;
  prefix: string;
  ready?: boolean;
};
type Rates = { freeEnabled?: boolean; freeOver: number; defaultFee: number; perDesi: number; minDesi: number; defaultDesi: number; defaultKg: number };
type Zone = { id: string; name: string; cities: string; extra: number; days: string; active: boolean };
type Pack = { slug: string; name: string; sku: string; image: string; desi: number; weightKg: number };
type Ship = {
  id: string;
  at: string;
  orderId: string;
  carrier: string;
  company: string;
  tracking: string;
  status: string;
  fee: number;
  desi: number;
  weight: number;
  trackUrl: string;
  zone: string;
  note: string;
};
type Report = {
  totals: { shipments: number; open: number; labeled: number; delivered: number; inTransit: number; packing: number; shipping: number };
  byStatus: Record<string, number>;
  byCarrier: { id: string; count: number }[];
};
type Tab = "carriers" | "rates" | "desi" | "labels" | "track" | "zones" | "status";

const TABS: { id: Tab; label: string }[] = [
  { id: "carriers", label: "Firmalar" },
  { id: "rates", label: "Ücretler" },
  { id: "desi", label: "Desi / ağırlık" },
  { id: "labels", label: "Etiketler" },
  { id: "track", label: "Takip" },
  { id: "zones", label: "Bölgeler" },
  { id: "status", label: "Durumlar" },
];
const IDS = ["yurtici", "aras", "mng", "surat", "ptt", "hepsijet"] as const;
const ST_L: Record<string, { label: string; cls: string }> = {
  ready: { label: "Hazır", cls: "ps-pill ps-pill-wait" },
  labeled: { label: "Etiketli", cls: "ps-pill ps-pill-prog" },
  shipped: { label: "Verildi", cls: "ps-pill ps-pill-prog" },
  in_transit: { label: "Yolda", cls: "ps-pill ps-pill-prog" },
  delivered: { label: "Teslim", cls: "ps-pill ps-pill-ok" },
  returned: { label: "İade kargo", cls: "ps-pill ps-pill-wait" },
  error: { label: "Hata", cls: "ps-pill ps-pill-off" },
};
const ERR: Record<string, string> = {
  carrier: "Firma kapalı veya yok",
  key: "API anahtarı eksik",
  order: "Sipariş yok",
  tracking: "Takip no gerekli",
  missing: "Kayıt yok",
  status: "Durum geçersiz",
};

const emptyCarriers = (): Record<string, Carrier> =>
  Object.fromEntries(
    IDS.map((id) => [id, { id, name: id, enabled: true, mode: "test", customerId: "", apiKey: "", apiSecret: "", trackUrl: "", prefix: "" }]),
  );

export default function Shipping() {
  const [tab, setTab] = useState<Tab>("carriers");
  const [carriers, setCarriers] = useState<Record<string, Carrier>>(emptyCarriers());
  const [rates, setRates] = useState<Rates>({ freeEnabled: true, freeOver: 499, defaultFee: 49, perDesi: 8, minDesi: 1, defaultDesi: 1, defaultKg: 0.25 });
  const [zones, setZones] = useState<Zone[]>([]);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [ships, setShips] = useState<Ship[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState<{ id: string; tracking: string } | null>(null);

  function apply(d: { carriers?: Record<string, Carrier>; rates?: Rates; zones?: Zone[]; packs?: Pack[]; shipments?: Ship[]; report?: Report }) {
    if (d.carriers) setCarriers({ ...emptyCarriers(), ...d.carriers });
    if (d.rates) setRates(d.rates);
    if (d.zones) setZones(d.zones);
    if (d.packs) setPacks(d.packs);
    if (d.shipments) setShips(d.shipments);
    if (d.report) setReport(d.report);
  }

  function load() {
    fetch("/api/shipping", { credentials: "include" })
      .then((r) => r.json())
      .then(apply)
      .catch(() => {});
  }

  useEffect(load, []);

  async function post(url: string, method: string, body?: unknown) {
    setBusy(true);
    setMsg("");
    const r = await fetch(url, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || "İşlem başarısız");
      return null;
    }
    if (d.carriers || d.shipments) apply(d);
    else if (d.shipment) load();
    else load();
    return d;
  }

  const t = report?.totals || { shipments: 0, open: 0, labeled: 0, delivered: 0, inTransit: 0, packing: 0, shipping: 0 };

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return ships.filter((x) => {
      if (tab === "labels" && !["ready", "labeled"].includes(x.status) && x.tracking) {
        /* show all with tracking too on labels */
      }
      if (tab === "track" && !x.tracking && x.status === "ready") return true;
      if (!s) return true;
      return x.orderId.includes(s) || (x.tracking || "").toLowerCase().includes(s) || (x.company || "").toLocaleLowerCase("tr").includes(s);
    });
  }, [ships, tab, q]);

  function printLabel(id: string) {
    window.open(`/api/shipping/label/${encodeURIComponent(id)}`, "_blank", "noopener,width=480,height=640");
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Kargo</h1>
          <p className="ps-sub">Yurtiçi, Aras, MNG, Sürat, PTT ve HepsiJet. Etiket yerelde basılır; canlı API anahtarı girilince bağlanır.</p>
        </div>
      </div>

      <div className="ps-kpis cols-6">
        <div className="ps-kpi"><div className="ps-k">Gönderi</div><div className="ps-kpi-v">{num(t.shipments)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Açık</div><div className="ps-kpi-v">{num(t.open)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Etiketli</div><div className="ps-kpi-v">{num(t.labeled)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Yolda</div><div className="ps-kpi-v">{num(t.inTransit)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Teslim</div><div className="ps-kpi-v">{num(t.delivered)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Kargoya hazır</div><div className="ps-kpi-v">{num(t.packing)}</div></div>
      </div>

      <div className="ps-tabs">
        {TABS.map((x) => (
          <button key={x.id} type="button" className={"ps-tab" + (tab === x.id ? " is-on" : "")} onClick={() => { setTab(x.id); setMsg(""); }}>
            {x.label}
          </button>
        ))}
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "carriers" && (
        <>
          <div className="ps-coup-grid">
            {IDS.map((id) => {
              const p = carriers[id];
              return (
                <article key={id} className="ps-card">
                  <div className="ps-coup-top">
                    <strong>{p.name}</strong>
                    <button type="button" className={"ps-switch" + (p.enabled ? " is-on" : "")} onClick={() => setCarriers({ ...carriers, [id]: { ...p, enabled: !p.enabled } })} />
                  </div>
                  <p className="ps-sub">{p.ready ? "Anahtar kayıtlı" : "Anahtar yok"} · {p.mode === "live" ? "Canlı" : "Test"}</p>
                  <label className="ps-lab">Mod</label>
                  <select className="ps-select" value={p.mode} onChange={(e) => setCarriers({ ...carriers, [id]: { ...p, mode: e.target.value as "test" | "live" } })}>
                    <option value="test">Test</option>
                    <option value="live">Canlı</option>
                  </select>
                  <label className="ps-lab">Müşteri no</label>
                  <input className="ps-input" value={p.customerId} onChange={(e) => setCarriers({ ...carriers, [id]: { ...p, customerId: e.target.value } })} />
                  <label className="ps-lab">API Key</label>
                  <input className="ps-input" type="password" value={p.apiKey} onChange={(e) => setCarriers({ ...carriers, [id]: { ...p, apiKey: e.target.value } })} autoComplete="new-password" />
                  <label className="ps-lab">API Secret</label>
                  <input className="ps-input" type="password" value={p.apiSecret} onChange={(e) => setCarriers({ ...carriers, [id]: { ...p, apiSecret: e.target.value } })} autoComplete="new-password" />
                  <label className="ps-lab">Takip URL</label>
                  <input className="ps-input" value={p.trackUrl} onChange={(e) => setCarriers({ ...carriers, [id]: { ...p, trackUrl: e.target.value } })} />
                  <div className="ps-head-actions" style={{ marginTop: 14 }}>
                    <button type="button" className="ps-btn" disabled={busy} onClick={async () => {
                      const d = await post("/api/shipping/test", "POST", { carrier: id });
                      if (d?.ok) setMsg(`${p.name}: anahtarlar uygun`);
                    }}>Dene</button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={async () => {
              const d = await post("/api/shipping/carriers", "PUT", { carriers });
              if (d) setMsg("Firmalar kaydedildi");
            }}>Firmaları kaydet</button>
          </div>
        </>
      )}

      {tab === "rates" && (
        <article className="ps-card">
          <h2>Kargo ücreti</h2>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Sabit ücret (₺)</label>
              <input className="ps-input" type="number" value={rates.defaultFee} onChange={(e) => setRates({ ...rates, defaultFee: Number(e.target.value) })} />
              <p className="ps-sub">Her siparişte alınan kargo. Ücretsiz kargo açıksa eşik üstünde 0 ₺ olur.</p>
              <div className="ps-coup-top" style={{ marginTop: 16 }}>
                <strong>Ücretsiz kargo</strong>
                <button
                  type="button"
                  className={"ps-switch" + (rates.freeEnabled !== false ? " is-on" : "")}
                  aria-pressed={rates.freeEnabled !== false}
                  onClick={() => setRates({ ...rates, freeEnabled: rates.freeEnabled === false })}
                />
              </div>
              {rates.freeEnabled !== false ? (
                <>
                  <label className="ps-lab">Eşik (₺)</label>
                  <input className="ps-input" type="number" value={rates.freeOver} onChange={(e) => setRates({ ...rates, freeOver: Number(e.target.value) })} />
                  <p className="ps-sub">Sepet bu tutara ulaşınca kargo ücretsiz.</p>
                </>
              ) : (
                <p className="ps-sub">Kapalı — sepet tutarı ne olursa olsun sabit ücret alınır.</p>
              )}
            </div>
            <div>
              <label className="ps-lab">Desi başı ek (₺)</label>
              <input className="ps-input" type="number" value={rates.perDesi} onChange={(e) => setRates({ ...rates, perDesi: Number(e.target.value) })} />
              <label className="ps-lab">Asgari desi</label>
              <input className="ps-input" type="number" step="0.1" value={rates.minDesi} onChange={(e) => setRates({ ...rates, minDesi: Number(e.target.value) })} />
              <label className="ps-lab">Varsayılan desi / ürün</label>
              <input className="ps-input" type="number" step="0.1" value={rates.defaultDesi} onChange={(e) => setRates({ ...rates, defaultDesi: Number(e.target.value) })} />
              <label className="ps-lab">Varsayılan kg / ürün</label>
              <input className="ps-input" type="number" step="0.01" value={rates.defaultKg} onChange={(e) => setRates({ ...rates, defaultKg: Number(e.target.value) })} />
            </div>
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={async () => {
              const d = await post("/api/shipping/rates", "PUT", { rates });
              if (d) setMsg("Ücretler kaydedildi");
            }}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "desi" && (
        <article className="ps-card">
          <h2>Ürün desi ve ağırlık</h2>
          <p className="ps-sub">Desi = (en × boy × yükseklik) / 3000. Boş bırakılanlar varsayılan değeri kullanır.</p>
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead><tr><th>Ürün</th><th>Desi</th><th>Kg</th></tr></thead>
              <tbody>
                {packs.map((p, i) => (
                  <tr key={p.slug}>
                    <td>
                      <div className="ps-prod">
                        {p.image ? <img src={p.image} alt="" /> : <span className="ps-thumb-empty" />}
                        <span>{p.name}<em className="ps-sub">{p.sku || p.slug}</em></span>
                      </div>
                    </td>
                    <td>
                      <input className="ps-input" type="number" step="0.1" value={p.desi} onChange={(e) => {
                        const next = [...packs];
                        next[i] = { ...p, desi: Number(e.target.value) };
                        setPacks(next);
                      }} />
                    </td>
                    <td>
                      <input className="ps-input" type="number" step="0.01" value={p.weightKg} onChange={(e) => {
                        const next = [...packs];
                        next[i] = { ...p, weightKg: Number(e.target.value) };
                        setPacks(next);
                      }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={async () => {
              const d = await post("/api/shipping/packs", "PUT", { packs });
              if (d) setMsg("Desi kaydedildi");
            }}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "zones" && (
        <>
          {zones.map((z, i) => (
            <article key={z.id} className="ps-card" style={{ marginBottom: 12 }}>
              <div className="ps-coup-top">
                <strong>{z.name}</strong>
                <button type="button" className={"ps-switch" + (z.active ? " is-on" : "")} onClick={() => {
                  const next = [...zones];
                  next[i] = { ...z, active: !z.active };
                  setZones(next);
                }} />
              </div>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Ad</label>
                  <input className="ps-input" value={z.name} onChange={(e) => {
                    const next = [...zones];
                    next[i] = { ...z, name: e.target.value };
                    setZones(next);
                  }} />
                  <label className="ps-lab">Ek ücret (₺)</label>
                  <input className="ps-input" type="number" value={z.extra} onChange={(e) => {
                    const next = [...zones];
                    next[i] = { ...z, extra: Number(e.target.value) };
                    setZones(next);
                  }} />
                </div>
                <div>
                  <label className="ps-lab">Süre</label>
                  <input className="ps-input" value={z.days} onChange={(e) => {
                    const next = [...zones];
                    next[i] = { ...z, days: e.target.value };
                    setZones(next);
                  }} />
                  <label className="ps-lab">İller</label>
                  <input className="ps-input" value={z.cities} onChange={(e) => {
                    const next = [...zones];
                    next[i] = { ...z, cities: e.target.value };
                    setZones(next);
                  }} />
                </div>
              </div>
            </article>
          ))}
          <div className="ps-head-actions">
            <button type="button" className="ps-btn" onClick={() => setZones([...zones, { id: `z-${Date.now().toString(36)}`, name: "Yeni bölge", cities: "", extra: 0, days: "2–4 iş günü", active: true }])}>Bölge ekle</button>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={async () => {
              const d = await post("/api/shipping/zones", "PUT", { zones });
              if (d) setMsg("Bölgeler kaydedildi");
            }}>Kaydet</button>
          </div>
        </>
      )}

      {(tab === "labels" || tab === "track" || tab === "status") && (
        <>
          <div className="ps-toolbar" style={{ marginBottom: 12 }}>
            <label className="ps-search">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sipariş veya takip no…" />
            </label>
          </div>
          {track && (
            <article className="ps-card" style={{ marginBottom: 16 }}>
              <h2>Takip no</h2>
              <input className="ps-input" value={track.tracking} onChange={(e) => setTrack({ ...track, tracking: e.target.value })} placeholder="Takip numarası" />
              <div className="ps-head-actions" style={{ marginTop: 12 }}>
                <button type="button" className="ps-btn" onClick={() => setTrack(null)}>Vazgeç</button>
                <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={async () => {
                  const d = await post("/api/shipping/track", "POST", track);
                  if (d) { setTrack(null); setMsg("Takip no kaydedildi"); }
                }}>Kaydet</button>
              </div>
            </article>
          )}
          <article className="ps-card">
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Sipariş</th>
                    <th>Firma</th>
                    <th>Takip</th>
                    <th>Desi</th>
                    <th>Ücret</th>
                    <th>Durum</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((x) => {
                    const st = ST_L[x.status] || ST_L.ready;
                    return (
                      <tr key={x.id}>
                        <td>{when(x.at)}</td>
                        <td><Link to={`/ps-admin/siparisler/${x.orderId}`}>#{x.orderId}</Link></td>
                        <td>{x.company}</td>
                        <td>
                          {x.trackUrl && x.tracking ? (
                            <a href={x.trackUrl} target="_blank" rel="noreferrer">{x.tracking}</a>
                          ) : (x.tracking || "—")}
                        </td>
                        <td>{x.desi || "—"}</td>
                        <td>{x.fee ? tl(x.fee) : "—"}</td>
                        <td><span className={st.cls}>{st.label}</span></td>
                        <td>
                          <div className="ps-row-act">
                            {tab === "labels" && (
                              <>
                                {!x.tracking && (
                                  <button type="button" className="ps-btn" disabled={busy} onClick={() => post("/api/shipping/label", "POST", { orderId: x.orderId, carrier: x.carrier })}>
                                    Etiket
                                  </button>
                                )}
                                {x.tracking && (
                                  <button type="button" className="ps-btn" onClick={() => printLabel(x.id)}>Yazdır</button>
                                )}
                              </>
                            )}
                            {(tab === "track" || tab === "labels") && (
                              <button type="button" className="ps-btn" onClick={() => setTrack({ id: x.id, tracking: x.tracking || "" })}>Takip no</button>
                            )}
                            {tab === "status" && (
                              <select
                                className="ps-select"
                                value={x.status}
                                disabled={busy}
                                onChange={(e) => post("/api/shipping/status", "POST", { id: x.id, status: e.target.value })}
                              >
                                {Object.entries(ST_L).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                              </select>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!filtered.length && <p className="ps-empty">Kayıt yok</p>}
            </div>
          </article>
        </>
      )}
    </div>
  );
}
