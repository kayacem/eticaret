import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Download,
  Plus,
  ShoppingBag,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useAuth } from "./auth";
import DashboardClassic from "./DashboardClassic";
import { num, tl } from "./format";
import type { Dash as ClassicDash } from "./DashboardClassic";

type Dash = ClassicDash & {
  totals: ClassicDash["totals"] & { complete?: number; aov?: number };
  vsYesterday?: { sales: number; orders: number; customers: number; aov: number };
  todayNew?: number;
  hours?: { h: number; label: string; sales: number; orders: number }[];
  sparks?: { sales: number[]; orders: number[]; customers: number[]; aov: number[] };
  peak?: { salesHour: number; sales: number; ordersHour: number; orders: number };
  status?: { complete: number; preparing: number; pending: number; cancel: number; total: number };
  categories: { id: string; name: string; value: number; count?: number }[];
  months: { label: string; revenue: number; profit: number; orders?: number }[];
};

const empty: Dash = {
  totals: {
    sales: 0, salesDelta: 0, orders: 0, orderDelta: 0, volume: 0,
    customers: 0, pending: 0, ship: 0, shipping: 0, returns: 0, cancels: 0, lowStock: 0, aov: 0, complete: 0,
  },
  periods: { day: { sales: 0, orders: 0 }, week: { sales: 0, orders: 0 }, month: { sales: 0, orders: 0 } },
  months: [],
  categories: [],
  weekDays: [],
  recent: [],
  topProducts: [],
  stockAlerts: [],
  vsYesterday: { sales: 0, orders: 0, customers: 0, aov: 0 },
  todayNew: 0,
  hours: [],
  sparks: { sales: [], orders: [], customers: [], aov: [] },
  peak: { salesHour: 12, sales: 0, ordersHour: 12, orders: 0 },
  status: { complete: 0, preparing: 0, pending: 0, cancel: 0, total: 0 },
};

const CAT_COLORS = ["#ff6b35", "#f5b942", "#4ade80", "#a8a29e"];

function hello() {
  const h = new Date().getHours();
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

function clock(h: number) {
  return `${String(h).padStart(2, "0")}:00`;
}

function readMode() {
  try {
    return localStorage.getItem("ps-dash") === "classic" ? "classic" : "new";
  } catch {
    return "new";
  }
}

export default function Dashboard({ title = "Dashboard" }: { title?: string }) {
  const [mode, setMode] = useState<"new" | "classic">(readMode);
  function layout(next: "new" | "classic") {
    try {
      localStorage.setItem("ps-dash", next);
    } catch {
      /* */
    }
    setMode(next);
  }
  if (mode === "classic") return <DashboardClassic title={title} onLayout={() => layout("new")} />;
  return <DashboardNew title={title} onClassic={() => layout("classic")} />;
}

function DashboardNew({ title, onClassic }: { title: string; onClassic: () => void }) {
  const { user } = useAuth();
  const [d, setD] = useState<Dash>(empty);
  const [range, setRange] = useState<"day" | "week" | "month">("week");

  useEffect(() => {
    fetch("/api/dashboard", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => x && setD(x))
      .catch(() => {});
  }, []);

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
      `Müşteri: ${t.customers}`,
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
  const vs = d.vsYesterday || empty.vsYesterday!;
  const st = d.status || empty.status!;
  const peak = d.peak || empty.peak!;
  const rawName = user?.name?.trim() || "";
  const first = !rawName || /^süper\b/i.test(rawName) ? "" : rawName.split(/\s+/)[0];
  const todayLabel = new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
  const aov = t.aov || (t.orders ? Math.round(t.sales / t.orders) : 0);
  const catTotal = d.categories.reduce((s, c) => s + (c.count || 0), 0) || t.volume || 1;
  const topCat = [...d.categories].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
  const top = d.topProducts[0];

  const series = useMemo(() => {
    if (range === "day") {
      return (d.hours || []).map((h) => ({ label: h.label, sales: h.sales, orders: h.orders }));
    }
    if (range === "month") {
      return d.months.map((m) => ({ label: m.label, sales: m.revenue, orders: m.orders || 0 }));
    }
    return d.weekDays.map((w) => ({ label: w.label, sales: w.revenue, orders: w.orders }));
  }, [range, d.hours, d.months, d.weekDays]);

  return (
    <div className="ps-page ps-dash">
      <div className="ps-dash-hello">
        <div>
          <p className="ps-dash-kicker">{title}</p>
          <h1>{first ? `${hello()}, ${first}!` : `${hello()}!`}</h1>
          <p className="ps-sub">Bugün mağazada neler olduğu.</p>
        </div>
        <div className="ps-dash-actions">
          <span className="ps-dash-date"><Calendar size={15} /> {todayLabel}</span>
          <button type="button" className="ps-btn" onClick={onClassic}>Eski görünüm</button>
          <button type="button" className="ps-btn ps-dash-orange" onClick={downloadReport}>
            <Download size={15} /> Rapor indir
          </button>
          <Link to="/ps-admin/urunler/yeni" className="ps-btn ps-btn-dark">
            <Plus size={15} /> Ürün ekle
          </Link>
        </div>
      </div>

      <div className="ps-dash-kpis">
        <Stat
          icon={<Wallet size={16} />}
          k="Toplam ciro"
          v={tl(t.sales)}
          d={vs.sales}
          spark={d.sparks?.sales}
          to="/ps-admin/raporlar"
        />
        <Stat
          icon={<ShoppingBag size={16} />}
          k="Toplam sipariş"
          v={num(t.orders)}
          d={vs.orders}
          spark={d.sparks?.orders}
          to="/ps-admin/siparisler"
        />
        <Stat
          icon={<UserPlus size={16} />}
          k="Yeni müşteri"
          v={num(d.todayNew || 0)}
          d={vs.customers}
          spark={d.sparks?.customers}
          to="/ps-admin/musteriler"
        />
        <Stat
          icon={<TrendingUp size={16} />}
          k="Ort. sepet"
          v={tl(aov)}
          d={vs.aov}
          spark={d.sparks?.aov}
        />
      </div>

      <div className="ps-dash-mid">
        <article className="ps-card">
          <div className="ps-card-h">
            <div>
              <h2>Ciro ve sipariş</h2>
            </div>
            <div className="ps-dash-tabs">
              {([["day", "Bugün"], ["week", "Bu hafta"], ["month", "Bu ay"]] as const).map(([id, lab]) => (
                <button key={id} type="button" className={"ps-dash-tab" + (range === id ? " is-on" : "")} onClick={() => setRange(id)}>
                  {lab}
                </button>
              ))}
            </div>
          </div>
          <div className="ps-dash-legend">
            <span><i className="is-rev" /> Ciro</span>
            <span><i className="is-ord" /> Sipariş</span>
          </div>
          <Trend series={series} />
          <div className="ps-dash-peaks">
            <div><em>Bugünkü ciro</em><b>{tl(p.day.sales)}</b></div>
            <div><em>Bugünkü sipariş</em><b>{p.day.orders}</b></div>
            <div><em>Zirve ciro</em><b>{tl(peak.sales)} · {clock(peak.salesHour)}</b></div>
            <div><em>Zirve sipariş</em><b>{peak.orders} · {clock(peak.ordersHour)}</b></div>
          </div>
        </article>

        <article className="ps-card">
          <div className="ps-card-h">
            <h2>Kategoriye göre</h2>
            <span className="ps-mini">Bu hafta</span>
          </div>
          <CatDonut cats={d.categories} total={catTotal} />
          {topCat && (
            <p className="ps-dash-topcat">
              En çok satan grup: <b>{topCat.name}</b>
            </p>
          )}
        </article>
      </div>

      <div className="ps-dash-bot">
        <article className="ps-card">
          <div className="ps-card-h">
            <h2>Çok satanlar</h2>
            <Link to="/ps-admin/urunler" className="ps-more" style={{ marginTop: 0 }}>Tümü</Link>
          </div>
          <ol className="ps-dash-top">
            {d.topProducts.length === 0 && <li className="ps-empty">Kayıt yok</li>}
            {d.topProducts.map((p, i) => (
              <li key={p.slug}>
                <span className="ps-dash-rank">{i + 1}</span>
                {p.image ? <img src={p.image} alt="" /> : <span className="ps-dash-ph" />}
                <div>
                  <b>{p.name}</b>
                  <em>{p.qty} sipariş</em>
                </div>
                <strong>{tl(p.qty * p.price)}</strong>
              </li>
            ))}
          </ol>
        </article>

        <article className="ps-card">
          <div className="ps-card-h">
            <h2>Sipariş durumu</h2>
            <span className="ps-mini">Tümü</span>
          </div>
          <StatusGauge st={st} />
        </article>

        <article className="ps-card">
          <div className="ps-card-h">
            <h2>Özet</h2>
          </div>
          <dl className="ps-dash-ins">
            <div>
              <dt>Ciro</dt>
              <dd className={vs.sales >= 0 ? "is-up" : "is-down"}>
                {vs.sales >= 0 ? "+" : ""}{vs.sales}% <span>düne göre</span>
              </dd>
            </div>
            <div>
              <dt>En çok satan</dt>
              <dd>{top?.name || "—"}</dd>
            </div>
            <div>
              <dt>Zirve saat</dt>
              <dd>{clock(peak.salesHour)} – {clock(peak.salesHour + 2)}</dd>
            </div>
            <div>
              <dt>Stok uyarısı</dt>
              <dd>{t.lowStock ? `${t.lowStock} ürün` : "Kritik yok"}</dd>
            </div>
          </dl>
          <p className="ps-dash-cheer">Bugün de devam.</p>
        </article>
      </div>
    </div>
  );
}

function Stat({
  icon, k, v, d, spark, to,
}: {
  icon: ReactNode;
  k: string;
  v: string;
  d: number;
  spark?: number[];
  to?: string;
}) {
  const inner = (
    <>
      <div className="ps-dash-stat-h">
        <span className="ps-dash-ico">{icon}</span>
        <span className="ps-k">{k}</span>
      </div>
      <div className="ps-dash-stat-v">{v}</div>
      <div className="ps-dash-stat-f">
        <span className={"ps-dash-vs" + (d > 0 ? " is-up" : d < 0 ? " is-down" : "")}>
          {d > 0 ? "↑" : d < 0 ? "↓" : "–"} {Math.abs(d)}% düne göre
        </span>
        <Spark values={spark || []} up={d >= 0} />
      </div>
    </>
  );
  if (to) return <Link to={to} className="ps-card ps-dash-stat">{inner}</Link>;
  return <div className="ps-card ps-dash-stat">{inner}</div>;
}

function Spark({ values, up }: { values: number[]; up: boolean }) {
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const w = 72;
  const h = 28;
  const pts = values.map((n, i) => {
    const x = values.length < 2 ? w / 2 : (i / (values.length - 1)) * w;
    const y = h - ((n - min) / (max - min || 1)) * (h - 4) - 2;
    return `${x},${y}`;
  });
  const color = up ? "#ff6b35" : "#fb7185";
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="ps-dash-spark" aria-hidden>
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={pts.join(" ")} />
    </svg>
  );
}

function Trend({ series }: { series: { label: string; sales: number; orders: number }[] }) {
  const w = 640;
  const h = 220;
  const pad = { l: 8, r: 8, t: 28, b: 28 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const maxS = Math.max(1, ...series.map((s) => s.sales));
  const maxO = Math.max(1, ...series.map((s) => s.orders));
  const n = Math.max(1, series.length - 1);
  const xy = (i: number, sales: boolean, v: number) => {
    const x = pad.l + (series.length < 2 ? innerW / 2 : (i / n) * innerW);
    const max = sales ? maxS : maxO;
    const y = pad.t + innerH - (v / max) * innerH;
    return [x, y] as const;
  };
  function line(key: "sales" | "orders") {
    return series.map((s, i) => xy(i, key === "sales", s[key]).join(",")).join(" ");
  }
  function area(key: "sales") {
    if (!series.length) return "";
    const top = series.map((s, i) => xy(i, true, s[key]).join(",")).join(" ");
    const last = xy(series.length - 1, true, 0);
    const first = xy(0, true, 0);
    return `${top} ${last[0]},${last[1]} ${first[0]},${first[1]}`;
  }
  const peakI = series.reduce((best, s, i) => (s.sales > series[best].sales ? i : best), 0);
  const peak = series[peakI];
  const [px, py] = peak ? xy(peakI, true, peak.sales) : [0, 0];
  const ticks = series.filter((_, i) => i === 0 || i === series.length - 1 || i % Math.ceil(series.length / 6) === 0);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="ps-dash-trend" role="img" aria-label="Ciro ve sipariş grafiği">
      <defs>
        <linearGradient id="psRevFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6b35" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ff6b35" stopOpacity="0" />
        </linearGradient>
      </defs>
      {peak && (
        <>
          <line x1={px} y1={pad.t} x2={px} y2={h - pad.b} stroke="#f3d5c8" strokeDasharray="4 4" />
          <polygon fill="#ff6b35" points={`${px},${py - 18} ${px - 36},${py - 36} ${px + 36},${py - 36}`} opacity="0" />
          <rect x={px - 34} y={py - 38} width="68" height="22" rx="8" fill="#ff6b35" />
          <text x={px} y={py - 23} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">{tl(peak.sales)}</text>
        </>
      )}
      <polygon fill="url(#psRevFill)" points={area("sales")} />
      <polyline fill="none" stroke="#ff6b35" strokeWidth="2.4" points={line("sales")} />
      <polyline fill="none" stroke="#4ade80" strokeWidth="2.2" points={line("orders")} />
      {ticks.map((s) => {
        const i = series.indexOf(s);
        const [x] = xy(i, true, 0);
        return (
          <text key={s.label + i} x={x} y={h - 8} textAnchor="middle" fill="#9aa3ad" fontSize="11">{s.label}</text>
        );
      })}
    </svg>
  );
}

function CatDonut({ cats, total }: { cats: Dash["categories"]; total: number }) {
  const sum = cats.reduce((s, c) => s + (c.count || 0), 0) || 1;
  const r = 58;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div className="ps-dash-donut">
      <svg viewBox="0 0 160 160" className="ps-dash-donut-svg">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#f3e8e1" strokeWidth="18" />
        {cats.map((x, i) => {
          const len = ((x.count || 0) / sum) * c;
          const el = (
            <circle
              key={x.id}
              cx="80"
              cy="80"
              r={r}
              fill="none"
              stroke={CAT_COLORS[i % CAT_COLORS.length]}
              strokeWidth="18"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-off}
              transform="rotate(-90 80 80)"
            />
          );
          off += len;
          return el;
        })}
        <text x="80" y="78" textAnchor="middle" fontSize="20" fontWeight="800" fill="#111">{num(total)}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="10" fill="#9aa3ad">SİPARİŞ</text>
      </svg>
      <ul className="ps-dash-cat">
        {cats.map((x, i) => {
          const pct = Math.round(((x.count || 0) / sum) * 100);
          return (
            <li key={x.id}>
              <i style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} />
              <span>{x.name}</span>
              <em>{x.count || 0} · %{pct}</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatusGauge({ st }: { st: NonNullable<Dash["status"]> }) {
  const tot = st.total || 1;
  const rows = [
    { id: "complete", label: "Tamamlandı", n: st.complete, color: "#4ade80" },
    { id: "preparing", label: "Hazırlanıyor", n: st.preparing, color: "#f5b942" },
    { id: "pending", label: "Bekliyor", n: st.pending, color: "#ff6b35" },
    { id: "cancel", label: "İptal", n: st.cancel, color: "#e11d48" },
  ];
  const r = 70;
  const cLen = Math.PI * r;
  let off = 0;
  return (
    <div>
      <svg viewBox="0 0 200 120" className="ps-dash-gauge">
        <path d="M30 100 A70 70 0 0 1 170 100" fill="none" stroke="#f3e8e1" strokeWidth="16" strokeLinecap="round" pathLength={cLen} />
        {rows.map((row) => {
          const len = (row.n / tot) * cLen;
          const el = (
            <path
              key={row.id}
              d="M30 100 A70 70 0 0 1 170 100"
              fill="none"
              stroke={row.color}
              strokeWidth="16"
              strokeLinecap="butt"
              pathLength={cLen}
              strokeDasharray={`${len} ${cLen - len}`}
              strokeDashoffset={-off}
            />
          );
          off += len;
          return el;
        })}
      </svg>
      <div className="ps-dash-st">
        {rows.map((row) => (
          <div key={row.id}>
            <b style={{ color: row.color }}>%{Math.round((row.n / tot) * 100)}</b>
            <em>{row.n} {row.label}</em>
          </div>
        ))}
      </div>
    </div>
  );
}
