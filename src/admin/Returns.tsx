import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { num, tl, when } from "./format";

type Item = { slug: string; name: string; qty: number; price: number };
type Row = {
  id: string;
  at: string;
  orderId: string;
  status: string;
  reasonLabel: string;
  note: string;
  rejectReason: string;
  items: Item[];
  amount: number;
  cargo: { company: string; tracking: string };
  customer: { name?: string; phone?: string };
  orderStatus: string;
  paid: boolean;
  payment: string;
  history: { at: string; action: string; by: string; to?: string }[];
};

const ST: Record<string, { label: string; cls: string }> = {
  requested: { label: "Talep", cls: "ps-pill ps-pill-wait" },
  review: { label: "İnceleme", cls: "ps-pill ps-pill-prog" },
  approved: { label: "Onaylı", cls: "ps-pill ps-pill-prog" },
  in_transit: { label: "İade kargoda", cls: "ps-pill ps-pill-prog" },
  received: { label: "Teslim alındı", cls: "ps-pill ps-pill-ok" },
  refunded: { label: "İade edildi", cls: "ps-pill ps-pill-ok" },
  rejected: { label: "Red", cls: "ps-pill ps-pill-off" },
  cancelled: { label: "İptal", cls: "ps-pill ps-pill-off" },
};

const ERR: Record<string, string> = {
  missing: "Kayıt yok",
  order: "Sipariş yok",
  status: "Bu adım uygun değil",
  tracking: "Takip no gerekli",
};

export default function Returns() {
  const [rows, setRows] = useState<Row[]>([]);
  const [totals, setTotals] = useState({ all: 0, open: 0, requested: 0, approved: 0, in_transit: 0, refunded: 0, rejected: 0 });
  const [filter, setFilter] = useState("open");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [reject, setReject] = useState<{ id: string; text: string } | null>(null);
  const [track, setTrack] = useState<{ id: string; tracking: string } | null>(null);

  function load() {
    fetch("/api/returns", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setRows(d.returns || []);
        if (d.totals) setTotals({ ...totals, ...d.totals });
      })
      .catch(() => {});
  }

  useEffect(load, []);

  async function act(id: string, action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMsg("");
    const r = await fetch(`/api/returns/${encodeURIComponent(id)}/action`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || "İşlem başarısız");
      return;
    }
    if (d.returns) setRows(d.returns);
    if (d.totals) setTotals({ ...totals, ...d.totals });
    setReject(null);
    setTrack(null);
    setMsg("Kaydedildi");
  }

  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((x) => {
      if (filter === "open" && !["requested", "review", "approved", "in_transit", "received"].includes(x.status)) return false;
      if (filter !== "all" && filter !== "open" && x.status !== filter) return false;
      if (!s) return true;
      const blob = `${x.orderId} ${x.customer?.name || ""} ${x.customer?.phone || ""} ${x.reasonLabel} ${x.cargo?.tracking || ""}`.toLocaleLowerCase("tr");
      return blob.includes(s);
    });
  }, [rows, filter, q]);

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>İade süreci</h1>
          <p className="ps-sub">Siteden gelen talepleri onayla, kargoyu izle, mal gelince iadeyi kapat</p>
        </div>
      </div>

      <div className="ps-kpis" style={{ gridTemplateColumns: "repeat(5, minmax(108px, 1fr))" }}>
        <button type="button" className={"ps-kpi" + (filter === "open" ? " is-on" : "")} onClick={() => setFilter("open")}>
          <div className="ps-k">Açık</div>
          <div className="ps-kpi-v">{num(totals.open)}</div>
        </button>
        <button type="button" className={"ps-kpi" + (filter === "requested" ? " is-on" : "")} onClick={() => setFilter("requested")}>
          <div className="ps-k">Onay bekler</div>
          <div className="ps-kpi-v">{num(totals.requested)}</div>
        </button>
        <button type="button" className={"ps-kpi" + (filter === "in_transit" ? " is-on" : "")} onClick={() => setFilter("in_transit")}>
          <div className="ps-k">Yolda</div>
          <div className="ps-kpi-v">{num(totals.in_transit)}</div>
        </button>
        <button type="button" className={"ps-kpi" + (filter === "refunded" ? " is-on" : "")} onClick={() => setFilter("refunded")}>
          <div className="ps-k">İade edildi</div>
          <div className="ps-kpi-v">{num(totals.refunded)}</div>
        </button>
        <button type="button" className={"ps-kpi" + (filter === "rejected" ? " is-on" : "")} onClick={() => setFilter("rejected")}>
          <div className="ps-k">Red</div>
          <div className="ps-kpi-v">{num(totals.rejected)}</div>
        </button>
      </div>

      <article className="ps-card">
        <div className="ps-toolbar">
          <div className="ps-tabs" style={{ margin: 0 }}>
            {[
              { id: "open", label: "Açık" },
              { id: "all", label: "Hepsi" },
              { id: "approved", label: "Onaylı" },
              { id: "in_transit", label: "Kargoda" },
            ].map((x) => (
              <button key={x.id} type="button" className={"ps-tab" + (filter === x.id ? " is-on" : "")} onClick={() => setFilter(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <label className="ps-search">
            <input className="ps-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sipariş, müşteri, takip" />
          </label>
        </div>
        {msg && <p className="ps-sub" style={{ marginBottom: 8 }}>{msg}</p>}
        {!list.length ? (
          <p className="ps-empty">Bu filtrede iade talebi yok</p>
        ) : (
          <ul className="ps-ret-flow">
            {list.map((r) => (
              <li key={r.id}>
                <div className="ps-ret-top">
                  <div>
                    <strong>
                      <RotateCcw size={14} /> #{r.orderId}
                    </strong>
                    <Link to={`/ps-admin/siparisler/${r.orderId}`} className="ps-more" style={{ marginTop: 0 }}>Sipariş</Link>
                    <em>{when(r.at)} · {r.customer?.name || "—"} · {r.reasonLabel}</em>
                  </div>
                  <span className={ST[r.status]?.cls || "ps-pill"}>{ST[r.status]?.label || r.status}</span>
                </div>
                <p className="ps-sub">
                  {r.items.map((i) => `${i.qty}× ${i.name}`).join(", ")} · {tl(r.amount)}
                  {r.note ? ` · ${r.note}` : ""}
                </p>
                {r.cargo?.tracking && <p className="ps-sub">İade kargo {r.cargo.company} {r.cargo.tracking}</p>}
                {r.rejectReason && <p className="ps-sub is-warn">{r.rejectReason}</p>}
                <div className="ps-quick">
                  {["requested", "review"].includes(r.status) && (
                    <>
                      <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => act(r.id, "approve")}>Onayla</button>
                      <button type="button" className="ps-btn" disabled={busy} onClick={() => setReject({ id: r.id, text: "" })}>Reddet</button>
                    </>
                  )}
                  {r.status === "approved" && (
                    <>
                      <button type="button" className="ps-btn" disabled={busy} onClick={() => setTrack({ id: r.id, tracking: r.cargo?.tracking || "" })}>Kargo no</button>
                      <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => act(r.id, "receive")}>Teslim alındı</button>
                    </>
                  )}
                  {r.status === "in_transit" && (
                    <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => act(r.id, "receive")}>Teslim alındı · iadeyi kapat</button>
                  )}
                  {["requested", "review", "approved"].includes(r.status) && (
                    <button type="button" className="ps-btn" disabled={busy} onClick={() => act(r.id, "cancel")}>Talebi iptal</button>
                  )}
                </div>
                {reject?.id === r.id && (
                  <div className="ps-note-form" style={{ marginTop: 10 }}>
                    <input className="ps-input" value={reject.text} onChange={(e) => setReject({ ...reject, text: e.target.value })} placeholder="Red gerekçesi" />
                    <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => act(r.id, "reject", { rejectReason: reject.text })}>Gönder</button>
                  </div>
                )}
                {track?.id === r.id && (
                  <div className="ps-note-form" style={{ marginTop: 10 }}>
                    <input className="ps-input" value={track.tracking} onChange={(e) => setTrack({ ...track, tracking: e.target.value })} placeholder="İade takip no" />
                    <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => act(r.id, "ship", { tracking: track.tracking })}>Kaydet</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}
