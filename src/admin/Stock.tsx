import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Plus, Search, Trash2 } from "lucide-react";
import { num, tl, when } from "./format";

type Wh = { id: string; name: string; city: string; address: string; active: boolean };
type Sup = { id: string; name: string; phone: string; email: string; city: string; note: string };
type Item = {
  slug: string;
  name: string;
  sku: string;
  image: string;
  price: number;
  low: number;
  stock: number;
  alert: boolean;
  cost: number;
  mode: "in_stock" | "out" | "preorder";
  supplierId: string;
  supplier: string;
  byWh: Record<string, number>;
};
type Move = {
  id: string;
  at: string;
  type: string;
  slug: string;
  qty: number;
  from: string;
  to: string;
  note: string;
  ref: string;
  cost: number;
};
type Count = {
  id: string;
  at: string;
  warehouseId: string;
  status: "open" | "done";
  closedAt?: string;
  lines: { slug: string; expected: number; counted: number }[];
};

type Tab = "stok" | "hareket" | "depo" | "tedarik" | "sayim";

const MOVE_L: Record<string, string> = {
  in: "Giriş",
  out: "Çıkış",
  transfer: "Transfer",
  sale: "Satış",
  return: "İade",
  adjust: "Düzeltme",
  count: "Sayım",
};
const ERR: Record<string, string> = {
  type: "İşlem türü geçersiz",
  product: "Ürün bulunamadı",
  qty: "Miktar gerekli",
  warehouse: "Depo seçin",
  stock: "Yetersiz stok",
  same: "Kaynak ve hedef depo farklı olmalı",
  name: "Ad gerekli",
  last: "Son depo silinemez",
  missing: "Kayıt yok",
  done: "Sayım kapanmış",
};

const emptyWh = (): Wh => ({ id: "", name: "", city: "", address: "", active: true });
const emptySup = (): Sup => ({ id: "", name: "", phone: "", email: "", city: "", note: "" });

export default function Stock() {
  const [tab, setTab] = useState<Tab>("stok");
  const [whs, setWhs] = useState<Wh[]>([]);
  const [sups, setSups] = useState<Sup[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [counts, setCounts] = useState<Count[]>([]);
  const [totals, setTotals] = useState({ products: 0, units: 0, alerts: 0, out: 0, preorder: 0, value: 0 });
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [move, setMove] = useState<{ type: string; slug: string } | null>(null);
  const [qty, setQty] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [cost, setCost] = useState(0);
  const [whForm, setWhForm] = useState<Wh | null>(null);
  const [supForm, setSupForm] = useState<Sup | null>(null);
  const [countWh, setCountWh] = useState("");
  const [openCount, setOpenCount] = useState<Count | null>(null);

  function load() {
    fetch("/api/stock", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setWhs(d.warehouses || []);
        setSups(d.suppliers || []);
        setItems(d.items || []);
        setMoves(d.moves || []);
        setCounts(d.counts || []);
        setTotals(d.totals || totals);
        if (!countWh && d.warehouses?.[0]) setCountWh(d.warehouses[0].id);
      })
      .catch(() => {});
  }

  useEffect(load, []);

  const names = useMemo(() => Object.fromEntries(items.map((i) => [i.slug, i.name])), [items]);
  const whName = (id: string) => whs.find((w) => w.id === id)?.name || id || "—";

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return items.filter((i) => {
      if (filter === "alert" && !i.alert) return false;
      if (filter === "out" && i.mode !== "out" && i.stock > 0) return false;
      if (filter === "preorder" && i.mode !== "preorder") return false;
      if (!s) return true;
      return i.name.toLocaleLowerCase("tr").includes(s) || i.sku.toLowerCase().includes(s) || i.slug.includes(s);
    });
  }, [items, q, filter]);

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
      setMsg(ERR[d.error] || "İşlem başarısız");
      return false;
    }
    load();
    return true;
  }

  function openMove(type: string, slug: string) {
    const it = items.find((i) => i.slug === slug);
    setMove({ type, slug });
    setQty(1);
    setFrom(whs[0]?.id || "");
    setTo(whs[1]?.id || whs[0]?.id || "");
    setNote("");
    setCost(it?.cost || 0);
    setMsg("");
    setTab("stok");
  }

  async function saveMove() {
    if (!move) return;
    const body: Record<string, unknown> = { type: move.type, slug: move.slug, qty, note, cost };
    if (move.type === "in") body.to = to || from;
    if (move.type === "out") body.from = from;
    if (move.type === "transfer") {
      body.from = from;
      body.to = to;
    }
    const ok = await post("/api/stock/move", "POST", body);
    if (ok) setMove(null);
  }

  async function setMode(slug: string, mode: Item["mode"]) {
    await post(`/api/stock/item/${encodeURIComponent(slug)}`, "PATCH", { mode });
  }

  async function setItemCost(slug: string, value: number) {
    await post(`/api/stock/item/${encodeURIComponent(slug)}`, "PATCH", { cost: value });
  }

  async function saveWh() {
    if (!whForm) return;
    const ok = await post("/api/stock/warehouse", "PUT", { ...whForm, oldId: whForm.id });
    if (ok) setWhForm(null);
  }

  async function saveSup() {
    if (!supForm) return;
    const ok = await post("/api/stock/supplier", "PUT", { ...supForm, oldId: supForm.id });
    if (ok) setSupForm(null);
  }

  async function beginCount() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/stock/count", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ warehouseId: countWh }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || "İşlem başarısız");
      return;
    }
    setOpenCount(d.count);
    load();
  }

  async function closeCount() {
    if (!openCount) return;
    const ok = await post(`/api/stock/count/${encodeURIComponent(openCount.id)}`, "PATCH", { lines: openCount.lines });
    if (ok) setOpenCount(null);
  }

  const TABS: { id: Tab; label: string }[] = [
    { id: "stok", label: "Stok" },
    { id: "hareket", label: "Hareketler" },
    { id: "depo", label: "Depolar" },
    { id: "tedarik", label: "Tedarikçiler" },
    { id: "sayim", label: "Sayım" },
  ];

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Stok ve depo</h1>
          <p className="ps-sub">
            {num(totals.products)} ürün · {num(totals.units)} adet · {tl(totals.value)} maliyet
          </p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn" onClick={() => items[0] && openMove("in", items[0].slug)}>
            <Plus size={15} /> Stok gir
          </button>
          <button type="button" className="ps-btn" onClick={() => items[0] && openMove("transfer", items[0].slug)}>
            <ArrowLeftRight size={15} /> Transfer
          </button>
        </div>
      </div>

      <div className="ps-kpis" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
        <div className="ps-kpi">
          <div className="ps-k">Kritik</div>
          <div className="ps-kpi-v">{num(totals.alerts)}</div>
          <div className={"ps-sub" + (totals.alerts ? " is-warn" : "")}>eşik altı</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Stokta yok</div>
          <div className="ps-kpi-v">{num(totals.out)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Ön sipariş</div>
          <div className="ps-kpi-v">{num(totals.preorder)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Depo</div>
          <div className="ps-kpi-v">{num(whs.length)}</div>
        </div>
        <div className="ps-kpi">
          <div className="ps-k">Tedarikçi</div>
          <div className="ps-kpi-v">{num(sups.length)}</div>
        </div>
      </div>

      <div className="ps-tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-tab" + (tab === t.id ? " is-on" : "")} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {msg && <p className="ps-sub is-warn" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "stok" && (
        <>
          {move && (
            <article className="ps-card" style={{ marginBottom: 16 }}>
              <h2>{MOVE_L[move.type] || move.type}</h2>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Ürün</label>
                  <select className="ps-select" value={move.slug} onChange={(e) => setMove({ ...move, slug: e.target.value })}>
                    {items.map((i) => (
                      <option key={i.slug} value={i.slug}>{i.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="ps-lab">Miktar</label>
                  <input className="ps-input" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                </div>
              </div>
              <div className="ps-split">
                {move.type !== "in" && (
                  <div>
                    <label className="ps-lab">{move.type === "transfer" ? "Kaynak depo" : "Depo"}</label>
                    <select className="ps-select" value={from} onChange={(e) => setFrom(e.target.value)}>
                      {whs.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                {move.type !== "out" && (
                  <div>
                    <label className="ps-lab">{move.type === "transfer" ? "Hedef depo" : "Depo"}</label>
                    <select className="ps-select" value={to} onChange={(e) => setTo(e.target.value)}>
                      {whs.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Birim maliyet (₺)</label>
                  <input className="ps-input" type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} />
                </div>
                <div>
                  <label className="ps-lab">Not</label>
                  <input className="ps-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="İrsaliye, sebep…" />
                </div>
              </div>
              <div className="ps-head-actions" style={{ marginTop: 14 }}>
                <button type="button" className="ps-btn" onClick={() => setMove(null)}>Vazgeç</button>
                <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveMove}>
                  {busy ? "Kaydediliyor…" : "Uygula"}
                </button>
              </div>
            </article>
          )}

          <article className="ps-card">
            <div className="ps-toolbar">
              <label className="ps-search">
                <Search size={15} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün, SKU" />
              </label>
              <div className="ps-filters">
                <select className="ps-select" style={{ marginTop: 0, width: "auto" }} value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">Tümü</option>
                  <option value="alert">Kritik stok</option>
                  <option value="out">Stokta yok</option>
                  <option value="preorder">Ön sipariş</option>
                </select>
              </div>
            </div>
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    {whs.map((w) => (
                      <th key={w.id}>{w.name}</th>
                    ))}
                    <th>Toplam</th>
                    <th>Maliyet</th>
                    <th>Durum</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((i) => (
                    <tr key={i.slug}>
                      <td>
                        <div className="ps-prod">
                          {i.image ? <img src={i.image} alt="" /> : <span className="ps-thumb-empty" />}
                          <span>
                            {i.name}
                            <em>
                              {i.sku || i.slug}
                              {i.alert ? " · kritik" : ""}
                            </em>
                          </span>
                        </div>
                      </td>
                      {whs.map((w) => (
                        <td key={w.id} className="ps-mono">{i.byWh?.[w.id] || 0}</td>
                      ))}
                      <td>
                        <span className={i.alert ? "ps-sub is-warn" : ""}>{i.stock}</span>
                      </td>
                      <td>
                        <input
                          className="ps-input"
                          style={{ width: 88, padding: "6px 10px" }}
                          type="number"
                          defaultValue={i.cost}
                          onBlur={(e) => {
                            const n = Number(e.target.value);
                            if (n !== i.cost) setItemCost(i.slug, n);
                          }}
                        />
                      </td>
                      <td>
                        <select
                          className="ps-select"
                          style={{ marginTop: 0, width: "auto" }}
                          value={i.mode}
                          onChange={(e) => setMode(i.slug, e.target.value as Item["mode"])}
                        >
                          <option value="in_stock">Stokta</option>
                          <option value="out">Stokta yok</option>
                          <option value="preorder">Ön sipariş</option>
                        </select>
                      </td>
                      <td>
                        <div className="ps-row-act">
                          <button type="button" className="ps-icon-btn" title="Giriş" onClick={() => openMove("in", i.slug)}>+</button>
                          <button type="button" className="ps-icon-btn" title="Çıkış" onClick={() => openMove("out", i.slug)}>−</button>
                          <button type="button" className="ps-icon-btn" title="Transfer" onClick={() => openMove("transfer", i.slug)}>
                            <ArrowLeftRight size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!filtered.length && (
                    <tr>
                      <td colSpan={whs.length + 5} className="ps-empty">Kayıt yok</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </>
      )}

      {tab === "hareket" && (
        <article className="ps-card">
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Tür</th>
                  <th>Ürün</th>
                  <th>Adet</th>
                  <th>Kaynak</th>
                  <th>Hedef</th>
                  <th>Not</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((m) => (
                  <tr key={m.id}>
                    <td className="ps-mono">{when(m.at)}</td>
                    <td>
                      <span className={"ps-pill " + (m.type === "sale" ? "ps-pill-ok" : m.type === "out" ? "ps-pill-wait" : "ps-pill-off")}>
                        {MOVE_L[m.type] || m.type}
                      </span>
                    </td>
                    <td>{names[m.slug] || m.slug}</td>
                    <td className="ps-mono">{m.qty}</td>
                    <td>{whName(m.from)}</td>
                    <td>{whName(m.to)}</td>
                    <td className="ps-sub">{m.note}{m.ref ? ` · ${m.ref}` : ""}</td>
                  </tr>
                ))}
                {!moves.length && (
                  <tr>
                    <td colSpan={7} className="ps-empty">Hareket yok</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {tab === "depo" && (
        <>
          {whForm && (
            <article className="ps-card" style={{ marginBottom: 16 }}>
              <h2>{whForm.id ? "Depo düzenle" : "Yeni depo"}</h2>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Ad</label>
                  <input className="ps-input" value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="ps-lab">Şehir</label>
                  <input className="ps-input" value={whForm.city} onChange={(e) => setWhForm({ ...whForm, city: e.target.value })} />
                </div>
              </div>
              <label className="ps-lab">Adres</label>
              <input className="ps-input" value={whForm.address} onChange={(e) => setWhForm({ ...whForm, address: e.target.value })} />
              <label className="ps-check" style={{ marginTop: 12 }}>
                <input type="checkbox" checked={whForm.active} onChange={(e) => setWhForm({ ...whForm, active: e.target.checked })} />
                Aktif
              </label>
              <div className="ps-head-actions" style={{ marginTop: 14 }}>
                <button type="button" className="ps-btn" onClick={() => setWhForm(null)}>Vazgeç</button>
                <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveWh}>Kaydet</button>
              </div>
            </article>
          )}
          <div className="ps-head-actions" style={{ marginBottom: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" onClick={() => setWhForm(emptyWh())}>
              <Plus size={15} /> Yeni depo
            </button>
          </div>
          <div className="ps-coup-grid">
            {whs.map((w) => (
              <article key={w.id} className={"ps-coup" + (w.active ? "" : " is-off")}>
                <div className="ps-coup-top">
                  <strong>{w.name}</strong>
                  <span className={w.active ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-off"}>{w.active ? "Aktif" : "Kapalı"}</span>
                </div>
                <p className="ps-sub">{[w.city, w.address].filter(Boolean).join(" · ") || "—"}</p>
                <p className="ps-sub">{num(items.reduce((s, i) => s + (i.byWh?.[w.id] || 0), 0))} adet</p>
                <div className="ps-coup-act">
                  <button type="button" className="ps-btn" onClick={() => setWhForm({ ...w })}>Düzenle</button>
                  <button
                    type="button"
                    className="ps-icon-btn is-danger"
                    onClick={async () => {
                      if (!confirm("Depo silinsin mi?")) return;
                      await post(`/api/stock/warehouse/${encodeURIComponent(w.id)}`, "DELETE");
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "tedarik" && (
        <>
          {supForm && (
            <article className="ps-card" style={{ marginBottom: 16 }}>
              <h2>{supForm.id ? "Tedarikçi düzenle" : "Yeni tedarikçi"}</h2>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Ad</label>
                  <input className="ps-input" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="ps-lab">Şehir</label>
                  <input className="ps-input" value={supForm.city} onChange={(e) => setSupForm({ ...supForm, city: e.target.value })} />
                </div>
              </div>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Telefon</label>
                  <input className="ps-input" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} />
                </div>
                <div>
                  <label className="ps-lab">E-posta</label>
                  <input className="ps-input" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} />
                </div>
              </div>
              <label className="ps-lab">Not</label>
              <input className="ps-input" value={supForm.note} onChange={(e) => setSupForm({ ...supForm, note: e.target.value })} />
              <div className="ps-head-actions" style={{ marginTop: 14 }}>
                <button type="button" className="ps-btn" onClick={() => setSupForm(null)}>Vazgeç</button>
                <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveSup}>Kaydet</button>
              </div>
            </article>
          )}
          <div className="ps-head-actions" style={{ marginBottom: 14 }}>
            <button type="button" className="ps-btn ps-btn-dark" onClick={() => setSupForm(emptySup())}>
              <Plus size={15} /> Yeni tedarikçi
            </button>
          </div>
          <div className="ps-coup-grid">
            {sups.map((s) => (
              <article key={s.id} className="ps-coup">
                <div className="ps-coup-top">
                  <strong>{s.name}</strong>
                </div>
                <p className="ps-sub">{[s.city, s.phone, s.email].filter(Boolean).join(" · ") || "—"}</p>
                {s.note && <p className="ps-sub">{s.note}</p>}
                <p className="ps-sub">{num(items.filter((i) => i.supplierId === s.id).length)} ürün</p>
                <div className="ps-coup-act">
                  <button type="button" className="ps-btn" onClick={() => setSupForm({ ...s })}>Düzenle</button>
                  <button
                    type="button"
                    className="ps-icon-btn is-danger"
                    onClick={async () => {
                      if (!confirm("Tedarikçi silinsin mi?")) return;
                      await post(`/api/stock/supplier/${encodeURIComponent(s.id)}`, "DELETE");
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "sayim" && (
        <article className="ps-card">
          <h2>Stok sayımı</h2>
          <p className="ps-sub">Sayılan adet kayıttan farklıysa hareket oluşur, katalog stoku güncellenir.</p>
          <div className="ps-split" style={{ marginTop: 12 }}>
            <div>
              <label className="ps-lab">Depo</label>
              <select className="ps-select" value={countWh} onChange={(e) => setCountWh(e.target.value)}>
                {whs.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div className="ps-head-actions" style={{ alignItems: "end" }}>
              <button type="button" className="ps-btn ps-btn-dark" disabled={busy || !countWh} onClick={beginCount}>
                Sayım başlat
              </button>
            </div>
          </div>

          {openCount && (
            <>
              <div className="ps-table-wrap">
                <table className="ps-table">
                  <thead>
                    <tr>
                      <th>Ürün</th>
                      <th>Kayıt</th>
                      <th>Sayılan</th>
                      <th>Fark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openCount.lines.map((l, i) => {
                      const diff = l.counted - l.expected;
                      return (
                        <tr key={l.slug}>
                          <td>{names[l.slug] || l.slug}</td>
                          <td className="ps-mono">{l.expected}</td>
                          <td>
                            <input
                              className="ps-input"
                              style={{ width: 88, padding: "6px 10px" }}
                              type="number"
                              value={l.counted}
                              onChange={(e) => {
                                const next = [...openCount.lines];
                                next[i] = { ...l, counted: Number(e.target.value) };
                                setOpenCount({ ...openCount, lines: next });
                              }}
                            />
                          </td>
                          <td className={diff ? "ps-sub is-warn" : "ps-mono"}>{diff > 0 ? `+${diff}` : diff}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="ps-head-actions" style={{ marginTop: 14 }}>
                <button type="button" className="ps-btn" onClick={() => setOpenCount(null)}>Kapat</button>
                <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={closeCount}>
                  Sayımı kaydet
                </button>
              </div>
            </>
          )}

          {!openCount && (
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Depo</th>
                    <th>Durum</th>
                    <th>Kalem</th>
                  </tr>
                </thead>
                <tbody>
                  {counts.map((c) => (
                    <tr key={c.id}>
                      <td>{when(c.at)}</td>
                      <td>{whName(c.warehouseId)}</td>
                      <td>
                        <span className={c.status === "done" ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-wait"}>
                          {c.status === "done" ? "Tamam" : "Açık"}
                        </span>
                      </td>
                      <td>{c.lines?.length || 0}</td>
                    </tr>
                  ))}
                  {!counts.length && (
                    <tr>
                      <td colSpan={4} className="ps-empty">Sayım yok</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}
    </div>
  );
}
