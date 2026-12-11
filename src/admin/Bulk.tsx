import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Pencil, Search } from "lucide-react";
import { type CatalogProduct, type Cat } from "../catalog/types";

type Draft = {
  slug: string;
  name: string;
  price: number;
  stock: number;
  categoryId: string;
  description: string;
  status: "published" | "draft";
  images: string[];
};

function rowOf(p: CatalogProduct): Draft {
  return {
    slug: p.slug,
    name: p.name,
    price: p.price,
    stock: p.stock,
    categoryId: p.subcategoryId || p.categoryId,
    description: p.description || "",
    status: p.status,
    images: p.images || [],
  };
}

export default function Bulk() {
  const [params] = useSearchParams();
  const preset = (params.get("slugs") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const [cats, setCats] = useState<Cat[]>([]);
  const [rows, setRows] = useState<Draft[]>([]);
  const [picked, setPicked] = useState<string[]>(preset);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [priceVal, setPriceVal] = useState("");
  const [pricePct, setPricePct] = useState("");
  const [stockVal, setStockVal] = useState("");
  const [stockDelta, setStockDelta] = useState("");
  const [catVal, setCatVal] = useState("");
  const [find, setFind] = useState("");
  const [repl, setRepl] = useState("");
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  function load() {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list: CatalogProduct[] = d.products || [];
        setCats(d.categories || []);
        setRows(list.map(rowOf));
        setDirty(new Set());
      })
      .catch(() => {});
  }

  useEffect(load, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return rows.filter((p) => {
      if (!s) return true;
      return p.name.toLocaleLowerCase("tr").includes(s) || p.slug.includes(s) || p.description.toLocaleLowerCase("tr").includes(s);
    });
  }, [rows, q]);

  const allOn = filtered.length > 0 && filtered.every((p) => picked.includes(p.slug));
  const target = picked.length ? picked : [];

  function setRow(slug: string, patch: Partial<Draft>) {
    setRows((list) => list.map((r) => (r.slug === slug ? { ...r, ...patch } : r)));
    setDirty((d) => new Set(d).add(slug));
  }

  function toggleAll() {
    setPicked(allOn ? picked.filter((s) => !filtered.some((p) => p.slug === s)) : [...new Set([...picked, ...filtered.map((p) => p.slug)])]);
  }

  async function apply(patch: Record<string, unknown>) {
    if (!target.length) {
      setMsg("Önce ürün seçin");
      return;
    }
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/catalog/bulk", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs: target, patch }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg(d.error === "secim" ? "Ürün seçin" : "Kayıt başarısız");
      return;
    }
    setMsg(`${d.count} ürün güncellendi`);
    load();
  }

  async function saveDirty() {
    const items = rows.filter((r) => dirty.has(r.slug)).map((r) => ({
      slug: r.slug,
      name: r.name,
      price: r.price,
      stock: r.stock,
      categoryId: r.categoryId,
      description: r.description,
      status: r.status,
    }));
    if (!items.length) return;
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/catalog/bulk", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("Kayıt başarısız");
      return;
    }
    setMsg(`${d.count} satır kaydedildi`);
    load();
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <Link to="/ps-admin/urunler" className="ps-sub">
            ← Ürünler
          </Link>
          <h1>Toplu işlemler</h1>
          <p className="ps-sub">Fiyat, stok, kategori, metin ve durumu tek seferde güncelleyin.</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy || dirty.size === 0} onClick={saveDirty}>
            {busy ? "Kaydediliyor…" : `Satırları kaydet${dirty.size ? ` (${dirty.size})` : ""}`}
          </button>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <article className="ps-card">
        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün ara" />
          </label>
          <span className="ps-sub">{picked.length} seçili · {filtered.length} görünür</span>
        </div>

        {picked.length > 0 && (
          <div className="ps-bulk ps-bulk-edit">
            <span>{picked.length} ürün</span>
            <label>
              Fiyat
              <input className="ps-bulk-in" type="number" value={priceVal} onChange={(e) => setPriceVal(e.target.value)} placeholder="₺" />
            </label>
            <button type="button" className="ps-btn" disabled={busy || priceVal === ""} onClick={() => apply({ price: Number(priceVal) })}>
              Uygula
            </button>
            <label>
              %
              <input className="ps-bulk-in" type="number" value={pricePct} onChange={(e) => setPricePct(e.target.value)} placeholder="+10" />
            </label>
            <button type="button" className="ps-btn" disabled={busy || pricePct === ""} onClick={() => apply({ pricePercent: Number(pricePct) })}>
              Zam/indirim
            </button>
            <label>
              Stok
              <input className="ps-bulk-in" type="number" value={stockVal} onChange={(e) => setStockVal(e.target.value)} />
            </label>
            <button type="button" className="ps-btn" disabled={busy || stockVal === ""} onClick={() => apply({ stock: Number(stockVal) })}>
              Ayarla
            </button>
            <label>
              ±
              <input className="ps-bulk-in" type="number" value={stockDelta} onChange={(e) => setStockDelta(e.target.value)} />
            </label>
            <button type="button" className="ps-btn" disabled={busy || stockDelta === ""} onClick={() => apply({ stockDelta: Number(stockDelta) })}>
              Ekle
            </button>
            <select className="ps-select" style={{ margin: 0, width: 160 }} value={catVal} onChange={(e) => setCatVal(e.target.value)}>
              <option value="">Kategori</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parentId ? "— " : ""}
                  {c.title}
                </option>
              ))}
            </select>
            <button type="button" className="ps-btn" disabled={busy || !catVal} onClick={() => apply({ categoryId: catVal })}>
              Kategori
            </button>
            <label>
              Metin
              <input className="ps-bulk-in" style={{ width: 110 }} value={find} onChange={(e) => setFind(e.target.value)} placeholder="bul" />
            </label>
            <input className="ps-bulk-in" style={{ width: 110 }} value={repl} onChange={(e) => setRepl(e.target.value)} placeholder="değiştir" />
            <button type="button" className="ps-btn" disabled={busy || !find} onClick={() => apply({ textReplace: find, textWith: repl })}>
              Değiştir
            </button>
            <button type="button" className="ps-btn" disabled={busy} onClick={() => apply({ status: "published" })}>
              Yayına al
            </button>
            <button type="button" className="ps-btn" disabled={busy} onClick={() => apply({ status: "draft" })}>
              Taslak
            </button>
          </div>
        )}

        <div className="ps-table-wrap">
          <table className="ps-table">
            <thead>
              <tr>
                <th>
                  <input type="checkbox" checked={allOn} onChange={toggleAll} />
                </th>
                <th>Ürün</th>
                <th>Fiyat</th>
                <th>Stok</th>
                <th>Kategori</th>
                <th>Metin</th>
                <th>Durum</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const on = picked.includes(p.slug);
                return (
                  <tr key={p.slug} className={on ? "is-on" : ""}>
                    <td>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setPicked((x) => (x.includes(p.slug) ? x.filter((s) => s !== p.slug) : [...x, p.slug]))}
                      />
                    </td>
                    <td>
                      <div className="ps-prod">
                        {p.images[0] ? <img src={p.images[0]} alt="" /> : <span className="ps-thumb-empty" />}
                        <span>
                          <input
                            className="ps-bulk-in"
                            style={{ width: 180 }}
                            value={p.name}
                            onChange={(e) => setRow(p.slug, { name: e.target.value })}
                          />
                        </span>
                      </div>
                    </td>
                    <td>
                      <input
                        className="ps-bulk-in"
                        type="number"
                        value={p.price}
                        onChange={(e) => setRow(p.slug, { price: Number(e.target.value) })}
                      />
                    </td>
                    <td>
                      <input
                        className="ps-bulk-in"
                        type="number"
                        value={p.stock}
                        onChange={(e) => setRow(p.slug, { stock: Number(e.target.value) })}
                      />
                    </td>
                    <td>
                      <select
                        className="ps-select"
                        style={{ margin: 0, width: 150 }}
                        value={p.categoryId}
                        onChange={(e) => setRow(p.slug, { categoryId: e.target.value })}
                      >
                        <option value="">—</option>
                        {cats.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.parentId ? "— " : ""}
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="ps-bulk-in"
                        style={{ width: 180 }}
                        value={p.description}
                        onChange={(e) => setRow(p.slug, { description: e.target.value })}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className={"ps-switch" + (p.status === "published" ? " is-on" : "")}
                        onClick={() => setRow(p.slug, { status: p.status === "published" ? "draft" : "published" })}
                        title={p.status === "published" ? "Yayında" : "Taslak"}
                      />
                    </td>
                    <td>
                      <Link to={`/ps-admin/urunler/${p.slug}`} className="ps-icon-btn" title="Düzenle">
                        <Pencil size={14} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={8} className="ps-empty">
                    Ürün yok
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
