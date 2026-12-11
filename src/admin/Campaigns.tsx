import { useEffect, useMemo, useState } from "react";
import { Copy, Gift, Plus, Search, TicketPercent, Trash2 } from "lucide-react";
import { num, tl } from "./format";
import { CAMP_TYPES, emptyCampaign, validLabel, type Campaign } from "./campaignTypes";

type Cat = { id: string; title: string };
type Prod = { slug: string; name: string };

const ERR: Record<string, string> = {
  code: "Kod gerekli",
  exists: "Bu kod zaten var",
};

export default function Campaigns() {
  const [rows, setRows] = useState<Campaign[]>([]);
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [edit, setEdit] = useState<Campaign | null>(null);
  const [oldCode, setOldCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [cats, setCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);

  function load() {
    fetch("/api/campaigns", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setRows(d.campaigns || []))
      .catch(() => {});
  }

  useEffect(load, []);
  useEffect(() => {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setCats(d.categories || []);
        setProds((d.products || []).map((p: Prod) => ({ slug: p.slug, name: p.name })));
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((c) => {
      if (type !== "all" && c.type !== type) return false;
      if (!s) return true;
      return c.code.toLowerCase().includes(s) || (c.title || "").toLocaleLowerCase("tr").includes(s) || (c.label || "").toLocaleLowerCase("tr").includes(s);
    });
  }, [rows, q, type]);

  const sales = rows.reduce((s, c) => s + (c.sales || 0), 0);
  const used = rows.reduce((s, c) => s + (c.used || 0), 0);

  async function save() {
    if (!edit) return;
    if (!edit.code.trim()) {
      setMsg("Kod gerekli");
      return;
    }
    if (edit.type === "gift" && !edit.productSlugs[0]) {
      setMsg("Hediye ürün seçin");
      return;
    }
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/campaigns", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...edit, oldCode, firstOrder: edit.type === "first" || edit.firstOrder }),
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

  async function toggle(c: Campaign) {
    await fetch(`/api/campaigns/${encodeURIComponent(c.code)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !c.active }),
    });
    load();
  }

  async function remove(code: string) {
    if (!confirm("Kupon silinsin mi?")) return;
    await fetch(`/api/campaigns/${encodeURIComponent(code)}`, { method: "DELETE", credentials: "include" });
    if (edit?.code === code) setEdit(null);
    load();
  }

  async function share(code: string) {
    const url = `${location.origin}/sepet?kupon=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(`${code} — ${url}`);
      setMsg(`${code} kopyalandı`);
    } catch {
      setMsg(code);
    }
  }

  function startNew() {
    setOldCode("");
    setEdit(emptyCampaign());
    setMsg("");
  }

  function startEdit(c: Campaign) {
    setOldCode(c.code);
    setEdit({ ...c });
    setMsg("");
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Kampanyalar</h1>
          <p className="ps-sub">
            {num(rows.length)} kupon · {num(used)} kullanım · {tl(sales)} satış
          </p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn ps-btn-dark" onClick={startNew}>
            <Plus size={15} /> Yeni kupon
          </button>
        </div>
      </div>

      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <div className="ps-toolbar" style={{ marginBottom: 14 }}>
        <label className="ps-search">
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kupon ara" />
        </label>
        <select className="ps-select" style={{ marginTop: 0, width: "auto" }} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">Tüm türler</option>
          {CAMP_TYPES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
      </div>

      {edit && (
        <article className="ps-card" style={{ marginBottom: 16 }}>
          <h2>{oldCode ? `Düzenle · ${oldCode}` : "Yeni kupon"}</h2>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Kod</label>
              <input className="ps-input" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} placeholder="INDIRIM10" />
            </div>
            <div>
              <label className="ps-lab">{edit.type === "gift" ? "Hediye koşulu" : "Başlık"}</label>
              <input
                className="ps-input"
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                placeholder={edit.type === "gift" ? "Örn. 500 ₺ üzeri sepete hediye" : ""}
              />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Tür</label>
              <select
                className="ps-select"
                value={edit.type}
                onChange={(e) => {
                  const t = e.target.value;
                  setEdit({
                    ...edit,
                    type: t,
                    firstOrder: t === "first",
                    autoApply: t === "gift" ? true : edit.autoApply,
                    minCart: t === "gift" && !edit.minCart ? 500 : edit.minCart,
                    productSlugs: t === "gift" ? edit.productSlugs.slice(0, 1) : edit.productSlugs,
                  });
                }}
              >
                {CAMP_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="ps-lab">İndirim biçimi</label>
              <select
                className="ps-select"
                value={edit.valueKind}
                disabled={edit.type === "free_ship" || edit.type === "bulk" || edit.type === "gift"}
                onChange={(e) => setEdit({ ...edit, valueKind: e.target.value as "percent" | "fixed" })}
              >
                <option value="percent">Yüzde</option>
                <option value="fixed">Sabit tutar (₺)</option>
              </select>
            </div>
          </div>
          {edit.type === "bulk" && (
            <div>
              <label className="ps-lab">Katmanlar (adet / yüzde)</label>
              {(edit.tiers || []).map((t, i) => (
                <div key={i} className="ps-split" style={{ marginBottom: 8 }}>
                  <input
                    className="ps-input"
                    type="number"
                    min={2}
                    value={t.qty}
                    onChange={(e) => {
                      const tiers = [...(edit.tiers || [])];
                      tiers[i] = { ...tiers[i], qty: Number(e.target.value) };
                      setEdit({ ...edit, tiers });
                    }}
                    placeholder="Adet"
                  />
                  <input
                    className="ps-input"
                    type="number"
                    min={1}
                    max={90}
                    value={t.value}
                    onChange={(e) => {
                      const tiers = [...(edit.tiers || [])];
                      tiers[i] = { ...tiers[i], value: Number(e.target.value) };
                      setEdit({ ...edit, tiers });
                    }}
                    placeholder="%"
                  />
                  <button
                    type="button"
                    className="ps-btn"
                    onClick={() => setEdit({ ...edit, tiers: (edit.tiers || []).filter((_, j) => j !== i) })}
                  >
                    Sil
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="ps-btn"
                onClick={() => setEdit({ ...edit, tiers: [...(edit.tiers || []), { qty: 4, value: 20 }] })}
              >
                Katman ekle
              </button>
              <label className="ps-check" style={{ marginTop: 12 }}>
                <input type="checkbox" checked={edit.autoApply !== false} onChange={(e) => setEdit({ ...edit, autoApply: e.target.checked })} />
                Sepette otomatik uygula (müşteri kod yazmaz)
              </label>
              <p className="ps-sub">İsteğe ürün seçersen yalnızca o ürünlerin adedi sayılır. Boşsa tüm sepet.</p>
              <div className="ps-pick">
                {prods.map((p) => (
                  <label key={p.slug} className="ps-check">
                    <input
                      type="checkbox"
                      checked={edit.productSlugs.includes(p.slug)}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          productSlugs: e.target.checked
                            ? [...edit.productSlugs, p.slug]
                            : edit.productSlugs.filter((s) => s !== p.slug),
                        })
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          {edit.type !== "free_ship" && edit.type !== "bulk" && edit.type !== "gift" && (
            <div className="ps-split">
              <div>
                <label className="ps-lab">{edit.valueKind === "fixed" ? "Tutar (₺)" : "Yüzde"}</label>
                <input className="ps-input" type="number" value={edit.value} onChange={(e) => setEdit({ ...edit, value: Number(e.target.value) })} />
              </div>
              <div>
                <label className="ps-lab">Min. sepet (₺)</label>
                <input className="ps-input" type="number" value={edit.minCart} onChange={(e) => setEdit({ ...edit, minCart: Number(e.target.value) })} />
              </div>
            </div>
          )}
          {edit.type === "gift" && (
            <div>
              <div>
                <label className="ps-lab">Sepet tutarı (₺)</label>
                <input className="ps-input" type="number" min={0} value={edit.minCart} onChange={(e) => setEdit({ ...edit, minCart: Number(e.target.value) })} />
                <p className="ps-sub">Bu tutarın üzerindeki sepete hediye ürün eklenir.</p>
              </div>
              <label className="ps-lab">Hediye ürün</label>
              <div className="ps-pick">
                {prods.map((p) => (
                  <label key={p.slug} className="ps-check">
                    <input
                      type="radio"
                      name="gift-product"
                      checked={edit.productSlugs[0] === p.slug}
                      onChange={() => setEdit({ ...edit, productSlugs: [p.slug] })}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
              {!edit.productSlugs[0] && <p className="ps-sub is-warn">Bir hediye ürün seçin</p>}
            </div>
          )}
          {edit.type === "free_ship" && (
            <div>
              <label className="ps-lab">Min. sepet (₺)</label>
              <input className="ps-input" type="number" value={edit.minCart} onChange={(e) => setEdit({ ...edit, minCart: Number(e.target.value) })} />
            </div>
          )}
          {edit.type === "product" && (
            <div>
              <label className="ps-lab">Ürünler</label>
              <div className="ps-pick">
                {prods.map((p) => (
                  <label key={p.slug} className="ps-check">
                    <input
                      type="checkbox"
                      checked={edit.productSlugs.includes(p.slug)}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          productSlugs: e.target.checked
                            ? [...edit.productSlugs, p.slug]
                            : edit.productSlugs.filter((s) => s !== p.slug),
                        })
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          {edit.type === "category" && (
            <div>
              <label className="ps-lab">Kategoriler</label>
              <div className="ps-pick">
                {cats.map((c) => (
                  <label key={c.id} className="ps-check">
                    <input
                      type="checkbox"
                      checked={edit.categoryIds.includes(c.id)}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          categoryIds: e.target.checked
                            ? [...edit.categoryIds, c.id]
                            : edit.categoryIds.filter((s) => s !== c.id),
                        })
                      }
                    />
                    {c.title}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="ps-split">
            <div>
              <label className="ps-lab">Başlangıç</label>
              <input className="ps-input" type="date" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} />
            </div>
            <div>
              <label className="ps-lab">Bitiş</label>
              <input className="ps-input" type="date" value={edit.end} onChange={(e) => setEdit({ ...edit, end: e.target.value })} />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Kullanım limiti (0 = sınırsız)</label>
              <input className="ps-input" type="number" value={edit.limit} onChange={(e) => setEdit({ ...edit, limit: Number(e.target.value) })} />
            </div>
            <div>
              <label className="ps-lab">Kullanım / satış (rapor)</label>
              <div className="ps-split">
                <input className="ps-input" type="number" value={edit.used} onChange={(e) => setEdit({ ...edit, used: Number(e.target.value) })} />
                <input className="ps-input" type="number" value={edit.sales} onChange={(e) => setEdit({ ...edit, sales: Number(e.target.value) })} />
              </div>
            </div>
          </div>
          <label className="ps-check" style={{ marginTop: 12 }}>
            <input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
            Aktif
          </label>
          <label className="ps-check">
            <input type="checkbox" checked={edit.firstOrder || edit.type === "first"} onChange={(e) => setEdit({ ...edit, firstOrder: e.target.checked })} />
            Yalnızca ilk alışveriş
          </label>
          <div className="ps-head-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ps-btn" onClick={() => setEdit(null)}>Vazgeç</button>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>
              {busy ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        </article>
      )}

      <div className="ps-coup-grid">
        {filtered.map((c) => (
          <article key={c.code} className={"ps-coup" + (c.active ? "" : " is-off")}>
            <div className="ps-coup-top">
              <span className="ps-coup-ico">{c.type === "gift" ? <Gift size={16} /> : <TicketPercent size={16} />}</span>
              <strong>{c.code}</strong>
              <button type="button" className={"ps-switch" + (c.active ? " is-on" : "")} onClick={() => toggle(c)} />
            </div>
            <p className="ps-sub">{c.label || c.title}</p>
            <div className="ps-coup-stats">
              <div>
                <span className="ps-k">Satış</span>
                <b>{tl(c.sales)}</b>
              </div>
              <div>
                <span className="ps-k">Kullanım</span>
                <b>{c.used}{c.limit ? ` / ${c.limit}` : ""}</b>
              </div>
              <div>
                <span className="ps-k">Geçerlilik</span>
                <b>{validLabel(c)}</b>
              </div>
            </div>
            <div className="ps-coup-act">
              <button type="button" className="ps-btn" onClick={() => share(c.code)}>
                <Copy size={14} /> Paylaş
              </button>
              <button type="button" className="ps-btn" onClick={() => startEdit(c)}>Düzenle</button>
              <button type="button" className="ps-icon-btn is-danger" onClick={() => remove(c.code)}>
                <Trash2 size={14} />
              </button>
            </div>
          </article>
        ))}
        {!filtered.length && <p className="ps-empty">Kupon yok</p>}
      </div>
    </div>
  );
}
