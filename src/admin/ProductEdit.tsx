import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, ExternalLink, ImagePlus, Plus, Printer, Trash2, Upload, X } from "lucide-react";
import { emptyProduct, type CatalogProduct, type Cat } from "../catalog/types";
import { pingSetup } from "./setup";
import { uploadMedia } from "./upload";
import ImportUrl from "./ImportUrl";
import { ProductIlan } from "./Ilan";

export default function ProductEdit() {
  const { slug } = useParams();
  const nav = useNavigate();
  const isNew = !slug || slug === "yeni";
  const [p, setP] = useState<CatalogProduct>(emptyProduct());
  const [cats, setCats] = useState<Cat[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [oldSlug, setOldSlug] = useState("");
  const [ok, setOk] = useState<{ name: string; slug: string; published: boolean; created: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setCats(d.categories || []);
        if (!isNew) {
          const found = (d.products || []).find((x: CatalogProduct) => x.slug === slug);
          if (found) {
            setP(found);
            setOldSlug(found.slug);
          }
        }
      })
      .catch(() => {});
  }, [slug, isNew]);

  const parents = cats.filter((c) => !c.parentId);
  const subs = cats.filter((c) => c.parentId && (!p.categoryId || c.parentId === p.categoryId));

  function set<K extends keyof CatalogProduct>(k: K, v: CatalogProduct[K]) {
    setP((prev) => ({ ...prev, [k]: v }));
  }

  function lines(v: string) {
    return v.split("\n").map((x) => x.trim()).filter(Boolean);
  }

  async function onFile(file: File | undefined, kind: "image" | "video") {
    if (!file) return;
    setBusy(true);
    setMsg("");
    try {
      const url = await uploadMedia(file, "product");
      if (kind === "video") set("video", url);
      else set("images", [...p.images, url].slice(0, 8));
    } catch {
      setMsg("Yükleme başarısız");
    }
    setBusy(false);
  }

  async function save(status?: "published" | "draft") {
    setBusy(true);
    setMsg("");
    setOk(null);
    const body = { ...p, status: status || p.status, kind: p.kind || p.categoryId };
    if (!body.name.trim()) {
      setBusy(false);
      setMsg("Ürün adı gerekli");
      return;
    }
    const created = isNew;
    const q = oldSlug ? `?old=${encodeURIComponent(oldSlug)}` : "";
    const r = await fetch(`/api/catalog/product${q}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("Kayıt başarısız");
      return;
    }
    const published = d.product.status === "published";
    setOk({ name: d.product.name, slug: d.product.slug, published, created });
    pingSetup();
    if (created) {
      setP(emptyProduct());
      setOldSlug("");
      if (slug !== "yeni") nav("/ps-admin/urunler/yeni", { replace: true });
      return;
    }
    setP(d.product);
    setOldSlug(d.product.slug);
    if (d.product.slug !== slug) nav(`/ps-admin/urunler/${d.product.slug}`, { replace: true });
  }

  async function remove() {
    if (!oldSlug || !confirm("Ürün silinsin mi?")) return;
    await fetch(`/api/catalog/product/${encodeURIComponent(oldSlug)}`, {
      method: "DELETE",
      credentials: "include",
    });
    nav("/ps-admin/urunler");
  }

  const benefitsText = useMemo(() => p.benefits.join("\n"), [p.benefits]);
  const useText = useMemo(() => p.use.join("\n"), [p.use]);
  const warnText = useMemo(() => p.warnings.join("\n"), [p.warnings]);

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <Link to="/ps-admin/urunler" className="ps-sub">
            ← Ürünler
          </Link>
          <h1>{isNew ? "Yeni ürün" : p.name || "Ürün"}</h1>
        </div>
        <div className="ps-head-actions">
          {!isNew && p.slug && (
            <>
              <button
                type="button"
                className="ps-btn"
                onClick={() => window.open(`/api/labels/products?slugs=${encodeURIComponent(p.slug)}&qty=1`, "_blank", "noopener")}
              >
                <Printer size={15} /> Etiket
              </button>
              <a href={`/urun/${p.slug}`} target="_blank" rel="noopener noreferrer" className="ps-btn">
                <ExternalLink size={15} /> Sitede gör
              </a>
            </>
          )}
          {!isNew && (
            <button type="button" className="ps-btn" onClick={remove}>
              Sil
            </button>
          )}
          <button type="button" disabled={busy} className="ps-btn" onClick={() => save("draft")}>
            Taslak
          </button>
          <button type="button" disabled={busy} className="ps-btn ps-btn-dark" onClick={() => save("published")}>
            {busy ? "Kaydediliyor…" : "Yayınla"}
          </button>
        </div>
      </div>
      {ok && (
        <div className={"ps-save-ok" + (ok.published ? "" : " is-draft")} role="status">
          <span className="ps-save-ok-ico"><Check size={16} strokeWidth={2.4} /></span>
          <div>
            <b>{ok.created ? (ok.published ? "Ürün eklendi ve yayınlandı" : "Ürün taslak olarak eklendi") : ok.published ? "Değişiklikler yayınlandı" : "Taslak kaydedildi"}</b>
            <p>
              <strong>{ok.name}</strong>
              {ok.published ? " sitede yayında." : " taslak olarak duruyor."}
              {ok.created ? " Form yeni ürün için temizlendi." : ""}
            </p>
          </div>
          <div className="ps-save-ok-act">
            {ok.published && (
              <a href={`/urun/${ok.slug}`} target="_blank" rel="noopener noreferrer" className="ps-btn">
                Sitede gör
              </a>
            )}
            <Link to={`/ps-admin/urunler/${ok.slug}`} className="ps-btn">Düzenle</Link>
            <Link to="/ps-admin/urunler" className="ps-btn">Liste</Link>
            <button type="button" className="ps-icon-btn" aria-label="Kapat" onClick={() => setOk(null)}>
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      {msg && <p className="ps-sub is-warn" style={{ marginBottom: 14 }}>{msg}</p>}

      {isNew && (
        <ImportUrl
          onFilled={(next) => {
            setP((prev) => ({ ...prev, ...next, images: next.images?.length ? next.images : prev.images }));
          }}
        />
      )}

      <div className="ps-editor">
        <div className="ps-editor-main">
          <article className="ps-card">
            <h2>Görseller ve video</h2>
            <div className="ps-gallery">
              {p.images.map((src, i) => (
                <div key={src + i} className={"ps-gal-item" + (i === 0 ? " is-main" : "")}>
                  <img src={src} alt="" />
                  <button type="button" onClick={() => set("images", p.images.filter((_, j) => j !== i))}>
                    ×
                  </button>
                </div>
              ))}
              {p.images.length < 8 && (
                <label className="ps-gal-add">
                  <ImagePlus size={22} />
                  <span>Görsel ekle</span>
                  <input type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0], "image")} />
                </label>
              )}
            </div>
            <label className="ps-lab">Video (mp4/webm veya URL)</label>
            <div className="ps-row">
              <input className="ps-input" value={p.video} onChange={(e) => set("video", e.target.value)} placeholder="https://…" />
              <label className="ps-btn">
                <Upload size={14} />
                <input type="file" accept="video/mp4,video/webm" hidden onChange={(e) => onFile(e.target.files?.[0], "video")} />
              </label>
            </div>
            {p.video && (p.video.endsWith(".mp4") || p.video.endsWith(".webm") ? (
              <video src={p.video} controls className="ps-video" />
            ) : (
              <p className="ps-sub">{p.video}</p>
            ))}
          </article>

          <article className="ps-card">
            <h2>Açıklama</h2>
            <label className="ps-lab">Kısa açıklama</label>
            <textarea className="ps-input ps-area" rows={3} value={p.description} onChange={(e) => set("description", e.target.value)} />
            <label className="ps-lab">İçerik</label>
            <textarea className="ps-input ps-area" rows={5} value={p.content} onChange={(e) => set("content", e.target.value)} />
            <label className="ps-lab">Kullanım yöntemi</label>
            <input className="ps-input" value={p.method} onChange={(e) => set("method", e.target.value)} />
            <div className="ps-split">
              <div>
                <label className="ps-lab">Faydalar (satır satır)</label>
                <textarea className="ps-input ps-area" rows={5} value={benefitsText} onChange={(e) => set("benefits", lines(e.target.value))} />
              </div>
              <div>
                <label className="ps-lab">Kullanım (satır satır)</label>
                <textarea className="ps-input ps-area" rows={5} value={useText} onChange={(e) => set("use", lines(e.target.value))} />
              </div>
            </div>
            <label className="ps-lab">Uyarılar</label>
            <textarea className="ps-input ps-area" rows={3} value={warnText} onChange={(e) => set("warnings", lines(e.target.value))} />
          </article>

          <article className="ps-card">
            <h2>Özellikler</h2>
            {p.attrs.map((a, i) => (
              <div key={i} className="ps-row" style={{ marginTop: 8 }}>
                <input className="ps-input" placeholder="Özellik" value={a.k} onChange={(e) => {
                  const next = [...p.attrs];
                  next[i] = { ...a, k: e.target.value };
                  set("attrs", next);
                }} />
                <input className="ps-input" placeholder="Değer" value={a.v} onChange={(e) => {
                  const next = [...p.attrs];
                  next[i] = { ...a, v: e.target.value };
                  set("attrs", next);
                }} />
                <button type="button" className="ps-icon-btn is-danger" onClick={() => set("attrs", p.attrs.filter((_, j) => j !== i))}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button type="button" className="ps-btn" style={{ marginTop: 10 }} onClick={() => set("attrs", [...p.attrs, { k: "", v: "" }])}>
              <Plus size={14} /> Özellik
            </button>
          </article>

          <article className="ps-card">
            <h2>Varyantlar</h2>
            <p className="ps-sub">Renk, beden, ölçü, malzeme — her seçeneğin kendi fiyatı ve stoğu olabilir.</p>
            {p.variants.map((v, vi) => (
              <div key={vi} className="ps-variant">
                <div className="ps-row">
                  <input className="ps-input" value={v.name} onChange={(e) => {
                    const next = [...p.variants];
                    next[vi] = { ...v, name: e.target.value };
                    set("variants", next);
                  }} placeholder="Grup adı (Renk, Ölçü…)" />
                  <button type="button" className="ps-icon-btn is-danger" onClick={() => set("variants", p.variants.filter((_, j) => j !== vi))}>
                    <Trash2 size={14} />
                  </button>
                </div>
                {v.options.map((o, oi) => (
                  <div key={oi} className="ps-row ps-var-opt">
                    <input className="ps-input" placeholder="Etiket" value={o.label} onChange={(e) => {
                      const next = [...p.variants];
                      const opts = [...v.options];
                      opts[oi] = { ...o, label: e.target.value };
                      next[vi] = { ...v, options: opts };
                      set("variants", next);
                    }} />
                    <input className="ps-input" type="number" placeholder="Fiyat" value={o.price || ""} onChange={(e) => {
                      const next = [...p.variants];
                      const opts = [...v.options];
                      opts[oi] = { ...o, price: Number(e.target.value) };
                      next[vi] = { ...v, options: opts };
                      set("variants", next);
                    }} />
                    <input className="ps-input" placeholder="SKU" value={o.sku} onChange={(e) => {
                      const next = [...p.variants];
                      const opts = [...v.options];
                      opts[oi] = { ...o, sku: e.target.value };
                      next[vi] = { ...v, options: opts };
                      set("variants", next);
                    }} />
                    <input className="ps-input" type="number" placeholder="Stok" value={o.stock || ""} onChange={(e) => {
                      const next = [...p.variants];
                      const opts = [...v.options];
                      opts[oi] = { ...o, stock: Number(e.target.value) };
                      next[vi] = { ...v, options: opts };
                      set("variants", next);
                    }} />
                    <button type="button" className="ps-icon-btn is-danger" onClick={() => {
                      const next = [...p.variants];
                      next[vi] = { ...v, options: v.options.filter((_, j) => j !== oi) };
                      set("variants", next);
                    }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="ps-btn"
                  onClick={() => {
                    const next = [...p.variants];
                    next[vi] = { ...v, options: [...v.options, { id: "", label: "", price: p.price, sku: "", stock: 0 }] };
                    set("variants", next);
                  }}
                >
                  <Plus size={14} /> Seçenek
                </button>
              </div>
            ))}
            <button
              type="button"
              className="ps-btn"
              onClick={() => set("variants", [...p.variants, { name: "Renk", options: [{ id: "", label: "", price: p.price, sku: "", stock: 0 }] }])}
            >
              <Plus size={14} /> Varyant grubu
            </button>
          </article>
        </div>

        <aside className="ps-editor-side">
          <article className="ps-card">
            <h2>Ürün bilgisi</h2>
            <label className="ps-lab">Ad</label>
            <input className="ps-input" value={p.name} onChange={(e) => set("name", e.target.value)} />
            {p.sourceUrl && (
              <p className="ps-sub" style={{ marginTop: 8 }}>
                Kaynak:{" "}
                <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {p.sourceMarket === "hepsiburada" ? "Hepsiburada" : p.sourceMarket === "trendyol" ? "Trendyol" : "Pazaryeri"}
                </a>
              </p>
            )}
            <label className="ps-lab">Latin / alt ad</label>
            <input className="ps-input" value={p.latin} onChange={(e) => set("latin", e.target.value)} />
            <label className="ps-lab">URL (slug)</label>
            <input className="ps-input" value={p.slug} onChange={(e) => set("slug", e.target.value)} placeholder="otomatik" />
            <label className="ps-lab">Kategori</label>
            <select className="ps-select" value={p.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Seç</option>
              {parents.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <label className="ps-lab">Alt kategori</label>
            <select className="ps-select" value={p.subcategoryId} onChange={(e) => {
              const id = e.target.value;
              const sub = cats.find((c) => c.id === id);
              setP((prev) => ({ ...prev, subcategoryId: id, categoryId: sub?.parentId || prev.categoryId }));
            }}>
              <option value="">Yok</option>
              {subs.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <div className="ps-split">
              <div>
                <label className="ps-lab">Fiyat</label>
                <input className="ps-input" type="number" value={p.price || ""} onChange={(e) => set("price", Number(e.target.value))} />
              </div>
              <div>
                <label className="ps-lab">İndirimli fiyat</label>
                <input className="ps-input" type="number" value={p.salePrice || ""} onChange={(e) => set("salePrice", Number(e.target.value))} />
              </div>
            </div>
            <div className="ps-split">
              <div>
                <label className="ps-lab">SKU</label>
                <input className="ps-input" value={p.sku} onChange={(e) => set("sku", e.target.value)} />
              </div>
              <div>
                <label className="ps-lab">Barkod</label>
                <input className="ps-input" value={p.barcode} onChange={(e) => set("barcode", e.target.value)} />
              </div>
            </div>
            <div className="ps-split">
              <div>
                <label className="ps-lab">Stok</label>
                <input className="ps-input" type="number" value={p.stock} onChange={(e) => set("stock", Number(e.target.value))} />
              </div>
              <div>
                <label className="ps-lab">Kritik stok</label>
                <input className="ps-input" type="number" value={p.low} onChange={(e) => set("low", Number(e.target.value))} />
              </div>
            </div>
            <label className="ps-lab">Stok durumu</label>
            <select className="ps-select" value={p.stockMode || "in_stock"} onChange={(e) => set("stockMode", e.target.value as CatalogProduct["stockMode"])}>
              <option value="in_stock">Stokta</option>
              <option value="out">Stokta yok</option>
              <option value="preorder">Ön sipariş</option>
            </select>
            <label className="ps-lab">Hacim / ölçü</label>
            <input className="ps-input" value={p.volume} onChange={(e) => set("volume", e.target.value)} placeholder="10 ml, 40×40 cm…" />
            <label className="ps-lab">Sıra</label>
            <input className="ps-input" type="number" value={p.sort} onChange={(e) => set("sort", Number(e.target.value))} />
            <label className="ps-check" style={{ marginTop: 14 }}>
              <input type="checkbox" checked={p.featured} onChange={(e) => set("featured", e.target.checked)} />
              Öne çıkan ürün
            </label>
            <label className="ps-check">
              <input type="checkbox" checked={p.status === "published"} onChange={(e) => set("status", e.target.checked ? "published" : "draft")} />
              Yayında
            </label>
          </article>

          <article className="ps-card">
            <h2>SEO</h2>
            <p className="ps-sub">URL: /urun/{p.slug || "…"}</p>
            <label className="ps-lab">Meta title <em className={"ps-seo-n" + (p.seoTitle.length > 60 ? " is-over" : "")}>{p.seoTitle.length}/60</em></label>
            <input className="ps-input" value={p.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
            <label className="ps-lab">Meta description <em className={"ps-seo-n" + (p.seoDesc.length > 160 ? " is-over" : "")}>{p.seoDesc.length}/160</em></label>
            <textarea className="ps-input ps-area" rows={3} value={p.seoDesc} onChange={(e) => set("seoDesc", e.target.value)} />
            <label className="ps-lab">Open Graph görseli</label>
            {p.ogImage && <img src={p.ogImage} alt="" className="ps-cat-preview" />}
            <label className="ps-btn" style={{ marginTop: 8 }}>
              OG görsel
              <input type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { set("ogImage", await uploadMedia(f, "seo")); } catch { setMsg("Yükleme başarısız"); }
              }} />
            </label>
            <input className="ps-input" style={{ marginTop: 8 }} value={p.ogImage} onChange={(e) => set("ogImage", e.target.value)} placeholder="Boşsa ilk ürün görseli" />
            <label className="ps-check" style={{ marginTop: 14 }}>
              <input type="checkbox" checked={p.noindex} onChange={(e) => set("noindex", e.target.checked)} />
              noindex (arama dışı)
            </label>
          </article>
          {!isNew && p.slug && p.status === "published" && <ProductIlan slug={p.slug} />}
        </aside>
      </div>
    </div>
  );
}
