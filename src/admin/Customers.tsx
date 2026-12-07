import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Star } from "lucide-react";
import { day, num, tl } from "./format";
import { emptyCustomer, phoneFmt, SEGMENTS, type Customer } from "./customerTypes";

export default function Customers() {
  const nav = useNavigate();
  const [rows, setRows] = useState<Customer[]>([]);
  const [q, setQ] = useState("");
  const [seg, setSeg] = useState("all");
  const [flag, setFlag] = useState("all");
  const [form, setForm] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function load() {
    fetch("/api/customers", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setRows(d.customers || []))
      .catch(() => {});
  }

  useEffect(load, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((c) => {
      if (seg !== "all" && c.segment !== seg) return false;
      if (flag === "vip" && !c.vip) return false;
      if (flag === "off" && c.active) return false;
      if (flag === "on" && !c.active) return false;
      if (!s) return true;
      return (
        c.name.toLocaleLowerCase("tr").includes(s) ||
        c.email.includes(s) ||
        c.phone.includes(s.replace(/\s/g, ""))
      );
    });
  }, [rows, q, seg, flag]);

  async function create() {
    if (!form) return;
    if (!form.firstName.trim() && !form.name.trim()) {
      setMsg("Ad gerekli");
      return;
    }
    setBusy(true);
    setMsg("");
    const body = {
      ...form,
      name: form.name || `${form.firstName} ${form.lastName}`.trim(),
    };
    const r = await fetch("/api/customers", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!r.ok) {
      setMsg("Kayıt başarısız");
      return;
    }
    setForm(null);
    load();
  }

  const vipN = rows.filter((c) => c.vip).length;
  const spent = rows.reduce((s, c) => s + c.spent, 0);

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Müşteriler</h1>
          <p className="ps-sub">
            {num(rows.length)} kayıt · {vipN} VIP · {tl(spent)} harcama
          </p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn ps-btn-dark" onClick={() => setForm(emptyCustomer())}>
            <Plus size={15} /> Yeni müşteri
          </button>
        </div>
      </div>

      {form && (
        <article className="ps-card" style={{ marginBottom: 14 }}>
          <h2>Yeni müşteri</h2>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Ad</label>
              <input className="ps-input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </div>
            <div>
              <label className="ps-lab">Soyad</label>
              <input className="ps-input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">E-posta</label>
              <input className="ps-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="ps-lab">Telefon</label>
              <input className="ps-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <label className="ps-lab">Segment</label>
          <select className="ps-select" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })}>
            {Object.entries(SEGMENTS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          {msg && <p className="ps-sub is-warn" style={{ marginTop: 8 }}>{msg}</p>}
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn" onClick={() => setForm(null)}>Vazgeç</button>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={create}>
              Kaydet
            </button>
          </div>
        </article>
      )}

      <article className="ps-card">
        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ad, e-posta, telefon" />
          </label>
          <div className="ps-filters">
            <select value={seg} onChange={(e) => setSeg(e.target.value)}>
              <option value="all">Segment</option>
              {Object.entries(SEGMENTS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select value={flag} onChange={(e) => setFlag(e.target.value)}>
              <option value="all">Durum</option>
              <option value="on">Aktif</option>
              <option value="off">Pasif</option>
              <option value="vip">VIP</option>
            </select>
          </div>
        </div>

        <div className="ps-table-wrap">
          <table className="ps-table ps-table-click">
            <thead>
              <tr>
                <th>Müşteri</th>
                <th>Telefon</th>
                <th>Sipariş</th>
                <th>Harcama</th>
                <th>Segment</th>
                <th>Son sipariş</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} onClick={() => nav(`/ps-admin/musteriler/${c.id}`)}>
                  <td>
                    <div className="ps-prod">
                      <span className="ps-cust-av">{(c.name || "?").charAt(0)}</span>
                      <span>
                        {c.name}
                        {c.vip && <Star size={12} className="ps-star" fill="#111" />}
                        <em>{c.email || "—"}</em>
                      </span>
                    </div>
                  </td>
                  <td>{phoneFmt(c.phone)}</td>
                  <td>{num(c.orders)}</td>
                  <td>{tl(c.spent)}</td>
                  <td>
                    <span className="ps-pill ps-pill-off">{SEGMENTS[c.segment] || c.segment || "—"}</span>
                  </td>
                  <td className="ps-mute">{c.lastOrderAt ? day(c.lastOrderAt) : "—"}</td>
                  <td>
                    <span className={c.active ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-off"}>
                      {c.active ? "Aktif" : "Pasif"}
                    </span>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="ps-empty">Müşteri yok</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
