import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Navigate } from "react-router-dom";
import { PAGES, ROLES, roleLabel, useAuth, type AdminUser, type RoleId } from "./auth";
import { when } from "./format";

const ERR: Record<string, string> = {
  username: "Kullanıcı adı gerekli",
  password: "Şifre gerekli",
  exists: "Bu kullanıcı adı var",
  last: "Son süper admin değiştirilemez",
  self: "Kendi hesabını silemezsin",
  missing: "Kayıt yok",
};

type Draft = AdminUser & { password: string };
type Audit = { id: string; at: string; actor: string; action: string; target: string; detail: string; ip: string };
type Tab = "users" | "roles" | "audit";

function empty(): Draft {
  return {
    id: "",
    username: "",
    name: "",
    role: "orders",
    pages: [...(ROLES.find((r) => r.id === "orders")?.pages || [])],
    pagesOverride: false,
    active: true,
    totp: false,
    password: "",
  };
}

export default function SettingsUsers() {
  const { isAdmin, user: me } = useAuth();
  const [tab, setTab] = useState<Tab>("users");
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function load() {
    fetch("/api/users", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setRows(d.users || []))
      .catch(() => {});
  }

  function loadAudit() {
    fetch(`/api/users/audit?q=${encodeURIComponent(q)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAudit(d.items || []))
      .catch(() => {});
  }

  useEffect(load, []);
  useEffect(() => {
    if (tab === "audit") loadAudit();
  }, [tab, q]);

  if (!isAdmin) return <Navigate to="/ps-admin" replace />;

  async function save() {
    if (!edit) return;
    if (!edit.username.trim()) {
      setMsg("Kullanıcı adı gerekli");
      return;
    }
    if (!edit.id && !edit.password) {
      setMsg("Şifre gerekli");
      return;
    }
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/users", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...edit,
        oldId: edit.id,
        password: edit.password || undefined,
      }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || "Kayıt başarısız");
      return;
    }
    setEdit(null);
    load();
  }

  async function remove(id: string) {
    if (!confirm("Kullanıcı silinsin mi?")) return;
    const r = await fetch(`/api/users/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
    const d = await r.json();
    if (!r.ok) {
      setMsg(ERR[d.error] || "Silinemedi");
      return;
    }
    if (edit?.id === id) setEdit(null);
    load();
  }

  async function reset2fa(id: string) {
    if (!confirm("Bu kullanıcının 2FA’sı sıfırlansın mı?")) return;
    const r = await fetch(`/api/users/${encodeURIComponent(id)}/2fa/reset`, { method: "POST", credentials: "include" });
    if (!r.ok) {
      setMsg("Sıfırlanamadı");
      return;
    }
    load();
  }

  function setRole(role: RoleId) {
    if (!edit) return;
    const preset = ROLES.find((r) => r.id === role);
    setEdit({
      ...edit,
      role,
      pagesOverride: role === "staff" ? true : false,
      pages: [...(preset?.pages || edit.pages)],
    });
  }

  return (
    <div className="ps-page">
      <div className="ps-head" style={{ marginBottom: 14 }}>
        <div>
          <h1>Kullanıcı ve yetkiler</h1>
          <p className="ps-sub">Roller, sayfa erişimi, aktif/pasif, 2FA ve işlem geçmişi</p>
        </div>
        {tab === "users" && (
          <button type="button" className="ps-btn ps-btn-dark" onClick={() => { setEdit(empty()); setMsg(""); }}>
            <Plus size={15} /> Yeni kullanıcı
          </button>
        )}
      </div>

      <div className="ps-tabs">
        <button type="button" className={"ps-tab" + (tab === "users" ? " is-on" : "")} onClick={() => setTab("users")}>Kullanıcılar</button>
        <button type="button" className={"ps-tab" + (tab === "roles" ? " is-on" : "")} onClick={() => setTab("roles")}>Roller</button>
        <button type="button" className={"ps-tab" + (tab === "audit" ? " is-on" : "")} onClick={() => setTab("audit")}>İşlem geçmişi</button>
      </div>
      {msg && <p className="ps-sub is-warn" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "roles" && (
        <div className="ps-coup-grid">
          {ROLES.filter((r) => r.id !== "staff").map((r) => (
            <article key={r.id} className="ps-coup">
              <div className="ps-coup-top">
                <strong>{r.label}</strong>
              </div>
              <p className="ps-sub">{r.hint}</p>
              <p className="ps-sub" style={{ marginTop: 8 }}>
                {r.pages.map((id) => PAGES.find((p) => p.id === id)?.label || id).join(", ")}
              </p>
            </article>
          ))}
          <article className="ps-coup">
            <div className="ps-coup-top"><strong>Özel yetki</strong></div>
            <p className="ps-sub">Sayfa kutularından tek tek seçilir</p>
          </article>
        </div>
      )}

      {tab === "audit" && (
        <article className="ps-card">
          <div className="ps-toolbar">
            <input className="ps-input" style={{ maxWidth: 280 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara: kişi, işlem, yol" />
          </div>
          {!audit.length && <p className="ps-empty">Kayıt yok</p>}
          {!!audit.length && (
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Zaman</th>
                    <th>Kullanıcı</th>
                    <th>İşlem</th>
                    <th>Hedef</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.map((a) => (
                    <tr key={a.id}>
                      <td className="ps-mono">{when(a.at)}</td>
                      <td>{a.actor}</td>
                      <td>{a.action}</td>
                      <td className="ps-mono">{a.target}</td>
                      <td className="ps-mono">{a.ip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}

      {tab === "users" && (
        <>
          {edit && (
            <article className="ps-card" style={{ marginBottom: 16 }}>
              <h2>{edit.id ? `Düzenle · ${edit.username}` : "Yeni kullanıcı"}</h2>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Kullanıcı adı</label>
                  <input className="ps-input" value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} autoComplete="off" />
                </div>
                <div>
                  <label className="ps-lab">Ad</label>
                  <input className="ps-input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                </div>
              </div>
              <div className="ps-split">
                <div>
                  <label className="ps-lab">Rol</label>
                  <select
                    className="ps-select"
                    value={edit.role}
                    onChange={(e) => setRole(e.target.value as RoleId)}
                  >
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="ps-lab">{edit.id ? "Yeni şifre (boş = aynı)" : "Şifre"}</label>
                  <input
                    className="ps-input"
                    type="password"
                    value={edit.password}
                    onChange={(e) => setEdit({ ...edit, password: e.target.value })}
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <label className="ps-check" style={{ marginTop: 12 }}>
                <input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
                Aktif — panele girebilir
              </label>
              {edit.role !== "admin" && (
                <label className="ps-check">
                  <input
                    type="checkbox"
                    checked={!!edit.pagesOverride || edit.role === "staff"}
                    onChange={(e) => setEdit({ ...edit, pagesOverride: e.target.checked, role: e.target.checked && edit.role !== "staff" ? edit.role : edit.role })}
                  />
                  Sayfa bazlı özelleştir
                </label>
              )}
              {(edit.role === "staff" || edit.pagesOverride) && edit.role !== "admin" && (
                <div>
                  <label className="ps-lab">Görebileceği sayfalar</label>
                  <div className="ps-pick">
                    {PAGES.map((p) => (
                      <label key={p.id} className="ps-check">
                        <input
                          type="checkbox"
                          checked={edit.pages.includes(p.id)}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              pagesOverride: true,
                              pages: e.target.checked ? [...edit.pages, p.id] : edit.pages.filter((x) => x !== p.id),
                            })
                          }
                        />
                        {p.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {edit.role === "admin" && <p className="ps-sub">Süper Admin tüm sayfaları, kullanıcıları ve işlem geçmişini görür.</p>}
              {edit.id && edit.totp && (
                <button type="button" className="ps-btn" onClick={() => reset2fa(edit.id)} style={{ marginTop: 8 }}>
                  2FA sıfırla
                </button>
              )}
              <div className="ps-head-actions" style={{ marginTop: 14 }}>
                <button type="button" className="ps-btn" onClick={() => setEdit(null)}>Vazgeç</button>
                <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>
                  {busy ? "Kaydediliyor…" : "Kaydet"}
                </button>
              </div>
            </article>
          )}

          <div className="ps-coup-grid">
            {rows.map((u) => (
              <article key={u.id} className={"ps-coup" + (u.active ? "" : " is-off")}>
                <div className="ps-coup-top">
                  <strong>{u.name || u.username}</strong>
                  <span className={u.role === "admin" ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-prog"}>
                    {roleLabel(u.role)}
                  </span>
                </div>
                <p className="ps-sub">{u.username}{u.id === me?.id ? " · sen" : ""}{!u.active ? " · pasif" : ""}{u.totp ? " · 2FA" : ""}</p>
                <p className="ps-sub">
                  {u.role === "admin"
                    ? "Tüm panel"
                    : u.pages.map((id) => PAGES.find((p) => p.id === id)?.label || id).join(", ") || "Sayfa yok"}
                </p>
                {u.lastLoginAt && <p className="ps-sub">Son giriş {when(u.lastLoginAt)}</p>}
                <div className="ps-coup-act">
                  <button type="button" className="ps-btn" onClick={() => { setEdit({ ...u, password: "" }); setMsg(""); }}>
                    Düzenle
                  </button>
                  {u.totp && u.id !== me?.id && (
                    <button type="button" className="ps-btn" onClick={() => reset2fa(u.id)}>2FA sıfırla</button>
                  )}
                  {u.id !== me?.id && (
                    <button type="button" className="ps-icon-btn is-danger" onClick={() => remove(u.id)}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </article>
            ))}
            {!rows.length && <p className="ps-empty">Kullanıcı yok</p>}
          </div>
        </>
      )}
    </div>
  );
}
