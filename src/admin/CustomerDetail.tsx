import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus, Star, Trash2 } from "lucide-react";
import { day, num, STATUS, tl } from "./format";
import { phoneFmt, SEGMENTS, type CustAddr, type Customer } from "./customerTypes";

export default function CustomerDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [c, setC] = useState<Customer | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [note, setNote] = useState("");

  function load() {
    fetch(`/api/customers/${id}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setC)
      .catch(() => setErr("Müşteri bulunamadı"));
  }

  useEffect(load, [id]);

  async function patch(body: Record<string, unknown>) {
    if (!id) return;
    setBusy(true);
    setMsg("");
    const r = await fetch(`/api/customers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("Kaydedilemedi");
      return;
    }
    setC(d);
    setMsg("Kaydedildi");
  }

  function setAddr(i: number, next: CustAddr) {
    if (!c) return;
    const addresses = [...(c.addresses || [])];
    addresses[i] = next;
    setC({ ...c, addresses });
  }

  if (err) {
    return (
      <div className="ps-page">
        <p className="ps-sub is-warn">{err}</p>
        <Link to="/ps-admin/musteriler" className="ps-more">← Müşteriler</Link>
      </div>
    );
  }

  if (!c) return <div className="ps-page" />;

  const st = (s: string) => STATUS[s] || STATUS.pending;

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <Link to="/ps-admin/musteriler" className="ps-sub">← Müşteriler</Link>
          <h1>
            {c.name} {c.vip && <Star size={16} fill="#111" style={{ verticalAlign: "middle" }} />}
          </h1>
          <p className="ps-sub">{c.email || "—"} · {phoneFmt(c.phone)}</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className={"ps-btn" + (c.vip ? " ps-btn-dark" : "")} disabled={busy} onClick={() => patch({ vip: !c.vip })}>
            <Star size={14} /> {c.vip ? "VIP" : "VIP yap"}
          </button>
          <button type="button" className="ps-btn" disabled={busy} onClick={() => patch({ active: !c.active })}>
            {c.active ? "Pasifleştir" : "Aktifleştir"}
          </button>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <div className="ps-kpis" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="ps-kpi">
          <div className="ps-k">Sipariş</div>
          <div className="ps-kpi-v">{num(c.orders)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Toplam harcama</div>
          <div className="ps-kpi-v">{tl(c.spent)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Ürün çeşidi</div>
          <div className="ps-kpi-v">{num(c.products?.length || 0)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Durum</div>
          <div className="ps-kpi-v" style={{ fontSize: "1rem" }}>{c.active ? "Aktif" : "Pasif"}</div>
        </div>
      </div>

      <div className="ps-editor">
        <div className="ps-editor-main">
          <article className="ps-card">
            <h2>Profil</h2>
            <div className="ps-split">
              <div>
                <label className="ps-lab">Ad</label>
                <input className="ps-input" value={c.firstName} onChange={(e) => setC({ ...c, firstName: e.target.value })} />
              </div>
              <div>
                <label className="ps-lab">Soyad</label>
                <input className="ps-input" value={c.lastName} onChange={(e) => setC({ ...c, lastName: e.target.value })} />
              </div>
            </div>
            <div className="ps-split">
              <div>
                <label className="ps-lab">E-posta</label>
                <input className="ps-input" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} />
              </div>
              <div>
                <label className="ps-lab">Telefon</label>
                <input className="ps-input" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
              </div>
            </div>
            <label className="ps-lab">Segment</label>
            <select className="ps-select" value={c.segment} onChange={(e) => setC({ ...c, segment: e.target.value })}>
              {Object.entries(SEGMENTS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <button
              type="button"
              className="ps-btn ps-btn-dark"
              style={{ marginTop: 14 }}
              disabled={busy}
              onClick={() =>
                patch({
                  firstName: c.firstName,
                  lastName: c.lastName,
                  email: c.email,
                  phone: c.phone,
                  segment: c.segment,
                })
              }
            >
              Profili kaydet
            </button>
          </article>

          <article className="ps-card">
            <h2>Kayıtlı adresler</h2>
            {(c.addresses || []).map((a, i) => (
              <div key={a.id || i} className="ps-addr-card">
                <div className="ps-split">
                  <div>
                    <label className="ps-lab">Etiket</label>
                    <input className="ps-input" value={a.label} onChange={(e) => setAddr(i, { ...a, label: e.target.value })} />
                  </div>
                  <div>
                    <label className="ps-lab">Posta kodu</label>
                    <input className="ps-input" value={a.zip} onChange={(e) => setAddr(i, { ...a, zip: e.target.value })} />
                  </div>
                </div>
                <label className="ps-lab">Adres</label>
                <input className="ps-input" value={a.line} onChange={(e) => setAddr(i, { ...a, line: e.target.value })} />
                <label className="ps-lab">Şehir</label>
                <input className="ps-input" value={a.city} onChange={(e) => setAddr(i, { ...a, city: e.target.value })} />
                <button
                  type="button"
                  className="ps-icon-btn is-danger"
                  style={{ marginTop: 8 }}
                  onClick={() => setC({ ...c, addresses: c.addresses.filter((_, j) => j !== i) })}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="ps-btn"
              onClick={() =>
                setC({
                  ...c,
                  addresses: [...(c.addresses || []), { id: `adr-${Date.now()}`, label: "Adres", line: "", city: "", zip: "" }],
                })
              }
            >
              <Plus size={14} /> Adres ekle
            </button>
            <button type="button" className="ps-btn ps-btn-dark" style={{ marginLeft: 8 }} disabled={busy} onClick={() => patch({ addresses: c.addresses })}>
              Adresleri kaydet
            </button>
          </article>

          <article className="ps-card">
            <h2>Sipariş geçmişi</h2>
            <div className="ps-table-wrap">
              <table className="ps-table ps-table-click">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Tarih</th>
                    <th>Ürün</th>
                    <th>Tutar</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {(c.history || []).map((o) => (
                    <tr key={o.id} onClick={() => nav(`/ps-admin/siparisler/${o.id}`)}>
                      <td className="ps-mono">#{o.id}</td>
                      <td>{day(o.createdAt)}</td>
                      <td>{(o.items || []).map((i) => `${i.qty}× ${i.name}`).join(", ") || "—"}</td>
                      <td>{tl(o.total)}</td>
                      <td><span className={st(o.status).cls}>{st(o.status).label}</span></td>
                    </tr>
                  ))}
                  {!(c.history || []).length && (
                    <tr><td colSpan={5} className="ps-empty">Sipariş yok</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <aside className="ps-editor-side">
          <article className="ps-card">
            <h2>Satın alınan ürünler</h2>
            <ul className="ps-stock">
              {(c.products || []).map((p) => (
                <li key={p.slug}>
                  {p.image ? <img src={p.image} alt="" /> : <span className="ps-thumb-empty" />}
                  <span>
                    {p.name}
                    <em style={{ color: "#8b9299", fontStyle: "normal", fontWeight: 400 }}>
                      {p.qty} adet
                    </em>
                  </span>
                  <b>{tl(p.spent)}</b>
                </li>
              ))}
              {!(c.products || []).length && <li className="ps-empty">Ürün yok</li>}
            </ul>
          </article>

          <article className="ps-card">
            <h2>Müşteri notları</h2>
            <ul className="ps-notes">
              {(c.notes || []).length === 0 && <li className="ps-empty">Not yok</li>}
              {(c.notes || []).map((n, i) => (
                <li key={i}>
                  <span>{n.text}</span>
                  <em>{n.by} · {day(n.at)}</em>
                </li>
              ))}
            </ul>
            <form
              className="ps-note-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                patch({ note: note.trim() }).then(() => setNote(""));
              }}
            >
              <input className="ps-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Not ekle…" />
              <button type="submit" className="ps-btn ps-btn-dark" disabled={busy}>Ekle</button>
            </form>
          </article>
        </aside>
      </div>
    </div>
  );
}
