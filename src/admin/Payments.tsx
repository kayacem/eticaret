import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { num, tl, when } from "./format";
import { pingSetup } from "./setup";

type Provider = {
  id: string;
  enabled: boolean;
  mode: "test" | "live";
  feePct: number;
  feeFixed: number;
  ready?: boolean;
  apiKey?: string;
  secretKey?: string;
  merchantId?: string;
  merchantKey?: string;
  merchantSalt?: string;
  publishableKey?: string;
  webhookSecret?: string;
};

type Methods = {
  card: { enabled: boolean; provider: string; title: string; installment: boolean };
  transfer: {
    enabled: boolean;
    title: string;
    fee: number;
    iban: string;
    accountName: string;
    bank: string;
    instruction: string;
  };
  cod: { enabled: boolean; title: string; fee: number; cash: boolean; cardOnDelivery: boolean; waToken?: string; waPhoneId?: string };
};

type Tx = {
  id: string;
  at: string;
  type: string;
  status: string;
  method: string;
  provider: string;
  orderId: string;
  amount: number;
  fee: number;
  net: number;
  last4: string;
  brand: string;
  providerRef: string;
  error: string;
  note: string;
  by: string;
  customer?: string;
  phone?: string;
  address?: string;
  receipt?: string;
  invoiceType?: string;
  company?: string;
  taxNo?: string;
  taxOffice?: string;
};

type Report = {
  totals: {
    volume: number;
    pending: number;
    failed: number;
    refunded: number;
    refundCount: number;
    commission: number;
    net: number;
    paidCount: number;
    txCount: number;
  };
  byMethod: { id: string; count: number; volume: number; fee: number }[];
  byProvider: { id: string; count: number; volume: number; fee: number }[];
  months: { label: string; volume: number; fee: number; refund: number }[];
};

type Tab = "providers" | "methods" | "card" | "transfer" | "cod" | "failed" | "refunds" | "txs" | "report";

const TABS: { id: Tab; label: string }[] = [
  { id: "methods", label: "Yöntemler" },
  { id: "card", label: "Kredi kartı" },
  { id: "transfer", label: "Havale / EFT" },
  { id: "cod", label: "Kapıda" },
  { id: "failed", label: "Başarısız" },
  { id: "refunds", label: "İadeler" },
  { id: "txs", label: "İşlemler" },
  { id: "report", label: "Raporlar" },
  { id: "providers", label: "Sanal Pos Ayarları" },
];

const METHOD_L: Record<string, string> = {
  card: "Kart",
  transfer: "Havale",
  cod: "Kapıda",
  whatsapp: "WhatsApp",
  other: "Diğer",
};
const PROV_L: Record<string, string> = {
  iyzico: "iyzico",
  paytr: "PayTR",
  stripe: "Stripe",
  manual: "Manuel",
};
const ST_L: Record<string, { label: string; cls: string }> = {
  paid: { label: "Ödendi", cls: "ps-pill ps-pill-ok" },
  pending: { label: "Bekliyor", cls: "ps-pill ps-pill-wait" },
  failed: { label: "Başarısız", cls: "ps-pill ps-pill-off" },
  refunded: { label: "İade", cls: "ps-pill ps-pill-wait" },
};
const ERR: Record<string, string> = {
  provider: "Kart için önce bir sağlayıcı açın",
  key: "API anahtarı eksik",
  format: "Anahtar biçimi hatalı",
  missing: "Kayıt yok",
  paid: "Zaten ödendi",
  unpaid: "Ödenmiş işlem yok",
  amount: "Tutar geçersiz",
  over: "İade tutarı tahsilatı aşıyor",
  card: "Kart bilgisi kabul edilmez",
  one: "En az bir ödeme yöntemi açık kalmalı",
};

const emptyProv = (): Record<string, Provider> => ({
  iyzico: { id: "iyzico", enabled: false, mode: "test", feePct: 2.99, feeFixed: 0, apiKey: "", secretKey: "", merchantId: "" },
  paytr: { id: "paytr", enabled: false, mode: "test", feePct: 2.49, feeFixed: 0, merchantId: "", merchantKey: "", merchantSalt: "" },
  stripe: { id: "stripe", enabled: false, mode: "test", feePct: 2.9, feeFixed: 1.5, publishableKey: "", secretKey: "", webhookSecret: "" },
});

const emptyMethods = (): Methods => ({
  card: { enabled: false, provider: "iyzico", title: "Kredi kartı", installment: false },
  transfer: { enabled: true, title: "Havale / EFT", fee: 0, iban: "", accountName: "", bank: "", instruction: "" },
  cod: { enabled: true, title: "Kapıda ödeme", fee: 0, cash: true, cardOnDelivery: false, waToken: "", waPhoneId: "" },
});

const METHOD_KEYS = ["card", "transfer", "cod"] as const;
type MethodKey = (typeof METHOD_KEYS)[number];

export default function Payments() {
  const [tab, setTab] = useState<Tab>("methods");
  const [providers, setProviders] = useState<Record<string, Provider>>(emptyProv());
  const [methods, setMethods] = useState<Methods>(emptyMethods());
  const [txs, setTxs] = useState<Tx[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [refund, setRefund] = useState<{ orderId: string; amount: number } | null>(null);

  function apply(d: { providers?: Record<string, Provider>; methods?: Methods; txs?: Tx[]; report?: Report }) {
    if (d.providers) setProviders({ ...emptyProv(), ...d.providers });
    if (d.methods) setMethods(d.methods);
    if (d.txs) setTxs(d.txs);
    if (d.report) setReport(d.report);
  }

  function load() {
    fetch("/api/payments", { credentials: "include" })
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
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || d.error || "İşlem başarısız");
      return null;
    }
    if (d.providers || d.txs) apply(d);
    else load();
    pingSetup();
    return d;
  }

  const t = report?.totals || {
    volume: 0, pending: 0, failed: 0, refunded: 0, refundCount: 0, commission: 0, net: 0, paidCount: 0, txCount: 0,
  };

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return txs.filter((x) => {
      if (tab === "card" && x.method !== "card") return false;
      if (tab === "transfer" && x.method !== "transfer") return false;
      if (tab === "cod" && x.method !== "cod") return false;
      if (tab === "failed" && x.status !== "failed" && x.type !== "fail") return false;
      if (tab === "refunds" && x.type !== "refund") return false;
      if (!s) return true;
      return (
        x.orderId.includes(s) ||
        x.id.toLowerCase().includes(s) ||
        (x.providerRef || "").toLowerCase().includes(s) ||
        (x.last4 || "").includes(s) ||
        (x.error || "").toLocaleLowerCase("tr").includes(s) ||
        (x.customer || "").toLocaleLowerCase("tr").includes(s) ||
        (x.phone || "").includes(s) ||
        (x.address || "").toLocaleLowerCase("tr").includes(s)
      );
    });
  }, [txs, tab, q]);

  const listTabs = tab === "card" || tab === "transfer" || tab === "cod" || tab === "failed" || tab === "refunds" || tab === "txs";

  async function saveProviders() {
    const d = await post("/api/payments/providers", "PUT", { providers });
    if (d) setMsg("Sanal pos ayarları kaydedildi");
  }

  async function saveMethods(next = methods, ok = "Yöntemler kaydedildi") {
    const d = await post("/api/payments/methods", "PUT", { methods: next });
    if (d) setMsg(ok);
    else load();
  }

  function siteHint(key: MethodKey) {
    if (key === "card") {
      const p = providers[methods.card.provider];
      if (!methods.card.enabled) return { onSite: false, hint: "Sitede kapalı" };
      if (!p?.enabled) return { onSite: false, hint: "Sağlayıcı kapalı — sitede görünmez" };
      if (!p?.ready) return { onSite: false, hint: "Anahtar eksik — sitede görünmez" };
      return { onSite: true, hint: `${PROV_L[p.id] || p.id} · ${p.mode === "live" ? "Canlı" : "Test"}` };
    }
    if (key === "transfer") {
      if (!methods.transfer.enabled) return { onSite: false, hint: "Sitede kapalı" };
      if (!String(methods.transfer.iban || "").trim()) return { onSite: false, hint: "IBAN yok — sitede görünmez" };
      return { onSite: true, hint: methods.transfer.bank || "Sitede açık" };
    }
    if (!methods.cod.enabled) return { onSite: false, hint: "Sitede kapalı" };
    return { onSite: true, hint: "Sitede açık" };
  }

  async function toggleMethod(key: MethodKey, on: boolean) {
    if (key === "card" && on && !providers[methods.card.provider]?.enabled) {
      setMsg("Kart için önce PayTR / iyzico / Stripe açın");
      setTab("providers");
      return;
    }
    const next = { ...methods, [key]: { ...methods[key], enabled: on } };
    if (!next.card.enabled && !next.transfer.enabled && !next.cod.enabled) {
      setMsg("En az bir ödeme yöntemi açık kalmalı");
      return;
    }
    setMethods(next);
    const title = key === "card" ? "Kredi kartı" : key === "transfer" ? "Havale / EFT" : "Kapıda ödeme";
    await saveMethods(next, on ? `${title} sitede açık` : `${title} sitede kapalı`);
  }

  async function ping(id: string) {
    const d = await post("/api/payments/test", "POST", { provider: id });
    if (d?.ok) setMsg(`${PROV_L[id] || id}: anahtarlar uygun (${d.mode === "live" ? "canlı" : "test"})`);
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Ödemeler</h1>
          <p className="ps-sub">Kart numarası bu panelde saklanmaz. Tahsilat iyzico, PayTR veya Stripe üzerinden yapılır.</p>
        </div>
      </div>

      <article className="ps-card" style={{ marginBottom: 16 }}>
        <h2>Sitede açık ödeme yöntemleri</h2>
        <p className="ps-sub">Sepette görünen seçenekler. Düğme hemen kaydeder.</p>
        <div className="ps-coup-grid" style={{ marginTop: 12 }}>
          {METHOD_KEYS.map((key) => {
            const on = methods[key].enabled;
            const { onSite, hint } = siteHint(key);
            const title = key === "card" ? methods.card.title || "Kredi kartı" : key === "transfer" ? methods.transfer.title || "Havale / EFT" : methods.cod.title || "Kapıda ödeme";
            const more = key === "card" ? "providers" : key;
            return (
              <div key={key} className={"ps-addr-card" + (onSite ? "" : " is-off")} style={{ margin: 0 }}>
                <div className="ps-coup-top" style={{ marginBottom: 8 }}>
                  <strong>{title}</strong>
                  <button
                    type="button"
                    className={"ps-switch" + (on ? " is-on" : "")}
                    disabled={busy}
                    aria-pressed={on}
                    aria-label={`${title} ${on ? "kapat" : "aç"}`}
                    onClick={() => toggleMethod(key, !on)}
                  />
                </div>
                <span className={onSite ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-off"}>{onSite ? "Sitede açık" : "Sitede kapalı"}</span>
                <p className="ps-sub" style={{ marginTop: 8 }}>{hint}</p>
                <button type="button" className="ps-more" style={{ margin: "8px 0 0" }} onClick={() => { setTab(more as Tab); setMsg(""); }}>
                  Ayrıntı
                </button>
              </div>
            );
          })}
        </div>
      </article>

      <div className="ps-kpis cols-6">
        <div className="ps-kpi">
          <div className="ps-k">Tahsilat</div>
          <div className="ps-kpi-v">{tl(t.volume)}</div>
          <div className="ps-sub">{num(t.paidCount)} işlem</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Bekleyen</div>
          <div className="ps-kpi-v">{num(t.pending)}</div>
          <div className="ps-sub">onay / havale</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Başarısız</div>
          <div className="ps-kpi-v">{num(t.failed)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">İade</div>
          <div className="ps-kpi-v">{tl(t.refunded)}</div>
          <div className="ps-sub">{num(t.refundCount)} kayıt</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Komisyon</div>
          <div className="ps-kpi-v">{tl(t.commission)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Net</div>
          <div className="ps-kpi-v">{tl(t.net)}</div>
        </div>
      </div>

      <div className="ps-tabs">
        {TABS.map((x) => (
          <button key={x.id} type="button" className={"ps-tab" + (tab === x.id ? " is-on" : "")} onClick={() => { setTab(x.id); setMsg(""); }}>
            {x.label}
          </button>
        ))}
      </div>

      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "providers" && (
        <>
          <p className="ps-sub" style={{ marginBottom: 12 }}>
            Anahtarlar gizli saklanır, listede maskelenir. Kart verisi sağlayıcıda kalır.
          </p>
          <div className="ps-coup-grid">
            {(["iyzico", "paytr", "stripe"] as const).map((id) => {
              const p = providers[id];
              return (
                <article key={id} className="ps-card">
                  <div className="ps-coup-top">
                    <strong>{PROV_L[id]}</strong>
                    <button type="button" className={"ps-switch" + (p.enabled ? " is-on" : "")} onClick={() => setProviders({ ...providers, [id]: { ...p, enabled: !p.enabled } })} />
                  </div>
                  <p className="ps-sub">{p.ready ? "Anahtar kayıtlı" : "Anahtar yok"} · {p.mode === "live" ? "Canlı" : "Test"}</p>
                  <label className="ps-lab">Mod</label>
                  <select className="ps-select" value={p.mode} onChange={(e) => setProviders({ ...providers, [id]: { ...p, mode: e.target.value as "test" | "live" } })}>
                    <option value="test">Test</option>
                    <option value="live">Canlı</option>
                  </select>
                  {id === "iyzico" && (
                    <>
                      <label className="ps-lab">API Key</label>
                      <input className="ps-input" value={p.apiKey || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, apiKey: e.target.value } })} autoComplete="off" />
                      <label className="ps-lab">Secret Key</label>
                      <input className="ps-input" type="password" value={p.secretKey || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, secretKey: e.target.value } })} autoComplete="new-password" />
                      <label className="ps-lab">Merchant ID</label>
                      <input className="ps-input" value={p.merchantId || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, merchantId: e.target.value } })} />
                    </>
                  )}
                  {id === "paytr" && (
                    <>
                      <label className="ps-lab">Mağaza No (merchant_id)</label>
                      <input className="ps-input" value={p.merchantId || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, merchantId: e.target.value } })} autoComplete="off" />
                      <label className="ps-lab">Mağaza Parola (merchant_key)</label>
                      <input className="ps-input" type="password" value={p.merchantKey || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, merchantKey: e.target.value } })} autoComplete="new-password" />
                      <label className="ps-lab">Mağaza Gizli Anahtar (merchant_salt)</label>
                      <input className="ps-input" type="password" value={p.merchantSalt || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, merchantSalt: e.target.value } })} autoComplete="new-password" />
                    </>
                  )}
                  {id === "stripe" && (
                    <>
                      <label className="ps-lab">Publishable key</label>
                      <input className="ps-input" value={p.publishableKey || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, publishableKey: e.target.value } })} autoComplete="off" />
                      <label className="ps-lab">Secret key</label>
                      <input className="ps-input" type="password" value={p.secretKey || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, secretKey: e.target.value } })} autoComplete="new-password" />
                      <label className="ps-lab">Webhook secret</label>
                      <input className="ps-input" type="password" value={p.webhookSecret || ""} onChange={(e) => setProviders({ ...providers, [id]: { ...p, webhookSecret: e.target.value } })} autoComplete="new-password" />
                    </>
                  )}
                  <div className="ps-split" style={{ marginTop: 8 }}>
                    <div>
                      <label className="ps-lab">Komisyon %</label>
                      <input className="ps-input" type="number" step="0.01" value={p.feePct} onChange={(e) => setProviders({ ...providers, [id]: { ...p, feePct: Number(e.target.value) } })} />
                    </div>
                    <div>
                      <label className="ps-lab">Sabit (₺)</label>
                      <input className="ps-input" type="number" step="0.01" value={p.feeFixed} onChange={(e) => setProviders({ ...providers, [id]: { ...p, feeFixed: Number(e.target.value) } })} />
                    </div>
                  </div>
                  <div className="ps-head-actions" style={{ marginTop: 14 }}>
                    <button type="button" className="ps-btn" disabled={busy} onClick={() => ping(id)}>Dene</button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveProviders}>
              {busy ? "Kaydediliyor…" : "Sanal pos ayarlarını kaydet"}
            </button>
          </div>
        </>
      )}

      {tab === "methods" && (
        <article className="ps-card">
          <h2>Yöntem ayrıntısı</h2>
          <p className="ps-sub">Aç/kapa üstteki düğmelerde. Burada sağlayıcı, taksit ve ücret.</p>
          <div className="ps-split" style={{ marginTop: 8 }}>
            <div>
              <label className="ps-lab">Kart sağlayıcı</label>
              <select className="ps-select" value={methods.card.provider} onChange={(e) => setMethods({ ...methods, card: { ...methods.card, provider: e.target.value } })}>
                <option value="iyzico">iyzico</option>
                <option value="paytr">PayTR</option>
                <option value="stripe">Stripe</option>
              </select>
              <label className="ps-check" style={{ marginTop: 12 }}>
                <input type="checkbox" checked={methods.card.installment} onChange={(e) => setMethods({ ...methods, card: { ...methods.card, installment: e.target.checked } })} />
                Taksit (sağlayıcı destekliyorsa)
              </label>
            </div>
            <div>
              <label className="ps-lab">Havale ücreti (₺)</label>
              <input className="ps-input" type="number" value={methods.transfer.fee} onChange={(e) => setMethods({ ...methods, transfer: { ...methods.transfer, fee: Number(e.target.value) } })} />
              <label className="ps-lab">Kapıda ücret (₺)</label>
              <input className="ps-input" type="number" value={methods.cod.fee} onChange={(e) => setMethods({ ...methods, cod: { ...methods.cod, fee: Number(e.target.value) } })} />
            </div>
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => saveMethods()}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "transfer" && (
        <article className="ps-card" style={{ marginBottom: 16 }}>
          <h2>Havale hesabı</h2>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Banka</label>
              <input className="ps-input" value={methods.transfer.bank} onChange={(e) => setMethods({ ...methods, transfer: { ...methods.transfer, bank: e.target.value } })} />
              <label className="ps-lab">Hesap adı</label>
              <input className="ps-input" value={methods.transfer.accountName} onChange={(e) => setMethods({ ...methods, transfer: { ...methods.transfer, accountName: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">IBAN</label>
              <input className="ps-input" value={methods.transfer.iban} onChange={(e) => setMethods({ ...methods, transfer: { ...methods.transfer, iban: e.target.value } })} />
              <label className="ps-lab">Açıklama</label>
              <input className="ps-input" value={methods.transfer.instruction} onChange={(e) => setMethods({ ...methods, transfer: { ...methods.transfer, instruction: e.target.value } })} />
            </div>
          </div>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => saveMethods()}>Kaydet</button>
          </div>
        </article>
      )}

      {tab === "cod" && (
        <article className="ps-card" style={{ marginBottom: 16 }}>
          <h2>Kapıda ödeme</h2>
          <label className="ps-check">
            <input type="checkbox" checked={methods.cod.cash} onChange={(e) => setMethods({ ...methods, cod: { ...methods.cod, cash: e.target.checked } })} />
            Nakit
          </label>
          <label className="ps-check">
            <input type="checkbox" checked={methods.cod.cardOnDelivery} onChange={(e) => setMethods({ ...methods, cod: { ...methods.cod, cardOnDelivery: e.target.checked } })} />
            Kapıda kart (POS)
          </label>
          <p className="ps-sub">Teslimatta alınan tutar siparişten “Ödendi” veya aşağıdaki onay ile işlenir. Kart datası yazılmaz.</p>
          <label className="ps-lab" style={{ marginTop: 14 }}>WhatsApp Phone number ID</label>
          <input className="ps-input" value={methods.cod.waPhoneId || ""} onChange={(e) => setMethods({ ...methods, cod: { ...methods.cod, waPhoneId: e.target.value } })} placeholder="123456789012345" autoComplete="off" />
          <label className="ps-lab">WhatsApp Access Token</label>
          <input className="ps-input" type="password" value={methods.cod.waToken || ""} onChange={(e) => setMethods({ ...methods, cod: { ...methods.cod, waToken: e.target.value } })} placeholder="Meta Cloud API token" autoComplete="new-password" />
          <p className="ps-sub">Kapıda ödemede 6 haneli onay kodu WhatsApp Cloud API ile gider. Token yoksa bildirimlerdeki SMS kullanılır.</p>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => saveMethods()}>Kaydet</button>
          </div>
        </article>
      )}

      {listTabs && (
        <>
          <div className="ps-toolbar" style={{ marginBottom: 12 }}>
            <label className="ps-search">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sipariş, müşteri, telefon…" />
            </label>
          </div>
          {refund && (
            <article className="ps-card" style={{ marginBottom: 16 }}>
              <h2>İade · #{refund.orderId}</h2>
              <p className="ps-sub">Tutar sağlayıcı üzerinden iade edilir; kart numarası istenmez.</p>
              <label className="ps-lab">Tutar (₺)</label>
              <input className="ps-input" type="number" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: Number(e.target.value) })} />
              <div className="ps-head-actions" style={{ marginTop: 14 }}>
                <button type="button" className="ps-btn" onClick={() => setRefund(null)}>Vazgeç</button>
                <button
                  type="button"
                  className="ps-btn ps-btn-dark"
                  disabled={busy}
                  onClick={async () => {
                    const d = await post("/api/payments/refund", "POST", refund);
                    if (d) {
                      setRefund(null);
                      setMsg("İade kaydedildi");
                    }
                  }}
                >
                  İadeyi kaydet
                </button>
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
                    <th>Müşteri</th>
                    <th>Tutar</th>
                    <th>Durum</th>
                    <th>Dekont</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((x) => {
                    const st = ST_L[x.status] || ST_L.pending;
                    const rec = x.receipt || "";
                    const recImg = /\.(png|jpe?g|webp)$/i.test(rec);
                    return (
                      <tr key={x.id}>
                        <td>{when(x.at)}</td>
                        <td>
                          <Link to={`/ps-admin/siparisler/${x.orderId}`}>#{x.orderId}</Link>
                          <div className="ps-sub">{METHOD_L[x.method] || x.method}{x.provider && x.provider !== "manual" ? ` · ${PROV_L[x.provider] || x.provider}` : ""}</div>
                          {x.last4 ? <div className="ps-sub">•••• {x.last4}{x.brand ? ` · ${x.brand}` : ""}</div> : null}
                          {x.error ? <div className="ps-sub is-warn">{x.error}</div> : null}
                        </td>
                        <td>
                          <div>{x.customer || "—"}</div>
                          {x.phone ? <div className="ps-sub">{x.phone}</div> : null}
                          {x.address ? <div className="ps-sub">{x.address}</div> : null}
                          {x.invoiceType === "kurumsal" ? (
                            <div className="ps-sub">
                              Kurumsal{x.company ? ` · ${x.company}` : ""}
                              {x.taxOffice ? ` · ${x.taxOffice}` : ""}
                              {x.taxNo ? ` · VKN ${x.taxNo}` : ""}
                            </div>
                          ) : null}
                        </td>
                        <td>{tl(x.amount)}</td>
                        <td>
                          <span className={st.cls}>{st.label}</span>
                          {x.status === "pending" && x.method === "transfer" ? <div className="ps-sub">Dekontu kontrol et</div> : null}
                        </td>
                        <td>
                          {rec ? (
                            recImg ? (
                              <a href={rec} target="_blank" rel="noreferrer" title="Dekontu aç">
                                <img src={rec} alt="Dekont" className="ps-receipt-thumb" />
                              </a>
                            ) : (
                              <a className="ps-more" href={rec} target="_blank" rel="noreferrer">PDF</a>
                            )
                          ) : (
                            <span className="ps-sub">—</span>
                          )}
                        </td>
                        <td>
                          <div className="ps-row-act">
                            <Link to={`/ps-admin/siparisler/${x.orderId}`} className="ps-btn">Git</Link>
                            {x.status === "pending" && (
                              <button type="button" className="ps-btn" disabled={busy} onClick={() => post("/api/payments/confirm", "POST", { txId: x.id })}>
                                Onayla
                              </button>
                            )}
                            {x.status === "pending" && x.method === "card" && (
                              <button type="button" className="ps-btn" disabled={busy} onClick={() => post("/api/payments/fail", "POST", { txId: x.id, error: "Başarısız ödeme" })}>
                                Başarısız
                              </button>
                            )}
                            {x.status === "paid" && x.type === "charge" && (
                              <button type="button" className="ps-btn" onClick={() => setRefund({ orderId: x.orderId, amount: x.amount })}>
                                İade
                              </button>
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

      {tab === "report" && report && (
        <div className="ps-grid-2">
          <article className="ps-card">
            <h2>Aylık tahsilat</h2>
            <div className="ps-bar-chart" style={{ height: 160 }}>
              {report.months.map((m) => {
                const max = Math.max(...report.months.map((x) => x.volume), 1);
                return (
                  <div key={m.label} className="ps-bar-col">
                    <div className="ps-bar-pair">
                      <div className="ps-bar ps-bar-rev" style={{ height: `${Math.max(8, (m.volume / max) * 100)}%` }} />
                    </div>
                    <span className="ps-sub">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </article>
          <article className="ps-card">
            <h2>Yöntem</h2>
            <table className="ps-table">
              <thead><tr><th>Yöntem</th><th>Adet</th><th>Tutar</th><th>Komisyon</th></tr></thead>
              <tbody>
                {report.byMethod.map((m) => (
                  <tr key={m.id}>
                    <td>{METHOD_L[m.id] || m.id}</td>
                    <td>{num(m.count)}</td>
                    <td>{tl(m.volume)}</td>
                    <td>{tl(m.fee)}</td>
                  </tr>
                ))}
                {!report.byMethod.length && <tr><td colSpan={4} className="ps-empty">Veri yok</td></tr>}
              </tbody>
            </table>
          </article>
          <article className="ps-card">
            <h2>Sağlayıcı komisyonu</h2>
            <table className="ps-table">
              <thead><tr><th>Sağlayıcı</th><th>Adet</th><th>Tutar</th><th>Komisyon</th></tr></thead>
              <tbody>
                {report.byProvider.map((m) => (
                  <tr key={m.id}>
                    <td>{PROV_L[m.id] || m.id}</td>
                    <td>{num(m.count)}</td>
                    <td>{tl(m.volume)}</td>
                    <td>{tl(m.fee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
          <article className="ps-card">
            <h2>Özet</h2>
            <p>Tahsilat <b>{tl(t.volume)}</b></p>
            <p className="ps-sub">Komisyon {tl(t.commission)} · İade {tl(t.refunded)}</p>
            <p style={{ marginTop: 8 }}>Net <b>{tl(t.net)}</b></p>
          </article>
        </div>
      )}
    </div>
  );
}
