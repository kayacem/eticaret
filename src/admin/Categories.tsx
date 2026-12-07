import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { emptyCat, type Cat } from "../catalog/types";
import { uploadMedia } from "./upload";

export default function Categories() {
  const [cats, setCats] = useState<Cat[]>([]);
  const [edit, setEdit] = useState<Cat | null>(null);
  const [oldId, setOldId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function load() {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCats(d.categories || []))
      .catch(() => {});
  }

  useEffect(load, []);

  const parents = cats.filter((c) => !c.parentId).sort((a, b) => a.sort - b.sort);
  const titleOf = (id: string) => cats.find((c) => c.id === id)?.title || "—";

  function startNew() {
    setOldId("");
    setEdit({ ...emptyCat(), sort: cats.length + 1, menu: true });
    setMsg("");
  }

  function startEdit(c: Cat) {
    setOldId(c.id);
    setEdit({ ...c });
    setMsg("");
  }

  async function save() {
    if (!edit?.title.trim()) {
      setMsg("Başlık gerekli");
      return;
    }
    setBusy(true);
    setMsg("");
    const q = oldId ? `?old=${encodeURIComponent(oldId)}` : "";
    const r = await fetch(`/api/catalog/category${q}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(edit),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("Kayıt başarısız");
      return;
    }
    setEdit(d.category);
    setOldId(d.category.id);
    setMsg("Kaydedildi");
    load();
  }

  async function remove(id: string) {
    if (!confirm("Kategori silinsin mi?")) return;
    const r = await fetch(`/api/catalog/category/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "include",
    });
    const d = await r.json();
    if (!r.ok) {
      setMsg(d.error === "in-use" ? "Bu kategoride ürün var" : d.error === "children" ? "Önce alt kategorileri silin" : "Silinemedi");
      return;
    }
    if (edit?.id === id) setEdit(null);
    load();
  }

  async function onImage(file: File | undefined) {
    if (!file || !edit) return;
    setBusy(true);
    try {
      const url = await uploadMedia(file, "category");
      setEdit({ ...edit, image: url });
    } catch {
      setMsg("Yükleme başarısız");
    }
    setBusy(false);
  }

  async function toggleMenu(c: Cat) {
    await fetch(`/api/catalog/category`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...c, menu: !c.menu, oldId: c.id }),
    });
    load();
  }

  const rows = [...cats].sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "tr"));

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Kategoriler</h1>
          <p className="ps-sub">Menü, alt kategori ve SEO</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn ps-btn-dark" onClick={startNew}>
            <Plus size={15} /> Yeni kategori
          </button>
        </div>
      </div>

      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <div className="ps-editor">
        <article className="ps-card">
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Üst</th>
                  <th>Menü</th>
                  <th>Sıra</th>
                  <th>SEO URL</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className={edit?.id === c.id ? "is-on" : ""}>
                    <td>
                      <div className="ps-prod">
                        {c.image ? <img src={c.image} alt="" /> : <span className="ps-thumb-empty" />}
                        <span>
                          {c.title}
                          <em>{c.description || c.id}</em>
                        </span>
                      </div>
                    </td>
                    <td>{c.parentId ? titleOf(c.parentId) : "—"}</td>
                    <td>
                      <button
                        type="button"
                        className={"ps-switch" + (c.menu ? " is-on" : "")}
                        onClick={() => toggleMenu(c)}
                      />
                    </td>
                    <td>{c.sort}</td>
                    <td className="ps-mono">{c.seoUrl || c.id}</td>
                    <td>
                      <div className="ps-row-act">
                        <button type="button" className="ps-icon-btn" onClick={() => startEdit(c)}>
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="ps-icon-btn is-danger" onClick={() => remove(c.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={6} className="ps-empty">Kategori yok</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        {edit && (
          <article className="ps-card">
            <h2>{oldId ? "Kategori düzenle" : "Yeni kategori"}</h2>
            <label className="ps-lab">Başlık</label>
            <input className="ps-input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <label className="ps-lab">Üst kategori</label>
            <select
              className="ps-select"
              value={edit.parentId}
              onChange={(e) => setEdit({ ...edit, parentId: e.target.value })}
            >
              <option value="">Yok (ana kategori)</option>
              {parents.filter((c) => c.id !== edit.id).map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <label className="ps-lab">Açıklama</label>
            <textarea className="ps-input ps-area" rows={3} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <label className="ps-lab">Görsel</label>
            {edit.image && <img src={edit.image} alt="" className="ps-cat-preview" />}
            <label className="ps-btn" style={{ marginTop: 8 }}>
              Görsel yükle
              <input type="file" accept="image/*" hidden onChange={(e) => onImage(e.target.files?.[0])} />
            </label>
            <div className="ps-split">
              <div>
                <label className="ps-lab">Sıra</label>
                <input className="ps-input" type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value) })} />
              </div>
              <div>
                <label className="ps-lab">SEO URL</label>
                <input className="ps-input" value={edit.seoUrl} onChange={(e) => setEdit({ ...edit, seoUrl: e.target.value })} placeholder="otomatik" />
              </div>
            </div>
            <p className="ps-sub">Yayın adresi: /magaza/{edit.seoUrl || edit.id || "…"}</p>
            <label className="ps-lab">Meta title</label>
            <input className="ps-input" value={edit.seoTitle} onChange={(e) => setEdit({ ...edit, seoTitle: e.target.value })} placeholder={edit.title} />
            <label className="ps-lab">Meta açıklama</label>
            <textarea className="ps-input ps-area" rows={2} value={edit.seoDesc} onChange={(e) => setEdit({ ...edit, seoDesc: e.target.value })} />
            <label className="ps-lab">Open Graph görseli</label>
            {edit.ogImage && <img src={edit.ogImage} alt="" className="ps-cat-preview" />}
            <label className="ps-btn" style={{ marginTop: 8 }}>
              OG görsel
              <input type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f || !edit) return;
                try {
                  const url = await uploadMedia(f, "seo");
                  setEdit({ ...edit, ogImage: url });
                } catch {
                  setMsg("Yükleme başarısız");
                }
              }} />
            </label>
            <input className="ps-input" style={{ marginTop: 8 }} value={edit.ogImage} onChange={(e) => setEdit({ ...edit, ogImage: e.target.value })} placeholder="Boşsa kategori görseli" />
            <label className="ps-check" style={{ marginTop: 14 }}>
              <input type="checkbox" checked={edit.menu} onChange={(e) => setEdit({ ...edit, menu: e.target.checked })} />
              Menüde göster
            </label>
            <div className="ps-head-actions" style={{ marginTop: 16 }}>
              <button type="button" className="ps-btn" onClick={() => setEdit(null)}>Vazgeç</button>
              <button type="button" disabled={busy} className="ps-btn ps-btn-dark" onClick={save}>
                {busy ? "Kaydediliyor…" : "Kaydet"}
              </button>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
