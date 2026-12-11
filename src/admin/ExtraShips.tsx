import { useEffect, useMemo, useState } from "react";
import { FileText, Package, Plus, RefreshCw } from "lucide-react";
import { num, when } from "./format";

type Kind = "sample" | "exchange" | "document";
type Item = { slug: string; name: string; qty: number };
type Off = {
  id: string;
  at: string;
  kind: Kind;
  relatedOrderId: string;
  customerId: string;
  to: { name: string; phone: string; city: string; address: string; zip: string };
  items: Item[];
  contents: string;
  carrier: string;
  company: string;
  tracking: string;
  status: string;
  fee: number;
  desi: number;
  weight: number;
  trackUrl: string;
  note: string;
};
type Prod = { slug: string; name: string; sku?: string };
type Cust = { id: string; name: string; phone: string; addresses?: { line: string; city: string; zip: string }[] };

const KINDS: { id: Kind; label: string; hint: string; Icon: typeof Package }[] = [
  { id: "sample", label: "Numune", hint: "Ürün örneği, sipariş yok", Icon: Package },
  { id: "exchange", label: "Değişim", hint: "Siparişe bağlı olmadan", Icon: RefreshCw },
  { id: "document", label: "Evrak", hint: "Fatura, sözleşme, evrak", Icon: FileText },
];
const ST: Record<string, { label: string; cls: string }> = {
  ready: { label: "Hazır", cls: "ps-pill ps-pill-wait" },
  labeled: { label: "Etiketli", cls: "ps-pill ps-pill-prog" },
  shipped: { label: "Verildi", cls: "ps-pill ps-pill-prog" },
  in_transit: { label: "Yolda", cls: "ps-pill ps-pill-prog" },
  delivered: { label: "Teslim", cls: "ps-pill ps-pill-ok" },
  returned: { label: "İade kargo", cls: "ps-pill ps-pill-wait" },
  error: { label: "Hata", cls: "ps-pill ps-pill-off" },
};
const ERR: Record<string, string> = {
  kind: "Tür seçin",
  name: "Alıcı adı gerekli",
  address: "Adres veya şehir gerekli",
  carrier: "Kargo firması kapalı",
  missing: "Kayıt yok",
  tracking: "Takip no gerekli",
};
const emptyForm = (kind: Kind = "sample") => ({
  kind,
  name: "",
  phone: "",
  city: "",
  address: "",
  zip: "",
  customerId: "",
  relatedOrderId: "",
  contents: "",
  note: "",
  carrier: "yurtici",
  deduct: true,
  items: [] as Item[],
  pick: "",
});

export default function ExtraShips() {
  const [rows, setRows] = useState<Off[]>([]);
  const [carriers, setCarriers] = useState<{ id: string; name: string; enabled?: boolean }[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [custs, setCusts] = useState<Cust[]>([]);
  const [kind, setKind] = useState<Kind | "">("");
  const [form, setForm] = useState(emptyForm());
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Kind | "all">("all");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [track, setTrack] = useState<{ id: string; tracking: string } | null>(null);

  function apply(d: { offShips?: Off[]; names?: Record<string, string>; carriers?: Record<string, { id: string; name: string; enabled?: boolean }> }) {
    if (d.offShips) setRows(d.offShips);
    if (d.carriers) {
      setCarriers(Object.values(d.carriers).filter((c) => c.enabled !== false));
    }
  }

  function load() {
    fetch("/api/shipping", { credentials: "include" })
      .then((r) => r.json())
      .then(apply)
      .catch(() => {});
  }

  useEffect(() => {
    load();
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setProds(d.products || []))
      .catch(() => {});
    fetch("/api/customers", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCusts(d.customers || []))
      .catch(() => {});
  }, []);

  async function post(url: string, body?: unknown) {
    setBusy(true);
    setMsg("");
    const r = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || "İşlem başarısız");
      return null;
    }
    if (d.offShips) apply(d);
    else load();
    if (d.warnings?.length) setMsg(d.warnings.join(" · "));
    return d;
  }

  function start(k: Kind) {
    setKind(k);
    setForm(emptyForm(k));
    setOpen(true);
    setMsg("");
  }

  function fillCustomer(id: string) {
    const c = custs.find((x) => x.id === id);
    const a = c?.addresses?.[0];
    setForm((f) => ({
      ...f,
      customerId: id,
      name: c?.name || f.name,
      phone: c?.phone || f.phone,
      address: a?.line || f.address,
      city: a?.city || f.city,
      zip: a?.zip || f.zip,
    }));
  }

  function addItem() {
    const p = prods.find((x) => x.slug === form.pick);
    if (!p) return;
    const hit = form.items.find((i) => i.slug === p.slug);
    const items = hit
      ? form.items.map((i) => (i.slug === p.slug ? { ...i, qty: i.qty + 1 } : i))
      : [...form.items, { slug: p.slug, name: p.name, qty: 1 }];
    setForm({ ...form, items, pick: "" });
  }

  async function create() {
    const d = await post("/api/shipping/off", {
      kind: form.kind,
      name: form.name,
      phone: form.phone,
      city: form.city,
      address: form.address,
      zip: form.zip,
      customerId: form.customerId,
      relatedOrderId: form.relatedOrderId,
      contents: form.contents,
      note: form.note,
      carrier: form.carrier,
      deduct: form.kind === "sample" ? form.deduct : false,
      items: form.items,
    });
    if (d?.ok) {
      setOpen(false);
      setKind("");
      setForm(emptyForm());
    }
  }

  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((x) => {
      if (filter !== "all" && x.kind !== filter) return false;
      if (!s) return true;
      const blob = `${x.to?.name || ""} ${x.to?.phone || ""} ${x.to?.city || ""} ${x.tracking || ""} ${x.relatedOrderId || ""} ${x.contents || ""}`.toLocaleLowerCase("tr");
      return blob.includes(s);
    });
  }, [rows, q, filter]);

  const counts = {
    sample: rows.filter((r) => r.kind === "sample").length,
    exchange: rows.filter((r) => r.kind === "exchange").length,
    document: rows.filter((r) => r.kind === "document").length,
    open: rows.filter((r) => !["delivered", "returned"].includes(r.status)).length,
  };

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Sipariş dışı gönderi</h1>
          <p className="ps-sub">Numune, değişim veya evrak — siparişe bağlı olmadan kayıt</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn ps-btn-dark" onClick={() => start(kind || "sample")}>
            <Plus size={15} /> Gönderi oluştur
          </button>
        </div>
      </div>

      <div className="ps-off-kinds">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className={"ps-off-kind" + (kind === k.id ? " is-on" : "")}
            onClick={() => start(k.id)}
          >
            <span className={"ps-off-ico is-" + k.id}><k.Icon size={22} /></span>
            <strong>{k.label}</strong>
            <em>{k.hint}</em>
            <span className="ps-sub">{counts[k.id]} kayıt</span>
          </button>
        ))}
      </div>

      {open && (
        <article className="ps-card" style={{ marginBottom: 14 }}>
          <div className="ps-card-h">
            <h2>Gönderi oluştur — {KINDS.find((k) => k.id === form.kind)?.label}</h2>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Tür</label>
              <select className="ps-select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Kind })}>
                {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
              </select>
              {custs.length > 0 && (
                <>
                  <label className="ps-lab">Müşteri (opsiyonel)</label>
                  <select className="ps-select" value={form.customerId} onChange={(e) => fillCustomer(e.target.value)}>
                    <option value="">Seçilmedi</option>
                    {custs.map((c) => <option key={c.id} value={c.id}>{c.name} {c.phone ? `· ${c.phone}` : ""}</option>)}
                  </select>
                </>
              )}
              <label className="ps-lab">Alıcı</label>
              <input className="ps-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ad soyad" />
              <label className="ps-lab">Telefon</label>
              <input className="ps-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="ps-lab">Adres</label>
              <input className="ps-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Şehir</label>
                  <input className="ps-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div>
                  <label className="ps-lab">Posta kodu</label>
                  <input className="ps-input" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} />
                </div>
              </div>
              <label className="ps-lab">Kargo firması</label>
              <select className="ps-select" value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })}>
                {(carriers.length ? carriers : [{ id: "yurtici", name: "Yurtiçi Kargo" }]).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {form.kind === "exchange" && (
            <>
              <label className="ps-lab">İlgili sipariş no (opsiyonel)</label>
              <input className="ps-input" value={form.relatedOrderId} onChange={(e) => setForm({ ...form, relatedOrderId: e.target.value })} placeholder="ORD-…" />
            </>
          )}

          {form.kind === "sample" && (
            <>
              <label className="ps-lab">Ürün</label>
              <div className="ps-import-row">
                <select className="ps-select" value={form.pick} onChange={(e) => setForm({ ...form, pick: e.target.value })}>
                  <option value="">Katalogdan seç</option>
                  {prods.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
                </select>
                <button type="button" className="ps-btn" onClick={addItem}>Ekle</button>
              </div>
              {form.items.length > 0 && (
                <ul className="ps-off-items">
                  {form.items.map((it) => (
                    <li key={it.slug}>
                      <span>{it.name}</span>
                      <input
                        className="ps-input"
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) => setForm({
                          ...form,
                          items: form.items.map((x) => x.slug === it.slug ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x),
                        })}
                      />
                      <button type="button" className="ps-out" onClick={() => setForm({ ...form, items: form.items.filter((x) => x.slug !== it.slug) })}>Sil</button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="ps-check" style={{ marginTop: 10 }}>
                <input type="checkbox" checked={form.deduct} onChange={(e) => setForm({ ...form, deduct: e.target.checked })} />
                Stoktan düş
              </label>
            </>
          )}

          <label className="ps-lab">{form.kind === "document" ? "Evrak açıklaması" : "İçerik / not"}</label>
          <input className="ps-input" value={form.contents} onChange={(e) => setForm({ ...form, contents: e.target.value })} placeholder={form.kind === "document" ? "Fatura aslı, sözleşme…" : "Kutu içeriği"} />

          {msg && <p className="ps-sub is-warn" style={{ marginTop: 8 }}>{msg}</p>}
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn" onClick={() => { setOpen(false); setKind(""); }}>Vazgeç</button>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={create}>Kaydet</button>
          </div>
        </article>
      )}

      <div className="ps-kpis" style={{ gridTemplateColumns: "repeat(4, minmax(108px, 1fr))" }}>
        <div className="ps-kpi"><div className="ps-k">Toplam</div><div className="ps-kpi-v">{num(rows.length)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Açık</div><div className="ps-kpi-v">{num(counts.open)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Numune</div><div className="ps-kpi-v">{num(counts.sample)}</div></div>
        <div className="ps-kpi"><div className="ps-k">Evrak / değişim</div><div className="ps-kpi-v">{num(counts.document + counts.exchange)}</div></div>
      </div>

      <article className="ps-card">
        <div className="ps-toolbar">
          <div className="ps-tabs" style={{ margin: 0 }}>
            {([{ id: "all", label: "Hepsi" }, ...KINDS] as { id: Kind | "all"; label: string }[]).map((x) => (
              <button key={x.id} type="button" className={"ps-tab" + (filter === x.id ? " is-on" : "")} onClick={() => setFilter(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <label className="ps-search">
            <input className="ps-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Alıcı, takip, şehir" />
          </label>
        </div>
        {msg && !open && <p className="ps-sub is-warn">{msg}</p>}
        {!list.length ? (
          <p className="ps-empty">Henüz sipariş dışı gönderi yok</p>
        ) : (
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Tür</th>
                  <th>Alıcı</th>
                  <th>İçerik</th>
                  <th>Firma</th>
                  <th>Takip</th>
                  <th>Durum</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{KINDS.find((k) => k.id === s.kind)?.label || s.kind}</strong>
                      <em className="ps-sub" style={{ display: "block" }}>{when(s.at)}</em>
                    </td>
                    <td>
                      {s.to?.name || "—"}
                      <em className="ps-sub" style={{ display: "block" }}>{[s.to?.city, s.to?.phone].filter(Boolean).join(" · ")}</em>
                    </td>
                    <td>
                      {s.items?.length
                        ? s.items.map((i) => `${i.qty}× ${i.name}`).join(", ")
                        : s.contents || s.note || "—"}
                      {s.relatedOrderId ? <em className="ps-sub" style={{ display: "block" }}>Sipariş {s.relatedOrderId}</em> : null}
                    </td>
                    <td>{s.company || s.carrier}</td>
                    <td>
                      {s.trackUrl && s.tracking ? (
                        <a href={s.trackUrl} target="_blank" rel="noreferrer">{s.tracking}</a>
                      ) : (s.tracking || "—")}
                    </td>
                    <td><span className={ST[s.status]?.cls || "ps-pill"}>{ST[s.status]?.label || s.status}</span></td>
                    <td>
                      <div className="ps-head-actions" style={{ margin: 0, justifyContent: "flex-end" }}>
                        <button type="button" className="ps-btn" disabled={busy} onClick={() => post("/api/shipping/label", { id: s.id, carrier: s.carrier }).then((d) => {
                          if (d?.shipment?.id) window.open(`/api/shipping/label/${encodeURIComponent(d.shipment.id)}`, "_blank", "noopener,width=480,height=640");
                        })}>Etiket</button>
                        {track?.id === s.id ? (
                          <>
                            <input className="ps-input" value={track.tracking} onChange={(e) => setTrack({ ...track, tracking: e.target.value })} placeholder="Takip no" />
                            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => post("/api/shipping/track", { id: s.id, tracking: track.tracking, carrier: s.carrier }).then((d) => { if (d) setTrack(null); })}>Kaydet</button>
                          </>
                        ) : (
                          <button type="button" className="ps-btn" onClick={() => setTrack({ id: s.id, tracking: s.tracking || "" })}>Takip</button>
                        )}
                        <select
                          className="ps-select"
                          value={s.status}
                          disabled={busy}
                          onChange={(e) => post("/api/shipping/status", { id: s.id, status: e.target.value })}
                        >
                          {Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
