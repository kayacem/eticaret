import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, Trash2 } from "lucide-react";
import { num, when } from "./format";
import { useAuth } from "./auth";
import { useShop } from "../shop/ShopProvider";

type Kind = "order" | "customer" | "stock" | "payfail" | "refund";
type Channel = "sent" | "skip" | "fail";
type Ev = {
  inbox: boolean;
  email: boolean;
  sms: boolean;
  customerEmail?: boolean;
  customerSms?: boolean;
  adminOnly: boolean;
};
type Settings = {
  adminEmail: string;
  adminPhone: string;
  events: Record<Kind, Ev>;
  email: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
    fromName: string;
  };
  sms: {
    enabled: boolean;
    provider: "netgsm" | "iletimerkezi" | "webhook";
    user: string;
    pass: string;
    header: string;
    webhook: string;
  };
};
type Row = {
  id: string;
  at: string;
  kind: Kind;
  title: string;
  body: string;
  href: string;
  unread: boolean;
  adminOnly: boolean;
  channels: { inbox: Channel; email: Channel; sms: Channel };
};

type Tab = "inbox" | "events" | "email" | "sms";
type Filter = "all" | "unread" | Kind;

const TABS: { id: Tab; label: string }[] = [
  { id: "inbox", label: "Gelen kutusu" },
  { id: "events", label: "Olaylar" },
  { id: "email", label: "E-posta" },
  { id: "sms", label: "SMS" },
];

const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "order", label: "Sipariş alındığında", hint: "Yeni sipariş — admin + isteğe bağlı müşteri" },
  { id: "customer", label: "Yeni müşteri kaydı", hint: "İlk sipariş veya panelden kayıt" },
  { id: "stock", label: "Stok azaldığında", hint: "Eşik altına inince, 12 saatte bir" },
  { id: "payfail", label: "Başarısız ödeme", hint: "Kart / sağlayıcı reddi" },
  { id: "refund", label: "İade talebi", hint: "İade durumu veya ödeme iadesi" },
];

const KIND_PILL: Record<Kind, { label: string; cls: string }> = {
  order: { label: "Sipariş", cls: "ps-pill ps-pill-ok" },
  customer: { label: "Müşteri", cls: "ps-pill ps-pill-prog" },
  stock: { label: "Stok", cls: "ps-pill ps-pill-wait" },
  payfail: { label: "Ödeme", cls: "ps-pill ps-pill-wait" },
  refund: { label: "İade", cls: "ps-pill ps-pill-off" },
};

const emptyEv = (): Ev => ({ inbox: true, email: false, sms: false, customerEmail: false, customerSms: false, adminOnly: false });

const empty: Settings = {
  adminEmail: "",
  adminPhone: "",
  events: {
    order: { ...emptyEv(), email: true },
    customer: { ...emptyEv(), email: true },
    stock: { ...emptyEv(), email: true, sms: true, adminOnly: true },
    payfail: { ...emptyEv(), email: true, sms: true, adminOnly: true },
    refund: { ...emptyEv(), email: true, adminOnly: true },
  },
  email: { enabled: false, host: "", port: 587, secure: false, user: "", pass: "", from: "", fromName: "" },
  sms: { enabled: false, provider: "netgsm", user: "", pass: "", header: "", webhook: "" },
};

const emptyTot = { all: 0, unread: 0, order: 0, customer: 0, stock: 0, payfail: 0, refund: 0 };

function ch(v: Channel) {
  if (v === "sent") return "gönderildi";
  if (v === "fail") return "hata";
  return "kapalı";
}

export default function Notify() {
  const { brand } = useShop();
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>("inbox");
  const [filter, setFilter] = useState<Filter>("unread");
  const [rows, setRows] = useState<Row[]>([]);
  const [totals, setTotals] = useState(emptyTot);
  const [cfg, setCfg] = useState<Settings>(empty);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    const q = filter === "all" ? "" : filter === "unread" ? "?unread=1" : `?kind=${filter}`;
    fetch(`/api/notify${q}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setRows(d.items || []);
        setTotals({ ...emptyTot, ...(d.totals || {}) });
        if (d.settings) {
          setCfg({
            ...empty,
            ...d.settings,
            events: { ...empty.events, ...(d.settings.events || {}) },
            email: { ...empty.email, ...(d.settings.email || {}) },
            sms: { ...empty.sms, ...(d.settings.sms || {}) },
          });
        }
      })
      .catch(() => {});
  }

  useEffect(load, [filter]);

  const filters: { id: Filter; label: string; n: number }[] = useMemo(
    () => [
      { id: "unread", label: "Okunmamış", n: totals.unread },
      { id: "all", label: "Tümü", n: totals.all },
      ...KINDS.map((k) => ({ id: k.id as Filter, label: KIND_PILL[k.id].label, n: totals[k.id] })),
    ],
    [totals],
  );

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/notify", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    });
    const d = await r.json();
    setBusy(false);
    if (d.settings) setCfg((c) => ({ ...c, ...d.settings, events: { ...c.events, ...(d.settings.events || {}) }, email: { ...c.email, ...(d.settings.email || {}) }, sms: { ...c.sms, ...(d.settings.sms || {}) } }));
    setMsg(r.ok ? "Kaydedildi." : d.error || "Kayıt başarısız");
  }

  async function test(channel: "email" | "sms") {
    setBusy(true);
    setMsg("");
    await save();
    const r = await fetch("/api/notify/test", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel }),
    });
    const d = await r.json();
    setBusy(false);
    if (d.ok) setMsg(channel === "email" ? "Test e-posta gönderildi." : "Test SMS gönderildi.");
    else if (d.skip) setMsg(d.error || "Kanal kapalı veya hedef yok.");
    else setMsg(d.error || "Gönderilemedi");
  }

  async function readAll() {
    await fetch("/api/notify/read", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    load();
  }

  async function readOne(id: string) {
    await fetch("/api/notify/read", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    load();
  }

  async function remove(id: string) {
    await fetch(`/api/notify/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
    load();
  }

  function setEv(kind: Kind, patch: Partial<Ev>) {
    setCfg((c) => ({ ...c, events: { ...c.events, [kind]: { ...c.events[kind], ...patch } } }));
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Bildirimler</h1>
          <p className="ps-sub">Sipariş, müşteri, stok, ödeme ve iade — panel, e-posta ve SMS</p>
        </div>
        {tab !== "inbox" && (
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        )}
      </div>

      <div className="ps-kpis cols-6">
        <button type="button" className={"ps-kpi" + (tab === "inbox" && filter === "unread" ? " is-on" : "")} onClick={() => { setTab("inbox"); setFilter("unread"); }}>
          <div className="ps-k">Okunmamış</div>
          <div className="ps-kpi-v">{num(totals.unread)}</div>
        </button>
        <button type="button" className="ps-kpi" onClick={() => { setTab("inbox"); setFilter("order"); }}>
          <div className="ps-k">Sipariş</div>
          <div className="ps-kpi-v">{num(totals.order)}</div>
        </button>
        <button type="button" className="ps-kpi" onClick={() => { setTab("inbox"); setFilter("customer"); }}>
          <div className="ps-k">Müşteri</div>
          <div className="ps-kpi-v">{num(totals.customer)}</div>
        </button>
        <button type="button" className="ps-kpi" onClick={() => { setTab("inbox"); setFilter("stock"); }}>
          <div className="ps-k">Stok</div>
          <div className="ps-kpi-v">{num(totals.stock)}</div>
        </button>
        <button type="button" className="ps-kpi" onClick={() => { setTab("inbox"); setFilter("payfail"); }}>
          <div className="ps-k">Ödeme hata</div>
          <div className="ps-kpi-v">{num(totals.payfail)}</div>
        </button>
        <button type="button" className="ps-kpi" onClick={() => { setTab("inbox"); setFilter("refund"); }}>
          <div className="ps-k">İade</div>
          <div className="ps-kpi-v">{num(totals.refund)}</div>
        </button>
      </div>

      <div className="ps-tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-tab" + (tab === t.id ? " is-on" : "")} onClick={() => { setTab(t.id); setMsg(""); }}>
            {t.label}
          </button>
        ))}
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "inbox" && (
        <article className="ps-card">
          <div className="ps-toolbar">
            <div className="ps-tabs" style={{ margin: 0 }}>
              {filters.map((f) => (
                <button key={f.id} type="button" className={"ps-tab" + (filter === f.id ? " is-on" : "")} onClick={() => setFilter(f.id)}>
                  {f.label} {f.n ? <em>{f.n}</em> : null}
                </button>
              ))}
            </div>
            {totals.unread > 0 && (
              <button type="button" className="ps-btn" onClick={readAll}>
                <Check size={14} /> Tümünü okundu
              </button>
            )}
          </div>
          {rows.length === 0 && <p className="ps-empty">Bildirim yok</p>}
          <ul className="ps-note-list">
            {rows.map((n) => (
              <li key={n.id} className={"ps-note-row" + (n.unread ? " is-unread" : "")}>
                <span className={KIND_PILL[n.kind].cls}>{KIND_PILL[n.kind].label}</span>
                <div>
                  <Link to={n.href || "/ps-admin"} onClick={() => n.unread && readOne(n.id)}>
                    {n.title}
                  </Link>
                  <p className="ps-sub" style={{ margin: "2px 0 0" }}>{n.body}</p>
                  <p className="ps-sub">
                    {when(n.at)} · kutu {ch(n.channels.inbox)} · e-posta {ch(n.channels.email)} · SMS {ch(n.channels.sms)}
                    {n.adminOnly ? " · yönetici" : ""}
                  </p>
                </div>
                <div className="ps-row-act">
                  {n.unread && (
                    <button type="button" className="ps-icon-btn" title="Okundu" onClick={() => readOne(n.id)}>
                      <Check size={14} />
                    </button>
                  )}
                  <button type="button" className="ps-icon-btn is-danger" title="Sil" onClick={() => remove(n.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </article>
      )}

      {tab === "events" && (
        <article className="ps-card">
          <p className="ps-sub" style={{ marginBottom: 12 }}>
            Gelen kutusu her zaman panele yazılır. E-posta ve SMS yalnızca kanal açık ve hesap tanımlıysa gider.
            {isAdmin ? " “Yalnızca yöneticiler” personel hesaplarından gizler." : ""}
          </p>
          <label className="ps-lab">Admin e-posta</label>
          <input className="ps-input" value={cfg.adminEmail} onChange={(e) => setCfg({ ...cfg, adminEmail: e.target.value })} placeholder="bildirim@ornek.com" />
          <label className="ps-lab">Admin telefon (SMS)</label>
          <input className="ps-input" value={cfg.adminPhone} onChange={(e) => setCfg({ ...cfg, adminPhone: e.target.value })} placeholder="5xxxxxxxxx" />
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Olay</th>
                  <th>Kutu</th>
                  <th>E-posta</th>
                  <th>SMS</th>
                  <th>Müşteri e-posta</th>
                  <th>Müşteri SMS</th>
                  <th>Yalnızca yönetici</th>
                </tr>
              </thead>
              <tbody>
                {KINDS.map((k) => {
                  const ev = cfg.events[k.id] || emptyEv();
                  return (
                    <tr key={k.id}>
                      <td>
                        <strong>{k.label}</strong>
                        <div className="ps-sub">{k.hint}</div>
                      </td>
                      <td><input type="checkbox" checked={ev.inbox} onChange={(e) => setEv(k.id, { inbox: e.target.checked })} /></td>
                      <td><input type="checkbox" checked={ev.email} onChange={(e) => setEv(k.id, { email: e.target.checked })} /></td>
                      <td><input type="checkbox" checked={ev.sms} onChange={(e) => setEv(k.id, { sms: e.target.checked })} /></td>
                      <td>
                        {k.id === "order" ? (
                          <input type="checkbox" checked={!!ev.customerEmail} onChange={(e) => setEv(k.id, { customerEmail: e.target.checked })} />
                        ) : "—"}
                      </td>
                      <td>
                        {k.id === "order" ? (
                          <input type="checkbox" checked={!!ev.customerSms} onChange={(e) => setEv(k.id, { customerSms: e.target.checked })} />
                        ) : "—"}
                      </td>
                      <td><input type="checkbox" checked={ev.adminOnly} onChange={(e) => setEv(k.id, { adminOnly: e.target.checked })} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {tab === "email" && (
        <article className="ps-card">
          <label className="ps-check">
            <input type="checkbox" checked={cfg.email.enabled} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, enabled: e.target.checked } })} />
            SMTP ile e-posta gönder
          </label>
          <p className="ps-sub">Hesap yoksa e-posta atlanır, bildirim yine kutuya düşer.</p>
          <div className="ps-split">
            <div>
              <label className="ps-lab">SMTP sunucu</label>
              <input className="ps-input" value={cfg.email.host} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, host: e.target.value } })} placeholder="smtp.ornek.com" />
            </div>
            <div>
              <label className="ps-lab">Port</label>
              <input className="ps-input" value={cfg.email.port} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, port: Number(e.target.value) || 587 } })} />
            </div>
          </div>
          <label className="ps-check">
            <input type="checkbox" checked={cfg.email.secure} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, secure: e.target.checked } })} />
            SSL (465)
          </label>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Kullanıcı</label>
              <input className="ps-input" value={cfg.email.user} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, user: e.target.value } })} autoComplete="off" />
            </div>
            <div>
              <label className="ps-lab">Şifre</label>
              <input className="ps-input" type="password" value={cfg.email.pass} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, pass: e.target.value } })} autoComplete="new-password" />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Gönderen e-posta</label>
              <input className="ps-input" value={cfg.email.from} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, from: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">Gönderen adı</label>
              <input className="ps-input" value={cfg.email.fromName} onChange={(e) => setCfg({ ...cfg, email: { ...cfg.email, fromName: e.target.value } })} />
            </div>
          </div>
          <div className="ps-head-actions" style={{ marginTop: 16 }}>
            <button type="button" className="ps-btn" disabled={busy} onClick={() => test("email")}>
              Test e-posta gönder
            </button>
          </div>
        </article>
      )}

      {tab === "sms" && (
        <article className="ps-card">
          <label className="ps-check">
            <input type="checkbox" checked={cfg.sms.enabled} onChange={(e) => setCfg({ ...cfg, sms: { ...cfg.sms, enabled: e.target.checked } })} />
            SMS gönder
          </label>
          <p className="ps-sub">Netgsm, İleti Merkezi veya kendi webhook’un. Tanımsızsa SMS atlanır.</p>
          <label className="ps-lab">Sağlayıcı</label>
          <select className="ps-select" value={cfg.sms.provider} onChange={(e) => setCfg({ ...cfg, sms: { ...cfg.sms, provider: e.target.value as Settings["sms"]["provider"] } })}>
            <option value="netgsm">Netgsm</option>
            <option value="iletimerkezi">İleti Merkezi</option>
            <option value="webhook">Webhook</option>
          </select>
          {cfg.sms.provider !== "webhook" && (
            <div className="ps-split">
              <div>
                <label className="ps-lab">Kullanıcı</label>
                <input className="ps-input" value={cfg.sms.user} onChange={(e) => setCfg({ ...cfg, sms: { ...cfg.sms, user: e.target.value } })} autoComplete="off" />
              </div>
              <div>
                <label className="ps-lab">Şifre</label>
                <input className="ps-input" type="password" value={cfg.sms.pass} onChange={(e) => setCfg({ ...cfg, sms: { ...cfg.sms, pass: e.target.value } })} autoComplete="new-password" />
              </div>
            </div>
          )}
          {cfg.sms.provider !== "webhook" && (
            <>
              <label className="ps-lab">Mesaj başlığı (originator)</label>
              <input className="ps-input" value={cfg.sms.header} onChange={(e) => setCfg({ ...cfg, sms: { ...cfg.sms, header: e.target.value } })} placeholder={(brand.name || "MARKA").replace(/\s+/g, "").toUpperCase()} />
            </>
          )}
          {cfg.sms.provider === "webhook" && (
            <>
              <label className="ps-lab">Webhook URL</label>
              <input className="ps-input" value={cfg.sms.webhook} onChange={(e) => setCfg({ ...cfg, sms: { ...cfg.sms, webhook: e.target.value } })} placeholder="https://…" />
            </>
          )}
          <div className="ps-head-actions" style={{ marginTop: 16 }}>
            <button type="button" className="ps-btn" disabled={busy} onClick={() => test("sms")}>
              Test SMS gönder
            </button>
          </div>
        </article>
      )}
    </div>
  );
}

export function NotifyBell() {
  const { can } = useAuth();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);

  function poll() {
    if (!can("notify")) return;
    fetch("/api/notify/unread", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCount(Number(d.count) || 0))
      .catch(() => {});
  }

  useEffect(() => {
    poll();
    const t = setInterval(poll, 20000);
    return () => clearInterval(t);
  }, []);

  if (!can("notify")) return null;

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      const r = await fetch("/api/notify?unread=1", { credentials: "include" });
      const d = await r.json();
      setRows((d.items || []).slice(0, 6));
      setCount(d.totals?.unread ?? count);
    }
  }

  return (
    <div className="ps-bell">
      <button type="button" className="ps-bell-btn" onClick={toggle} aria-label="Bildirimler">
        <Bell size={16} strokeWidth={1.8} />
        {count > 0 && <em>{count > 9 ? "9+" : count}</em>}
      </button>
      {open && (
        <div className="ps-bell-pop">
          <div className="ps-bell-h">
            <strong>Bildirimler</strong>
            <Link to="/ps-admin/bildirimler" onClick={() => setOpen(false)}>Tümü</Link>
          </div>
          {rows.length === 0 && <p className="ps-empty" style={{ padding: "8px 4px" }}>Okunmamış yok</p>}
          {rows.map((n) => (
            <Link key={n.id} to={n.href || "/ps-admin/bildirimler"} className="ps-bell-i" onClick={() => setOpen(false)}>
              <b>{n.title}</b>
              <span>{n.body}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
