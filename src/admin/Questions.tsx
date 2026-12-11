import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Search, Trash2 } from "lucide-react";
import { day, num, when } from "./format";

type Reply = { text: string; at: string; by: string } | null;
type Row = {
  id: string;
  kind: "product" | "site";
  slug: string;
  product: string;
  firstName: string;
  lastName: string;
  name: string;
  phone: string;
  phonePretty?: string;
  body: string;
  at: string;
  status: "new" | "answered" | "closed";
  reply: Reply;
};
type Tab = "all" | "new" | "product" | "site" | "answered";
type Totals = { all: number; news: number; answered: number; closed: number; product: number; site: number };

const TABS: { id: Tab; label: string; key: keyof Totals }[] = [
  { id: "all", label: "Tümü", key: "all" },
  { id: "new", label: "Yeni soru", key: "news" },
  { id: "product", label: "Ürün soruları", key: "product" },
  { id: "site", label: "Genel", key: "site" },
  { id: "answered", label: "Cevaplanan", key: "answered" },
];

const ST: Record<Row["status"], { label: string; cls: string }> = {
  new: { label: "Yeni soru", cls: "ps-pill ps-pill-wait" },
  answered: { label: "Cevaplandı", cls: "ps-pill ps-pill-ok" },
  closed: { label: "Kapalı", cls: "ps-pill ps-pill-off" },
};

const emptyTot: Totals = { all: 0, news: 0, answered: 0, closed: 0, product: 0, site: 0 };

export default function Questions() {
  const [rows, setRows] = useState<Row[]>([]);
  const [totals, setTotals] = useState<Totals>(emptyTot);
  const [tab, setTab] = useState<Tab>("new");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  function load() {
    fetch("/api/questions/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setRows(d.questions || []);
        setTotals({ ...emptyTot, ...(d.totals || {}) });
      })
      .catch(() => {});
  }

  useEffect(load, []);

  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((r) => {
      if (tab === "new" && r.status !== "new") return false;
      if (tab === "product" && r.kind !== "product") return false;
      if (tab === "site" && r.kind !== "site") return false;
      if (tab === "answered" && r.status !== "answered") return false;
      if (!s) return true;
      const phone = (r.phonePretty || r.phone || "").replace(/\s/g, "");
      return (
        r.name.toLocaleLowerCase("tr").includes(s) ||
        (r.product || "").toLocaleLowerCase("tr").includes(s) ||
        r.body.toLocaleLowerCase("tr").includes(s) ||
        phone.includes(s.replace(/\s/g, ""))
      );
    });
  }, [rows, tab, q]);

  async function sendReply(id: string) {
    const text = reply.trim();
    if (!text) return;
    setBusy(id);
    setMsg("");
    const r = await fetch(`/api/questions/${encodeURIComponent(id)}/reply`, {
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

  async function patch(id: string, body: Record<string, unknown>) {
    setBusy(id);
    const r = await fetch(`/api/questions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy("");
    if (!r.ok) {
      setMsg("İşlem olmadı");
      return;
    }
    load();
  }

  async function remove(id: string) {
    if (!window.confirm("Soru silinsin mi?")) return;
    setBusy(id);
    const r = await fetch(`/api/questions/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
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
          <h1>Ürün soruları</h1>
          <p className="ps-sub">Ürün ve siteden gelen sorular tek kutuda. Cevap üründe yayınlanır.</p>
        </div>
      </div>

      <div className="ps-kpis cols-6">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-kpi" + (tab === t.id ? " is-on" : "")} onClick={() => setTab(t.id)}>
            <div className="ps-k">{t.label}</div>
            <div className="ps-kpi-v">{num(totals[t.key])}</div>
          </button>
        ))}
        <div className="ps-kpi">
          <div className="ps-k">Kapalı</div>
          <div className="ps-kpi-v">{num(totals.closed)}</div>
        </div>
      </div>

      <article className="ps-card">
        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Müşteri sorularında ara…" />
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
        {!list.length && (
          <p className="ps-empty">
            <MessageCircle size={16} style={{ marginRight: 6, verticalAlign: "-3px" }} />
            Soru yok
          </p>
        )}
        <ul className="ps-rev-list">
          {list.map((r) => (
            <li key={r.id}>
              <div className="ps-rev-top">
                <div>
                  <strong>{r.name}</strong>
                  <em>{when(r.at)}</em>
                </div>
                <div className="ps-rev-flags">
                  <span className={ST[r.status].cls}>{ST[r.status].label}</span>
                  <span className="ps-pill ps-pill-prog">{r.kind === "product" ? "Ürün" : "Genel"}</span>
                </div>
              </div>
              {r.kind === "product" && r.slug ? (
                <Link to={`/ps-admin/urunler/${r.slug}`} className="ps-rev-prod">
                  {r.product || r.slug}
                </Link>
              ) : (
                <p className="ps-rev-prod">Site sorusu</p>
              )}
              <p className="ps-sub">{r.phonePretty || r.phone}</p>
              <p className="ps-rev-body">{r.body}</p>
              {r.reply && (
                <div className="ps-rev-reply">
                  <em>{r.reply.by} · {day(r.reply.at)}</em>
                  <p>{r.reply.text}</p>
                </div>
              )}
              <div className="ps-row-act" style={{ justifyContent: "flex-start", marginTop: 10 }}>
                <button
                  type="button"
                  className="ps-btn ps-btn-dark"
                  style={{ height: 32, padding: "0 12px" }}
                  onClick={() => {
                    setOpen(open === r.id ? null : r.id);
                    setReply(r.reply?.text || "");
                  }}
                >
                  Cevapla
                </button>
                {r.status !== "closed" && (
                  <button type="button" className="ps-btn" style={{ height: 32, padding: "0 12px" }} disabled={busy === r.id} onClick={() => patch(r.id, { status: "closed" })}>
                    Kapat
                  </button>
                )}
                {r.status === "closed" && (
                  <button type="button" className="ps-btn" style={{ height: 32, padding: "0 12px" }} disabled={busy === r.id} onClick={() => patch(r.id, { status: "new" })}>
                    Yeniden aç
                  </button>
                )}
                <button type="button" className="ps-icon-btn is-danger" title="Sil" disabled={busy === r.id} onClick={() => remove(r.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
              {open === r.id && (
                <div className="ps-note-form">
                  <textarea className="ps-input ps-area" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Müşteriye cevap — üründe yayınlanır" />
                  <button type="button" className="ps-btn ps-btn-dark" disabled={busy === r.id} onClick={() => sendReply(r.id)}>
                    Gönder
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}
