import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Download,
  FileSpreadsheet,
  Landmark,
  Package,
  Plus,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { num, STATUS, STATUS_FLOW, tl, when } from "./format";

type Prod = {
  slug: string;
  name: string;
  image: string;
  qty: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  orders: number;
};
type Series = { key: string; label: string; revenue: number; orders: number; net: number };
type Camp = { code: string; title: string; type: string; used: number; sales: number; active: boolean; limit: number };
type PayRow = { id: string; label: string; count: number; volume: number; spark: number[] };
type Cat = { id: string; label: string; amount: number; count: number };
type Flow = { key: string; label: string; in: number; out: number };
type Move = {
  id: string;
  at: string;
  dir: "in" | "out";
  cat: string;
  catLabel: string;
  amount: number;
  method: string;
  note: string;
  ref: string;
  source: string;
};
type OrderRow = {
  id: string;
  at: string;
  name: string;
  phone: string;
  city: string;
  payment: string;
  pay: string;
  status: string;
  paid: boolean;
  total: number;
  items: string;
};
type Rep = {
  from: string;
  to: string;
  grain: "day" | "week" | "month";
  totals: {
    ciro: number;
    net: number;
    orders: number;
    aov: number;
    perOrder: number;
    returns: number;
    cancels: number;
    returnRate: number;
    newCustomers: number;
    returningCustomers: number;
    customers: number;
    volume: number;
    cost: number;
    campaignSales: number;
  };
  delta: { ciro: number; net: number; orders: number; aov: number; returnRate: number };
  series: Series[];
  payments: PayRow[];
  top: Prod[];
  bottom: Prod[];
  products: Prod[];
  campaigns: Camp[];
  acquisition: { new: number; returning: number };
  cash: { in: number; out: number; net: number; inCount: number; outCount: number };
  flow: Flow[];
  gelir: Cat[];
  gider: Cat[];
  pnl: { ciro: number; cost: number; gross: number; refunds: number; commission: number; expenses: number; profit: number };
  moves: Move[];
  orderRows: OrderRow[];
  cities: string[];
  cats: { in: { id: string; label: string }[]; out: { id: string; label: string }[] };
};

const empty: Rep = {
  from: "",
  to: "",
  grain: "day",
  totals: {
    ciro: 0, net: 0, orders: 0, aov: 0, perOrder: 0, returns: 0, cancels: 0,
    returnRate: 0, newCustomers: 0, returningCustomers: 0, customers: 0, volume: 0, cost: 0, campaignSales: 0,
  },
  delta: { ciro: 0, net: 0, orders: 0, aov: 0, returnRate: 0 },
  series: [],
  payments: [],
  top: [],
  bottom: [],
  products: [],
  campaigns: [],
  acquisition: { new: 0, returning: 0 },
  cash: { in: 0, out: 0, net: 0, inCount: 0, outCount: 0 },
  flow: [],
  gelir: [],
  gider: [],
  pnl: { ciro: 0, cost: 0, gross: 0, refunds: 0, commission: 0, expenses: 0, profit: 0 },
  moves: [],
  orderRows: [],
  cities: [],
  cats: { in: [], out: [] },
};

function ymd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function weekStart(d: Date) {
  const x = new Date(d);
  const day = x.getDay();
  x.setDate(x.getDate() + (day === 0 ? -6 : 1 - day));
  x.setHours(0, 0, 0, 0);
  return x;
}

function preset(id: string) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const to = ymd(now);
  if (id === "today") return { from: to, to, grain: "day" as const };
  if (id === "week") {
    return { from: ymd(weekStart(now)), to, grain: "day" as const };
  }
  if (id === "7") {
    const f = new Date(now);
    f.setDate(f.getDate() - 6);
    return { from: ymd(f), to, grain: "day" as const };
  }
  if (id === "month") {
    return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to, grain: "week" as const };
  }
  if (id === "lastmonth") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: ymd(start), to: ymd(end), grain: "week" as const };
  }
  if (id === "year") {
    return { from: ymd(new Date(now.getFullYear(), 0, 1)), to, grain: "month" as const };
  }
  const f = new Date(now);
  f.setDate(f.getDate() - 29);
  return { from: ymd(f), to, grain: "day" as const };
}

export default function Reports() {
  const init = useMemo(() => preset("30"), []);
  const [from, setFrom] = useState(init.from);
  const [to, setTo] = useState(init.to);
  const [grain, setGrain] = useState<"day" | "week" | "month">(init.grain);
  const [pick, setPick] = useState("30");
  const [pay, setPay] = useState("all");
  const [status, setStatus] = useState("all");
  const [city, setCity] = useState("all");
  const [q, setQ] = useState("");
  const [d, setD] = useState<Rep>(empty);
  const [cashDir, setCashDir] = useState<"in" | "out">("out");
  const [cashCat, setCashCat] = useState("diger-gider");
  const [cashAmt, setCashAmt] = useState("");
  const [cashNote, setCashNote] = useState("");
  const [busy, setBusy] = useState(false);

  function qs(f = from, t = to, g = grain, extra: { pay?: string; status?: string; city?: string; q?: string } = {}) {
    return new URLSearchParams({
      from: f,
      to: t,
      grain: g,
      pay: extra.pay ?? pay,
      status: extra.status ?? status,
      city: extra.city ?? city,
      q: extra.q ?? q,
    }).toString();
  }

  function load(f = from, t = to, g = grain, extra: { pay?: string; status?: string; city?: string; q?: string } = {}) {
    fetch(`/api/reports?${qs(f, t, g, extra)}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => x && setD(x))
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const list = cashDir === "in" ? d.cats.in : d.cats.out;
    if (list.length && !list.some((c) => c.id === cashCat)) setCashCat(list[0].id);
  }, [d.cats, cashDir, cashCat]);

  function applyPreset(id: string) {
    const p = preset(id);
    setPick(id);
    setFrom(p.from);
    setTo(p.to);
    setGrain(p.grain);
    load(p.from, p.to, p.grain);
  }

  function apply() {
    setPick("custom");
    load(from, to, grain);
  }

  function exportFile(kind: "csv" | "xls" | "pdf") {
    const a = document.createElement("a");
    a.href = `/api/reports.${kind}?${qs()}`;
    a.download = `rapor-${from}-${to}.${kind === "xls" ? "xls" : kind}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function printReport() {
    window.open(`/api/reports/print?${qs()}`, "_blank", "noopener");
  }

  function changeDir(dir: "in" | "out") {
    setCashDir(dir);
    const list = dir === "in" ? d.cats.in : d.cats.out;
    setCashCat(list[0]?.id || (dir === "in" ? "diger-gelir" : "diger-gider"));
  }

  async function addMove() {
    const amount = Number(String(cashAmt).replace(",", "."));
    if (!amount || amount <= 0) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/reports/cash?${qs()}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dir: cashDir, cat: cashCat, amount, note: cashNote }),
      });
      const x = await r.json();
      if (r.ok) {
        setD(x);
        setCashAmt("");
        setCashNote("");
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeMove(id: string) {
    const r = await fetch(`/api/reports/cash/${encodeURIComponent(id)}?${qs()}`, {
      method: "DELETE",
      credentials: "include",
    });
    const x = await r.json();
    if (r.ok) setD(x);
  }

  const t = d.totals;
  const cash = d.cash || empty.cash;
  const pnl = d.pnl || empty.pnl;
  const catList = cashDir === "in" ? d.cats.in : d.cats.out;
  const gelirMax = Math.max(1, ...d.gelir.map((c) => c.amount));
  const giderMax = Math.max(1, ...d.gider.map((c) => c.amount));

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Raporlar</h1>
          <p className="ps-sub">Nakit akışı, kâr/zarar, sipariş ve ürün detayı — filtrele, Excel ve PDF al</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn" onClick={() => exportFile("csv")}>
            <Download size={15} /> CSV
          </button>
          <button type="button" className="ps-btn ps-btn-dark" onClick={() => exportFile("xls")}>
            <FileSpreadsheet size={15} /> Excel
          </button>
          <button type="button" className="ps-btn" onClick={() => exportFile("pdf")}>
            <Download size={15} /> PDF
          </button>
          <button type="button" className="ps-btn" onClick={printReport}>
            <Printer size={15} /> Yazdır
          </button>
        </div>
      </div>

      <div className="ps-rep-bar">
        <div className="ps-tabs">
          {[
            { id: "today", label: "Bugün" },
            { id: "week", label: "Bu hafta" },
            { id: "7", label: "7 gün" },
            { id: "month", label: "Bu ay" },
            { id: "lastmonth", label: "Geçen ay" },
            { id: "year", label: "Aylık (yıl)" },
          ].map((x) => (
            <button key={x.id} type="button" className={"ps-tab" + (pick === x.id ? " is-on" : "")} onClick={() => applyPreset(x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="ps-rep-dates">
          <input className="ps-input" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPick("custom"); }} />
          <span className="ps-sub">—</span>
          <input className="ps-input" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPick("custom"); }} />
          <div className="ps-tabs" style={{ margin: 0 }}>
            {(["day", "week", "month"] as const).map((g) => (
              <button key={g} type="button" className={"ps-tab" + (grain === g ? " is-on" : "")} onClick={() => { setGrain(g); setPick("custom"); load(from, to, g); }}>
                {g === "day" ? "Günlük" : g === "week" ? "Haftalık" : "Aylık"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ps-toolbar" style={{ marginBottom: 14 }}>
        <label className="ps-search">
          <Search size={16} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && apply()}
            placeholder="Sipariş, müşteri, ürün, not…"
          />
        </label>
        <div className="ps-filters">
          <select value={pay} onChange={(e) => { setPay(e.target.value); setPick("custom"); load(from, to, grain, { pay: e.target.value }); }}>
            <option value="all">Ödeme türü</option>
            <option value="cash">Nakit</option>
            <option value="card">Kart</option>
            <option value="transfer">Havale</option>
            <option value="cod">Kapıda</option>
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPick("custom"); load(from, to, grain, { status: e.target.value }); }}>
            <option value="all">Durum</option>
            {STATUS_FLOW.map((s) => (
              <option key={s} value={s}>{STATUS[s].label}</option>
            ))}
          </select>
          <select value={city} onChange={(e) => { setCity(e.target.value); setPick("custom"); load(from, to, grain, { city: e.target.value }); }}>
            <option value="all">Şehir</option>
            {d.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button type="button" className="ps-btn ps-btn-dark" onClick={apply}>Uygula</button>
        </div>
      </div>

      <div className="ps-kpis cols-6">
        <Kpi k="Giren" v={tl(cash.in)} s={`${num(cash.inCount)} hareket`} up />
        <Kpi k="Çıkan" v={tl(cash.out)} s={`${num(cash.outCount)} hareket`} />
        <Kpi k="Nakit net" v={tl(cash.net)} s={cash.net >= 0 ? "pozitif" : "negatif"} up={cash.net >= 0} warn={cash.net < 0} />
        <Kpi k="Ciro" v={tl(t.ciro)} s={`${num(t.orders)} sipariş`} d={d.delta.ciro} />
        <Kpi k="Maliyet" v={tl(t.cost)} s="tahmini ürün maliyeti" />
        <Kpi k="Net kâr" v={tl(pnl.profit)} s="ciro − maliyet − iade − gider" d={d.delta.net} warn={pnl.profit < 0} />
      </div>
      <div className="ps-kpis cols-6" style={{ marginTop: 10 }}>
        <Kpi k="Ort. sepet" v={tl(t.aov)} s="sipariş başına" d={d.delta.aov} />
        <Kpi k="Sipariş başı gelir" v={tl(t.perOrder)} s={`${num(t.volume)} adet`} />
        <Kpi k="İade oranı" v={`%${t.returnRate.toFixed(1)}`} s={`${t.returns} iade · ${t.cancels} iptal`} d={d.delta.returnRate} warn={t.returnRate > 8} />
        <Kpi k="Yeni müşteri" v={num(t.newCustomers)} s={`${t.returningCustomers} geri gelen`} />
        <Kpi k="Brüt kâr" v={tl(pnl.gross)} s="ciro − maliyet" />
        <Kpi k="Gider + komisyon" v={tl(pnl.expenses + pnl.commission)} s={`iade ${tl(pnl.refunds)}`} />
      </div>

      <article className="ps-card ps-rep-hero" style={{ marginTop: 14 }}>
        <div className="ps-card-h">
          <div>
            <h2>Nakit akışı</h2>
            <p className="ps-sub">Giren ve çıkan para · {d.from} — {d.to}</p>
          </div>
          <div className="ps-legend">
            <span><i className="ps-lg-green" /> Giren</span>
            <span><i className="ps-lg-pink" /> Çıkan</span>
          </div>
        </div>
        <FlowChart series={d.flow} />
      </article>

      <div className="ps-grid-2" style={{ marginTop: 14 }}>
        <article className="ps-card">
          <div className="ps-card-h">
            <div>
              <h2>Gelir kategorileri</h2>
              <p className="ps-sub">Satış ve diğer girenler</p>
            </div>
            <ArrowDownLeft size={18} color="#22c55e" />
          </div>
          <ul className="ps-cat-bars">
            {(d.gelir.length ? d.gelir : [{ id: "empty", label: "Hareket yok", amount: 0, count: 0 }]).map((c) => (
              <li key={c.id}>
                <span className="ps-cat-dot is-in" />
                <div>
                  <strong>{c.label}</strong>
                  <em>{c.count} hareket</em>
                  <i className="ps-cat-track"><i className="ps-cat-fill is-in" style={{ width: `${(c.amount / gelirMax) * 100}%` }} /></i>
                </div>
                <b>{tl(c.amount)}</b>
              </li>
            ))}
          </ul>
        </article>
        <article className="ps-card">
          <div className="ps-card-h">
            <div>
              <h2>Gider kategorileri</h2>
              <p className="ps-sub">İade, komisyon, kasa çıkışı</p>
            </div>
            <ArrowUpRight size={18} color="#ec4899" />
          </div>
          <ul className="ps-cat-bars">
            {(d.gider.length ? d.gider : [{ id: "empty", label: "Hareket yok", amount: 0, count: 0 }]).map((c) => (
              <li key={c.id}>
                <span className="ps-cat-dot is-out" />
                <div>
                  <strong>{c.label}</strong>
                  <em>{c.count} hareket</em>
                  <i className="ps-cat-track"><i className="ps-cat-fill is-out" style={{ width: `${(c.amount / giderMax) * 100}%` }} /></i>
                </div>
                <b>{tl(c.amount)}</b>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="ps-grid-2" style={{ marginTop: 14 }}>
        <article className="ps-card">
          <div className="ps-card-h">
            <div>
              <h2>Kâr / zarar</h2>
              <p className="ps-sub">Cirodan maliyete, iade ve giderlere</p>
            </div>
          </div>
          <ul className="ps-pnl">
            <li><span>Ciro</span><b>{tl(pnl.ciro)}</b></li>
            <li className="is-out"><span>Ürün maliyeti</span><b>− {tl(pnl.cost)}</b></li>
            <li><span>Brüt kâr</span><b>{tl(pnl.gross)}</b></li>
            <li className="is-out"><span>İade</span><b>− {tl(pnl.refunds)}</b></li>
            <li className="is-out"><span>Komisyon</span><b>− {tl(pnl.commission)}</b></li>
            <li className="is-out"><span>Diğer gider</span><b>− {tl(pnl.expenses)}</b></li>
            <li className={"is-total" + (pnl.profit < 0 ? " is-neg" : "")}><span>Net kâr</span><b>{tl(pnl.profit)}</b></li>
          </ul>
        </article>
        <article className="ps-card">
          <div className="ps-card-h">
            <div>
              <h2>Manuel kasa hareketi</h2>
              <p className="ps-sub">Kira, reklam, tedarik, diğer gelir</p>
            </div>
          </div>
          <div className="ps-tabs" style={{ marginBottom: 10 }}>
            <button type="button" className={"ps-tab" + (cashDir === "in" ? " is-on" : "")} onClick={() => changeDir("in")}>Giren</button>
            <button type="button" className={"ps-tab" + (cashDir === "out" ? " is-on" : "")} onClick={() => changeDir("out")}>Çıkan</button>
          </div>
          <div className="ps-cash-form">
            <select className="ps-select" value={cashCat} onChange={(e) => setCashCat(e.target.value)}>
              {catList.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <input className="ps-input" inputMode="decimal" placeholder="Tutar ₺" value={cashAmt} onChange={(e) => setCashAmt(e.target.value)} />
            <input className="ps-input" placeholder="Açıklama" value={cashNote} onChange={(e) => setCashNote(e.target.value)} />
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={addMove}>
              <Plus size={15} /> Ekle
            </button>
          </div>
        </article>
      </div>

      <article className="ps-card" style={{ marginTop: 14 }}>
        <div className="ps-card-h">
          <div>
            <h2>Kasa hareketleri</h2>
            <p className="ps-sub">Satış, iade, komisyon ve manuel kayıtlar</p>
          </div>
        </div>
        <div className="ps-table-wrap">
          <table className="ps-table">
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Yön</th>
                <th>Kategori</th>
                <th>Açıklama</th>
                <th>Yöntem</th>
                <th>Tutar</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {d.moves.map((m) => (
                <tr key={m.id}>
                  <td>{m.at ? when(m.at) : "—"}</td>
                  <td>
                    <span className={"ps-pill " + (m.dir === "in" ? "ps-pill-ok" : "ps-pill-wait")}>
                      {m.dir === "in" ? "Giren" : "Çıkan"}
                    </span>
                  </td>
                  <td>{m.catLabel || m.cat}</td>
                  <td>
                    <div>{m.note || "—"}</div>
                    {m.ref ? <span className="ps-sub">#{m.ref}</span> : null}
                  </td>
                  <td>{m.method || "—"}</td>
                  <td className={m.dir === "out" ? "is-out-amt" : ""}>{m.dir === "out" ? "− " : ""}{tl(m.amount)}</td>
                  <td>
                    {m.source === "manual" ? (
                      <button type="button" className="ps-icon-btn" onClick={() => removeMove(m.id)} aria-label="Sil">
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {d.moves.length === 0 && (
                <tr><td colSpan={7} className="ps-empty">Bu aralıkta kasa hareketi yok</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </article>

      <article className="ps-card" style={{ marginTop: 14 }}>
        <div className="ps-card-h">
          <div>
            <h2>Sipariş detayı</h2>
            <p className="ps-sub">Filtrelenen siparişler (en fazla 200)</p>
          </div>
        </div>
        <div className="ps-table-wrap">
          <table className="ps-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Tarih</th>
                <th>Müşteri</th>
                <th>Şehir</th>
                <th>Ödeme</th>
                <th>Durum</th>
                <th>Tutar</th>
                <th>Ürünler</th>
              </tr>
            </thead>
            <tbody>
              {d.orderRows.map((o) => {
                const st = STATUS[o.status] || STATUS.pending;
                return (
                  <tr key={o.id}>
                    <td><Link to={`/ps-admin/siparisler/${o.id}`}>{o.id}</Link></td>
                    <td>{o.at ? when(o.at) : "—"}</td>
                    <td>
                      <div>{o.name || "—"}</div>
                      {o.phone ? <span className="ps-sub">{o.phone}</span> : null}
                    </td>
                    <td>{o.city || "—"}</td>
                    <td>{o.payment || "—"}</td>
                    <td><span className={st.cls}>{st.label}</span></td>
                    <td>{tl(o.total)}</td>
                    <td className="ps-clip">{o.items}</td>
                  </tr>
                );
              })}
              {d.orderRows.length === 0 && (
                <tr><td colSpan={8} className="ps-empty">Bu aralıkta sipariş yok</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </article>

      <article className="ps-card" style={{ marginTop: 14 }}>
        <div className="ps-card-h">
          <div>
            <h2>Tahsilat türü</h2>
            <p className="ps-sub">Nakit, kart, havale ve kapıda ödeme — seçilen aralıkta ayrı</p>
          </div>
        </div>
        <ul className="ps-pay-rows">
          {(d.payments.length ? d.payments : [
            { id: "cash", label: "Nakit", count: 0, volume: 0, spark: [] },
            { id: "card", label: "Kart", count: 0, volume: 0, spark: [] },
            { id: "transfer", label: "Havale", count: 0, volume: 0, spark: [] },
            { id: "cod", label: "Kapıda ödeme", count: 0, volume: 0, spark: [] },
          ]).map((p) => (
            <li key={p.id}>
              <span className={"ps-pay-ico is-" + p.id}>{payIcon(p.id)}</span>
              <div className="ps-pay-meta">
                <strong>{p.label}</strong>
                <em>{p.count} sipariş</em>
              </div>
              <Spark values={p.spark} />
              <b>{tl(p.volume)}</b>
            </li>
          ))}
        </ul>
      </article>

      <article className="ps-card ps-rep-hero" style={{ marginTop: 14 }}>
        <div className="ps-card-h">
          <div>
            <h2>Ciro ve sipariş</h2>
            <p className="ps-sub">{d.from} — {d.to} · {grain === "day" ? "günlük" : grain === "week" ? "haftalık" : "aylık"}</p>
          </div>
          <div className="ps-legend">
            <span><i className="ps-lg-green" /> Ciro</span>
            <span><i className="ps-lg-blue" /> Sipariş</span>
          </div>
        </div>
        <SalesChart series={d.series} />
      </article>

      <div className="ps-grid-2" style={{ marginTop: 14 }}>
        <article className="ps-card">
          <div className="ps-card-h">
            <h2>En çok satanlar</h2>
            <Link to="/ps-admin/urunler" className="ps-more" style={{ marginTop: 0 }}>Ürünler</Link>
          </div>
          <ProdList items={d.top} />
        </article>
        <article className="ps-card">
          <div className="ps-card-h">
            <h2>En az satanlar</h2>
            <span className="ps-mini">Aralık içi</span>
          </div>
          <ProdList items={d.bottom} empty="Satış yok" />
        </article>
      </div>

      <div className="ps-grid-2" style={{ marginTop: 14 }}>
        <article className="ps-card">
          <div className="ps-card-h">
            <h2>Ürün bazlı kâr</h2>
            <span className="ps-mini">Tahmini maliyet %38</span>
          </div>
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Adet</th>
                  <th>Ciro</th>
                  <th>Kâr</th>
                  <th>Marj</th>
                </tr>
              </thead>
              <tbody>
                {d.products.slice(0, 10).map((p) => (
                  <tr key={p.slug}>
                    <td>
                      <div className="ps-prod">
                        {p.image ? <img src={p.image} alt="" /> : null}
                        <span>{p.name}</span>
                      </div>
                    </td>
                    <td>{num(p.qty)}</td>
                    <td>{tl(p.revenue)}</td>
                    <td>{tl(p.profit)}</td>
                    <td><span className="ps-pill ps-pill-ok">%{p.margin}</span></td>
                  </tr>
                ))}
                {d.products.length === 0 && (
                  <tr><td colSpan={5} className="ps-empty">Bu aralıkta satış yok</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        <div className="ps-col-right">
          <article className="ps-card">
            <h2>Müşteri kazanım</h2>
            <Acq newC={t.newCustomers} ret={t.returningCustomers} />
            <p className="ps-sub" style={{ marginTop: 12 }}>
              İlk siparişi bu aralıkta olanlar yeni; daha önce almış olanlar geri gelen.
            </p>
          </article>
          <article className="ps-card">
            <h2>Kampanya performansı</h2>
            {d.campaigns.length === 0 && <p className="ps-empty">Kampanya yok</p>}
            <ul className="ps-rep-camp">
              {d.campaigns.map((c) => (
                <li key={c.code}>
                  <div>
                    <strong>{c.code}</strong>
                    <span className="ps-sub">{c.title}</span>
                  </div>
                  <em>{c.used} kullanım</em>
                  <b>{tl(c.sales)}</b>
                </li>
              ))}
            </ul>
            <Link to="/ps-admin/kampanyalar" className="ps-more">Kampanyalar</Link>
          </article>
        </div>
      </div>
    </div>
  );
}

function payIcon(id: string) {
  if (id === "card") return <CreditCard size={16} />;
  if (id === "transfer") return <Landmark size={16} />;
  if (id === "cod") return <Package size={16} />;
  return <Banknote size={16} />;
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const bars = values.length ? values : [0, 0, 0, 0, 0, 0];
  return (
    <span className="ps-pay-spark" aria-hidden>
      {bars.map((v, i) => (
        <i key={i} style={{ height: `${Math.max(12, (v / max) * 100)}%` }} />
      ))}
    </span>
  );
}

function Kpi({ k, v, s, d, warn, up }: { k: string; v: string; s: string; d?: number; warn?: boolean; up?: boolean }) {
  return (
    <div className="ps-kpi">
      <div className="ps-k">{k}</div>
      <div className={"ps-kpi-v" + (up && !warn ? " is-in-amt" : "") + (warn ? " is-out-amt" : "")}>{v}</div>
      <div className={"ps-sub" + (warn ? " is-warn" : "")}>{s}</div>
      {typeof d === "number" && d !== 0 && (
        <span className={"ps-delta" + (d > 0 ? " is-up" : " is-down")} style={{ marginTop: 6 }}>
          {d > 0 ? "+" : ""}{d}%
        </span>
      )}
    </div>
  );
}

function ProdList({ items, empty = "Veri yok" }: { items: Prod[]; empty?: string }) {
  const max = Math.max(1, ...items.map((x) => x.qty));
  if (!items.length) return <p className="ps-empty">{empty}</p>;
  return (
    <ul className="ps-rep-prods">
      {items.map((p) => (
        <li key={p.slug}>
          {p.image ? <img src={p.image} alt="" /> : <span className="ps-rep-ph" />}
          <div>
            <strong>{p.name}</strong>
            <span className="ps-sub">{p.qty} adet · {tl(p.revenue)}</span>
            <i style={{ width: `${(p.qty / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Acq({ newC, ret }: { newC: number; ret: number }) {
  const tot = Math.max(1, newC + ret);
  return (
    <div className="ps-rep-acq">
      <div className="ps-rep-acq-bar">
        <span style={{ width: `${(newC / tot) * 100}%` }} className="is-new" />
        <span style={{ width: `${(ret / tot) * 100}%` }} className="is-ret" />
      </div>
      <div className="ps-legend">
        <span><i className="ps-lg-green" /> Yeni {newC}</span>
        <span><i className="ps-lg-h" /> Geri gelen {ret}</span>
      </div>
    </div>
  );
}

function SalesChart({ series }: { series: Series[] }) {
  const maxR = Math.max(1, ...series.map((s) => s.revenue));
  const maxO = Math.max(1, ...series.map((s) => s.orders));
  const n = Math.max(1, series.length - 1);
  const pts = series.map((s, i) => {
    const x = (i / n) * 100;
    const y = 100 - (s.orders / maxO) * 86;
    return `${x},${y}`;
  }).join(" ");
  if (!series.length) return <p className="ps-empty">Grafik için satış yok</p>;
  return (
    <div className="ps-rep-chart">
      <div className="ps-rep-bars">
        {series.map((s) => (
          <div key={s.key} className="ps-rep-col" title={`${s.label}: ${tl(s.revenue)} · ${s.orders} sipariş`}>
            <div className="ps-rep-fill" style={{ height: `${(s.revenue / maxR) * 100}%` }} />
            <span>{s.label}</span>
          </div>
        ))}
      </div>
      <svg className="ps-rep-line" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline fill="none" stroke="#7c9cff" strokeWidth="1.6" points={pts} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function FlowChart({ series }: { series: Flow[] }) {
  const max = Math.max(1, ...series.flatMap((s) => [s.in, s.out]));
  if (!series.length) return <p className="ps-empty">Bu aralıkta nakit hareketi yok</p>;
  return (
    <div className="ps-flow-chart">
      {series.map((s) => (
        <div key={s.key} className="ps-flow-col" title={`${s.label}: giren ${tl(s.in)} · çıkan ${tl(s.out)}`}>
          <div className="ps-flow-pair">
            <div className="ps-flow-in" style={{ height: `${(s.in / max) * 100}%` }} />
            <div className="ps-flow-out" style={{ height: `${(s.out / max) * 100}%` }} />
          </div>
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}
