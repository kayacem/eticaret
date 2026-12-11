import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ExternalLink, Pencil, Plus, Printer, Search, Star, Trash2 } from "lucide-react";
import { sellPrice, type CatalogProduct, type Cat } from "../catalog/types";
import { tl } from "./format";
import ImportUrl from "./ImportUrl";

const PAGE = 10;

export default function Products() {
  const nav = useNavigate();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("sort");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);

  function load() {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setProducts(d.products || []);
        setCats(d.categories || []);
      })
      .catch(() => {});
  }

  useEffect(load, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    let list = products.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (cat !== "all" && p.categoryId !== cat && p.subcategoryId !== cat) return false;
      if (!s) return true;
      return (
        p.name.toLocaleLowerCase("tr").includes(s) ||
        p.slug.includes(s) ||
        p.sku.toLocaleLowerCase("tr").includes(s) ||
        p.barcode.includes(s)
      );
    });
    list = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "tr");
      if (sort === "price") return sellPrice(b) - sellPrice(a);
      if (sort === "stock") return a.stock - b.stock;
      return a.sort - b.sort || a.name.localeCompare(b.name, "tr");
    });
    return list;
  }, [products, q, status, cat, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const safePage = Math.min(page, pages);
  const slice = filtered.slice((safePage - 1) * PAGE, safePage * PAGE);
  const catName = (id: string) => cats.find((c) => c.id === id)?.title || id || "—";

  async function toggle(p: CatalogProduct, field: "status" | "featured") {
    const body =
      field === "status"
        ? { status: p.status === "published" ? "draft" : "published" }
        : { featured: !p.featured };
    await fetch(`/api/catalog/product/${encodeURIComponent(p.slug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    load();
  }

  async function remove(slug: string) {
    if (!confirm("Ürün silinsin mi?")) return;
    await fetch(`/api/catalog/product/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      credentials: "include",
    });
    load();
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Ürünler</h1>
          <p className="ps-sub">Stok, fiyat, varyant ve yayın durumu</p>
        </div>
        <div className="ps-head-actions">
          {picked.length > 0 && (
            <>
              <Link to={`/ps-admin/ilan?slugs=${encodeURIComponent(picked.join(","))}`} className="ps-btn">
                Pazaryerine ilan
              </Link>
              <button
                type="button"
                className="ps-btn"
                onClick={() => window.open(`/api/labels/products?slugs=${encodeURIComponent(picked.join(","))}&qty=1`, "_blank", "noopener")}
              >
                <Printer size={15} /> {picked.length} etiket bas
              </button>
            </>
          )}
          <Link to={picked.length ? `/ps-admin/urunler/toplu?slugs=${encodeURIComponent(picked.join(","))}` : "/ps-admin/urunler/toplu"} className="ps-btn">
            Toplu işlem
          </Link>
          <Link to="/ps-admin/urunler/yeni" className="ps-btn ps-btn-dark">
            <Plus size={15} /> Yeni ürün
          </Link>
        </div>
      </div>

      <ImportUrl />

      <article className="ps-card">
        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={15} />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Ürün, SKU, barkod"
            />
          </label>
          <div className="ps-filters">
            <select
              className="ps-select"
              style={{ marginTop: 0, width: "auto" }}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Tümü</option>
              <option value="published">Yayında</option>
              <option value="draft">Taslak</option>
            </select>
            <select
              className="ps-select"
              style={{ marginTop: 0, width: "auto" }}
              value={cat}
              onChange={(e) => {
                setCat(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Kategori</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              className="ps-select"
              style={{ marginTop: 0, width: "auto" }}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="sort">Sıra</option>
              <option value="name">Ad</option>
              <option value="price">Fiyat</option>
              <option value="stock">Stok</option>
            </select>
          </div>
        </div>

        <div className="ps-table-wrap">
          <table className="ps-table ps-table-click">
            <thead>
              <tr>
                <th />
                <th>Ürün</th>
                <th>Durum</th>
                <th>Fiyat</th>
                <th>İndirim</th>
                <th>Satış</th>
                <th>Stok</th>
                <th>SKU</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {slice.map((p) => {
                const sale = sellPrice(p);
                const disc = p.salePrice > 0 && p.salePrice < p.price;
                return (
                  <tr key={p.slug} onClick={() => nav(`/ps-admin/urunler/${p.slug}`)}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={picked.includes(p.slug)}
                        onChange={() => setPicked((x) => (x.includes(p.slug) ? x.filter((s) => s !== p.slug) : [...x, p.slug]))}
                      />
                    </td>
                    <td>
                      <div className="ps-prod">
                        {p.images[0] ? <img src={p.images[0]} alt="" /> : <span className="ps-thumb-empty" />}
                        <span>
                          {p.name}
                          {p.featured && <Star size={12} className="ps-star" />}
                          <em>
                            {catName(p.subcategoryId || p.categoryId)}
                            {p.volume ? ` · ${p.volume}` : ""}
                          </em>
                        </span>
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={"ps-switch" + (p.status === "published" ? " is-on" : "")}
                        onClick={() => toggle(p, "status")}
                        title={p.status === "published" ? "Yayında" : "Taslak"}
                      />
                    </td>
                    <td>{tl(p.price)}</td>
                    <td>{disc ? tl(p.price - p.salePrice) : "—"}</td>
                    <td>{tl(sale)}</td>
                    <td>
                      <span className={p.stock <= p.low ? "ps-sub is-warn" : ""}>{p.stock}</span>
                    </td>
                    <td className="ps-mono">{p.sku || "—"}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="ps-row-act">
                        <a href={`/urun/${p.slug}`} target="_blank" rel="noopener noreferrer" className="ps-icon-btn" title="Sitede gör">
                          <ExternalLink size={14} />
                        </a>
                        <button type="button" className="ps-icon-btn" onClick={() => toggle(p, "featured")} title="Öne çıkan">
                          <Star size={14} fill={p.featured ? "#111" : "none"} />
                        </button>
                        <Link to={`/ps-admin/urunler/${p.slug}`} className="ps-icon-btn" title="Düzenle">
                          <Pencil size={14} />
                        </Link>
                        <button type="button" className="ps-icon-btn is-danger" onClick={() => remove(p.slug)} title="Sil">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!slice.length && (
                <tr>
                  <td colSpan={8} className="ps-empty">
                    Ürün yok
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="ps-pager">
          <span>
            {filtered.length} ürün · sayfa {safePage}/{pages}
          </span>
          <div className="ps-pager-btns">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((n) => n - 1)}>
              <ChevronLeft size={14} />
            </button>
            <em>{safePage}</em>
            <button type="button" disabled={safePage >= pages} onClick={() => setPage((n) => n + 1)}>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
