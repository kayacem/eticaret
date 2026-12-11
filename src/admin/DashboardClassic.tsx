import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Download,
  MoreHorizontal,
  Package,
  Search,
  Store,
  TrendingUp,
} from "lucide-react";
import { day, delta, num, STATUS, tl } from "./format";

export type Dash = {
  totals: {
    sales: number;
    salesDelta: number;
    orders: number;
    orderDelta: number;
    volume: number;
    customers: number;
    pending: number;
    ship: number;
    shipping: number;
    returns: number;
    cancels: number;
    lowStock: number;
  };
  periods: {
    day: { sales: number; orders: number };
    week: { sales: number; orders: number };
    month: { sales: number; orders: number };
  };
  months: { label: string; revenue: number; profit: number }[];
  categories: { id: string; name: string; value: number }[];
  weekDays: { label: string; revenue: number; orders: number }[];
  recent: {
    id: string;
    createdAt: string;
    product: string;
    image: string;
    extra: number;
    payment: string;
    total: number;
    status: string;
    customer: string;
  }[];
  topProducts: { slug: string; name: string; image: string; qty: number; price: number; stock: number | null }[];
  stockAlerts: { slug: string; name: string; image: string; stock: number }[];
};

const empty: Dash = {
  totals: {
    sales: 0, salesDelta: 0, orders: 0, orderDelta: 0, volume: 0,
    customers: 0, pending: 0, ship: 0, shipping: 0, returns: 0, cancels: 0, lowStock: 0,
  },
  periods: { day: { sales: 0, orders: 0 }, week: { sales: 0, orders: 0 }, month: { sales: 0, orders: 0 } },
  months: [],
  categories: [],
  weekDays: [],
  recent: [],
  topProducts: [],
  stockAlerts: [],
};

export default function DashboardClassic({
  title = "Anasayfa",
  onLayout,
}: {
  title?: string;
  onLayout?: () => void;
}) {
  const [d, setD] = useState<Dash>(empty);
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/api/dashboard", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => x && setD(x))
      .catch(() => {});
  }, []);

  const recent = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    if (!s) return d.recent;
    return d.recent.filter(
      (o) =>
        o.product.toLocaleLowerCase("tr").includes(s) ||
        o.id.includes(s) ||
        o.customer.toLocaleLowerCase("tr").includes(s),
    );
  }, [d.recent, q]);

  async function downloadCsv() {
    const r = await fetch("/api/orders.csv", { credentials: "include" });
    const blob = await r.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "siparisler.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadReport() {
    const t = d.totals;
    const p = d.periods;
    const lines = [
      "Satış raporu",
      `Toplam satış: ${tl(t.sales)}`,
      `Bugün: ${tl(p.day.sales)} (${p.day.orders} sipariş)`,
      `Hafta: ${tl(p.week.sales)} (${p.week.orders} sipariş)`,
      `Ay: ${tl(p.month.sales)} (${p.month.orders} sipariş)`,
      `Sipariş: ${t.orders}`,
      `Bekleyen: ${t.pending}`,
      `Kargoya hazır: ${t.ship}`,
      `İade: ${t.returns} · İptal: ${t.cancels}`,
      `Müşteri: ${t.customers}`,
      `Stok uyarısı: ${t.lowStock}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rapor.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const t = d.totals;
  const p = d.periods;

  return (
    <div className="ps-page">
      <div className="ps-head">
        <h1>{title}</h1>
        <div className="ps-head-actions">
          <label className="ps-search">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sipariş veya ürün ara…" />
          </label>
          <button type="button" className="ps-btn" onClick={downloadCsv}>
            <Download size={15} /> CSV
          </button>
          <button type="button" className="ps-btn ps-btn-dark" onClick={downloadReport}>
            <Download size={15} /> Rapor indir
          </button>
          {onLayout ? (
            <button type="button" className="ps-btn" onClick={onLayout}>Yeni görünüm</button>
          ) : null}
        </div>
      </div>

      <div className="ps-kpis">
        <Kpi k="Bugün" v={tl(p.day.sales)} s={`${p.day.orders} sipariş`} />
        <Kpi k="Bu hafta" v={tl(p.week.sales)} s={`${p.week.orders} sipariş`} />
        <Kpi k="Bu ay" v={tl(p.month.sales)} s={`${p.month.orders} sipariş`} />
        <Kpi k="Bekleyen" v={String(t.pending)} s="onay bekliyor" to="/ps-admin/siparisler" />
        <Kpi k="Kargoya hazır" v={String(t.ship)} s="çıkış bekliyor" to="/ps-admin/siparisler" />
        <Kpi k="İade / iptal" v={`${t.returns + t.cancels}`} s={`${t.returns} iade · ${t.cancels} iptal`} />
        <Kpi k="Müşteri" v={num(t.customers)} s="kayıtlı" to="/ps-admin/musteriler" />
        <Kpi k="Stok uyarısı" v={String(t.lowStock)} s="kritik stok" to="/ps-admin/stok" warn={t.lowStock > 0} />
      </div>

      <div className="ps-grid">
        <div className="ps-col-left">
          <article className="ps-card ps-stat">
            <div className="ps-stat-top">
              <div>
                <div className="ps-k">Toplam satış tutarı</div>
                <div className="ps-big">{tl(t.sales)}</div>
                <Delta n={t.salesDelta} />
              </div>
              <span className="ps-ico"><TrendingUp size={18} /></span>
            </div>
            <Link to="/ps-admin/raporlar" className="ps-more">
              Satış detayı <ArrowRight size={14} />
            </Link>
          </article>
          <article className="ps-card ps-stat">
            <div className="ps-stat-top">
              <div>
                <div className="ps-k">Toplam sipariş</div>
                <div className="ps-big">{num(t.orders)}</div>
                <Delta n={t.orderDelta} />
              </div>
              <span className="ps-ico"><Store size={18} /></span>
            </div>
            <Link to="/ps-admin/siparisler" className="ps-more">
              Tüm siparişler <ArrowRight size={14} />
            </Link>
          </article>
        </div>

        <article className="ps-card ps-bars">
          <div className="ps-card-h">
            <div>
              <div className="ps-k">Aylık satış</div>
              <div className="ps-mid">{tl(t.sales)}</div>
              <Delta n={t.salesDelta} />
            </div>
            <button type="button" className="ps-dots" aria-label="menü"><MoreHorizontal size={16} /></button>
          </div>
          <div className="ps-legend">
            <span><i className="ps-lg-h" /> Ciro</span>
            <span><i className="ps-lg-s" /> Tahmini kâr</span>
          </div>
          <BarChart months={d.months} />
        </article>

        <article className="ps-card ps-donut">
          <div className="ps-card-h">
            <div className="ps-k">Satış dağılımı</div>
            <span className="ps-mini">Aylık</span>
          </div>
          <Donut cats={d.categories} center={t.volume} />
          <div className="ps-donut-foot">
            Toplam ürün adedi <strong>{num(t.volume)}</strong>
          </div>
        </article>
      </div>

      <div className="ps-grid-2">
        <article className="ps-card">
          <div className="ps-card-h">
            <div>
              <h2>Son siparişler</h2>
              <p className="ps-sub">Son 5 sipariş ve durumları</p>
            </div>
            <Link to="/ps-admin/siparisler" className="ps-more">
              Tümü <ArrowRight size={14} />
            </Link>
          </div>
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Ürün</th>
                  <th>Tarih</th>
                  <th>Ödeme</th>
                  <th>Tutar</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 && (
                  <tr><td colSpan={6} className="ps-empty">Kayıt yok</td></tr>
                )}
                {recent.map((o) => {
                  const st = STATUS[o.status] || STATUS.pending;
                  return (
                    <tr key={o.id}>
                      <td className="ps-mono">#{o.id}</td>
                      <td>
                        <div className="ps-prod">
                          {o.image ? <img src={o.image} alt="" /> : <Package size={16} />}
                          <span>
                            {o.product}
                            {o.extra > 0 && <em> +{o.extra}</em>}
                          </span>
                        </div>
                      </td>
                      <td>{day(o.createdAt)}</td>
                      <td>{o.payment}</td>
                      <td>{tl(o.total)}</td>
                      <td><span className={st.cls}>{st.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>

        <div className="ps-col-right">
          <article className="ps-card">
            <div className="ps-card-h">
              <h2>En çok satanlar</h2>
              <span className="ps-mini">Aylık</span>
            </div>
            {d.topProducts[0] && (
              <div className="ps-top1">
                <img src={d.topProducts[0].image} alt="" />
                <div>
                  <div className="ps-top-name">{d.topProducts[0].name}</div>
                  <div className="ps-sub">{d.topProducts[0].qty} adet · {tl(d.topProducts[0].price)}</div>
                </div>
              </div>
            )}
            <WeekBars days={d.weekDays} />
          </article>

          <article className="ps-card">
            <div className="ps-card-h">
              <h2>Stok uyarıları</h2>
              <Link to="/ps-admin/stok" className="ps-more">Stok <ArrowRight size={14} /></Link>
            </div>
            {d.stockAlerts.length === 0 && <p className="ps-empty">Kritik stok yok</p>}
            <ul className="ps-stock">
              {d.stockAlerts.slice(0, 4).map((s) => (
                <li key={s.slug}>
                  <Link to="/ps-admin/stok" className="contents" style={{ color: "inherit", textDecoration: "none" }}>
                    <img src={s.image} alt="" />
                    <span>{s.name}</span>
                    <em>{s.stock} adet</em>
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </div>
  );
}

function Kpi({ k, v, s, to, warn }: { k: string; v: string; s: string; to?: string; warn?: boolean }) {
  const inner = (
    <>
      <div className="ps-k">{k}</div>
      <div className="ps-kpi-v">{v}</div>
      <div className={"ps-sub" + (warn ? " is-warn" : "")}>{s}</div>
    </>
  );
  if (to) return <Link to={to} className="ps-kpi">{inner}</Link>;
  return <div className="ps-kpi">{inner}</div>;
}

function Delta({ n }: { n: number }) {
  if (!n) return <span className="ps-delta is-flat">0%</span>;
  return <span className={"ps-delta" + (n > 0 ? " is-up" : " is-down")}>{delta(n)}</span>;
}

function BarChart({ months }: { months: Dash["months"] }) {
  const max = Math.max(1, ...months.map((m) => Math.max(m.revenue, m.profit)));
  return (
    <div className="ps-bar-chart" role="img" aria-label="Aylık satış grafiği">
      {months.map((m) => (
        <div key={m.label} className="ps-bar-col">
          <div className="ps-bar-pair">
            <div className="ps-bar ps-bar-rev" style={{ height: `${(m.revenue / max) * 100}%` }} />
            <div className="ps-bar ps-bar-profit" style={{ height: `${(m.profit / max) * 100}%` }} />
          </div>
          <span>{m.label}</span>
        </div>
      ))}
    </div>
  );
}

function Donut({ cats, center }: { cats: Dash["categories"]; center: number }) {
  const total = cats.reduce((s, c) => s + c.value, 0) || 1;
  const r = 54;
  const c = 2 * Math.PI * r;
  let off = 0;
  const colors = ["#111", "#6b7280", "#d1d5db"];
  return (
    <div className="ps-donut-row">
      <ul className="ps-cat">
        {cats.map((x, i) => (
          <li key={x.id}>
            <i style={{ background: colors[i % colors.length] }} />
            <span>{x.name}</span>
            <b>{tl(x.value)}</b>
          </li>
        ))}
      </ul>
      <svg viewBox="0 0 140 140" className="ps-donut-svg">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#eef1f5" strokeWidth="14" />
        {cats.map((x, i) => {
          const len = (x.value / total) * c;
          const el = (
            <circle
              key={x.id}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={colors[i % colors.length]}
              strokeWidth="14"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-off}
              strokeLinecap="butt"
              transform="rotate(-90 70 70)"
            />
          );
          off += len;
          return el;
        })}
        <text x="70" y="74" textAnchor="middle" fontSize="16" fontWeight="700" fill="#111">
          {num(center)}
        </text>
      </svg>
    </div>
  );
}

function WeekBars({ days }: { days: Dash["weekDays"] }) {
  const max = Math.max(1, ...days.map((d) => d.revenue));
  return (
    <div className="ps-week">
      {days.map((d) => (
        <div key={d.label} className="ps-week-col">
          <div className="ps-week-bar" style={{ height: `${(d.revenue / max) * 72}px` }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}
