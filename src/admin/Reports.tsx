import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, CreditCard, Download, Landmark, Package } from "lucide-react";
import { num, tl } from "./format";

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
  const [d, setD] = useState<Rep>(empty);

  function load(f = from, t = to, g = grain) {
    fetch(`/api/reports?from=${f}&to=${t}&grain=${g}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => x && setD(x))
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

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

  function download() {
    const t = d.totals;
    const lines = [
      `Satış raporu;${d.from};${d.to}`,
      `Ciro;${Math.round(t.ciro)}`,
      `Net gelir;${Math.round(t.net)}`,
      `Sipariş;${t.orders}`,
      `Ortalama sepet;${Math.round(t.aov)}`,
      `İade oranı;${t.returnRate.toFixed(1)}%`,
      `Yeni müşteri;${t.newCustomers}`,
      "",
      "Ödeme;Sipariş;Ciro",
      ...d.payments.map((p) => `${p.label};${p.count};${Math.round(p.volume)}`),
      "",
      "Ürün;Adet;Ciro;Kâr;Marj",
      ...d.products.map((p) => `${p.name};${p.qty};${Math.round(p.revenue)};${Math.round(p.profit)};${p.margin}%`),
      "",
      "Kampanya;Kullanım;Ciro",
      ...d.campaigns.map((c) => `${c.code};${c.used};${Math.round(c.sales)}`),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rapor-${d.from}-${d.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const t = d.totals;

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Raporlar</h1>
          <p className="ps-sub">Haftalık / aylık ciro, tahsilat türü ve ürün kârı</p>
        </div>
        <button type="button" className="ps-btn ps-btn-dark" onClick={download}>
          <Download size={15} /> CSV
        </button>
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
          <button type="button" className="ps-btn ps-btn-dark" onClick={apply}>Uygula</button>
        </div>
      </div>

      <div className="ps-kpis cols-6">
        <Kpi k="Ciro" v={tl(t.ciro)} s={`${num(t.orders)} sipariş`} d={d.delta.ciro} />
        <Kpi k="Net gelir" v={tl(t.net)} s={`maliyet ${tl(t.cost)}`} d={d.delta.net} />
        <Kpi k="Ort. sepet" v={tl(t.aov)} s="sipariş başına" d={d.delta.aov} />
        <Kpi k="Sipariş başı gelir" v={tl(t.perOrder)} s={`${num(t.volume)} adet`} />
        <Kpi k="İade oranı" v={`%${t.returnRate.toFixed(1)}`} s={`${t.returns} iade · ${t.cancels} iptal`} d={d.delta.returnRate} warn={t.returnRate > 8} />
        <Kpi k="Yeni müşteri" v={num(t.newCustomers)} s={`${t.returningCustomers} geri gelen`} />
      </div>

      <article className="ps-card">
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

      <article className="ps-card ps-rep-hero">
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

function Kpi({ k, v, s, d, warn }: { k: string; v: string; s: string; d?: number; warn?: boolean }) {
  return (
    <div className="ps-kpi">
      <div className="ps-k">{k}</div>
      <div className="ps-kpi-v">{v}</div>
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
