import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Search, Star, Trash2, X } from "lucide-react";
import { day, num } from "./format";

type Reply = { text: string; at: string; by: string } | null;
type Row = {
  id: string;
  slug: string;
  product: string;
  name: string;
  rating: number;
  title: string;
  body: string;
  photos: string[];
  at: string;
  status: "pending" | "approved" | "rejected";
  reported: boolean;
  reportReason: string;
  reply: Reply;
};
type Prod = { slug: string; product: string; avg: number; count: number; stars: number[] };
type Tab = "all" | "pending" | "approved" | "rejected" | "reported" | "photos";

const TABS: { id: Tab; label: string; key: keyof Totals }[] = [
  { id: "all", label: "Tümü", key: "all" },
  { id: "pending", label: "Bekleyen", key: "pending" },
  { id: "approved", label: "Onaylı", key: "approved" },
  { id: "rejected", label: "Red", key: "rejected" },
  { id: "reported", label: "Şikâyet", key: "reported" },
  { id: "photos", label: "Fotoğraflı", key: "photos" },
];

type Totals = { all: number; pending: number; approved: number; rejected: number; reported: number; photos: number };

const STATUS: Record<Row["status"], { label: string; cls: string }> = {
  pending: { label: "Bekliyor", cls: "ps-pill ps-pill-wait" },
  approved: { label: "Onaylı", cls: "ps-pill ps-pill-ok" },
  rejected: { label: "Red", cls: "ps-pill ps-pill-off" },
};

const emptyTot: Totals = { all: 0, pending: 0, approved: 0, rejected: 0, reported: 0, photos: 0 };

function Stars({ n, size = 13 }: { n: number; size?: number }) {
  return (
    <span className="ps-rev-stars" aria-label={`${n} yıldız`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={i <= n ? "#111" : "none"} color="#111" />
      ))}
    </span>
  );
}

export default function Reviews() {
  const [rows, setRows] = useState<Row[]>([]);
  const [totals, setTotals] = useState<Totals>(emptyTot);
  const [products, setProducts] = useState<Prod[]>([]);
  const [avg, setAvg] = useState(0);
  const [count, setCount] = useState(0);
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  function load() {
    fetch("/api/reviews/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setRows(d.reviews || []);
        setTotals({ ...emptyTot, ...(d.totals || {}) });
        setProducts(d.products || []);
        setAvg(d.avg || 0);
        setCount(d.count || 0);
      })
      .catch(() => {});
  }

  useEffect(load, []);

  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((r) => {
      if (tab === "pending" && r.status !== "pending") return false;
      if (tab === "approved" && r.status !== "approved") return false;
      if (tab === "rejected" && r.status !== "rejected") return false;
      if (tab === "reported" && !r.reported) return false;
      if (tab === "photos" && !r.photos.length) return false;
      if (!s) return true;
      return (
        r.name.toLocaleLowerCase("tr").includes(s) ||
        r.product.toLocaleLowerCase("tr").includes(s) ||
        r.body.toLocaleLowerCase("tr").includes(s) ||
        r.title.toLocaleLowerCase("tr").includes(s)
      );
    });
  }, [rows, tab, q]);

  async function patch(id: string, body: Record<string, unknown>) {
    setBusy(id);
    setMsg("");
    const r = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy("");
    if (!r.ok) {
      setMsg("İşlem başarısız");
      return;
    }
    load();
  }

  async function sendReply(id: string) {
    const text = reply.trim();
    if (!text) return;
    setBusy(id);
    setMsg("");
    const r = await fetch(`/api/reviews/${encodeURIComponent(id)}/reply`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setBusy("");
    if (!r.ok) {
      setMsg("Cevap kaydedilemedi");
      return;
    }
    setReply("");
    setOpen(null);
    load();
  }

  async function remove(id: string) {
    if (!window.confirm("Yorum silinsin mi?")) return;
    setBusy(id);
    const r = await fetch(`/api/reviews/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
    setBusy("");
    if (!r.ok) {
      setMsg("Silinemedi");
      return;
    }
    load();
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Yorumlar</h1>
          <p className="ps-sub">
            {num(count)} onaylı · ortalama {avg || "—"} · {num(totals.pending)} bekliyor
          </p>
        </div>
      </div>

      <div className="ps-kpis cols-6">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-kpi" + (tab === t.id ? " is-on" : "")} onClick={() => setTab(t.id)}>
            <div className="ps-k">{t.label}</div>
            <div className="ps-kpi-v">{num(totals[t.key])}</div>
            <div className="ps-sub">{t.id === "all" ? `ort. ${avg || "—"}` : t.id === "reported" ? "incelenmeli" : " "}</div>
          </button>
        ))}
      </div>

      <div className="ps-grid-2">
        <article className="ps-card">
          <div className="ps-toolbar">
            <label className="ps-search">
              <Search size={15} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Müşteri, ürün, metin" />
            </label>
          </div>
          <div className="ps-tabs">
            {TABS.map((t) => (
              <button key={t.id} type="button" className={"ps-tab" + (tab === t.id ? " is-on" : "")} onClick={() => setTab(t.id)}>
                {t.label} {totals[t.key] ? <em>{totals[t.key]}</em> : null}
              </button>
            ))}
          </div>
          {msg && <p className="ps-sub is-warn">{msg}</p>}
          {list.length === 0 && <p className="ps-empty">Yorum yok</p>}
          <ul className="ps-rev-list">
            {list.map((r) => (
              <li key={r.id} className={r.reported ? "is-flag" : ""}>
                <div className="ps-rev-top">
                  <div>
                    <strong>{r.name}</strong>
                    <Stars n={r.rating} />
                    <em>{day(r.at)}</em>
                  </div>
                  <div className="ps-rev-flags">
                    <span className={STATUS[r.status].cls}>{STATUS[r.status].label}</span>
                    {r.reported && <span className="ps-pill ps-pill-wait">Şikâyet</span>}
                    {r.photos.length > 0 && <span className="ps-pill ps-pill-prog">Foto</span>}
                  </div>
                </div>
                <Link to={`/ps-admin/urunler/${r.slug}`} className="ps-rev-prod">
                  {r.product}
                </Link>
                {r.title && <p className="ps-rev-title">{r.title}</p>}
                <p className="ps-rev-body">{r.body}</p>
                {r.photos.length > 0 && (
                  <div className="ps-rev-photos">
                    {r.photos.map((src) => (
                      <a key={src} href={src} target="_blank" rel="noreferrer">
                        <img src={src} alt="" />
                      </a>
                    ))}
                  </div>
                )}
                {r.reported && r.reportReason && <p className="ps-rev-reason">Şikâyet: {r.reportReason}</p>}
                {r.reply && (
                  <div className="ps-rev-reply">
                    <em>{r.reply.by} · {day(r.reply.at)}</em>
                    <p>{r.reply.text}</p>
                  </div>
                )}
                <div className="ps-row-act" style={{ justifyContent: "flex-start", marginTop: 10 }}>
                  {r.status !== "approved" && (
                    <button type="button" className="ps-icon-btn" title="Onayla" disabled={busy === r.id} onClick={() => patch(r.id, { status: "approved" })}>
                      <Check size={14} />
                    </button>
                  )}
                  {r.status !== "rejected" && (
                    <button type="button" className="ps-icon-btn" title="Reddet" disabled={busy === r.id} onClick={() => patch(r.id, { status: "rejected" })}>
                      <X size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="ps-btn"
                    style={{ height: 32, padding: "0 12px" }}
                    onClick={() => {
                      setOpen(open === r.id ? null : r.id);
                      setReply(r.reply?.text || "");
                    }}
                  >
                    Cevap
                  </button>
                  {r.reported && (
                    <button type="button" className="ps-btn" style={{ height: 32, padding: "0 12px" }} onClick={() => patch(r.id, { reported: false })}>
                      Şikâyeti kapat
                    </button>
                  )}
                  <button type="button" className="ps-icon-btn is-danger" title="Sil" disabled={busy === r.id} onClick={() => remove(r.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
                {open === r.id && (
                  <div className="ps-note-form">
                    <textarea className="ps-input ps-area" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Müşteriye cevap" />
                    <button type="button" className="ps-btn ps-btn-dark" disabled={busy === r.id} onClick={() => sendReply(r.id)}>
                      Gönder
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </article>

        <article className="ps-card">
          <div className="ps-card-h">
            <h2>Ürün puanları</h2>
            <span className="ps-mini">{num(products.length)} ürün</span>
          </div>
          {products.length === 0 && <p className="ps-empty">Onaylı yorum yok</p>}
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Puan</th>
                  <th>Yorum</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.slug}>
                    <td>
                      <Link to={`/urun/${p.slug}`} target="_blank" rel="noreferrer">{p.product}</Link>
                    </td>
                    <td>
                      <Stars n={Math.round(p.avg)} /> {p.avg}
                    </td>
                    <td className="ps-mono">{p.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </div>
  );
}
