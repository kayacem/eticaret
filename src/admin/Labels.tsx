import { useEffect, useMemo, useState } from "react";
import { Printer, Search } from "lucide-react";
import { tl } from "./format";

type Tpl = {
  size: string;
  showBrand: boolean;
  showName: boolean;
  showSku: boolean;
  showPrice: boolean;
  showAddr: boolean;
  showQty: boolean;
};
type Prod = { slug: string; name: string; sku: string; barcode: string; price: number; salePrice: number; images: string[] };

const SIZE_L: Record<string, string> = {
  "50x30": "50×30 mm (küçük termal)",
  "58x40": "58×40 mm (standart etiket)",
  "100x150": "100×150 mm (kargo / paket)",
  a4: "A4 sayfa (2 sütun)",
};

export default function Labels() {
  const [tpl, setTpl] = useState<Tpl>({
    size: "58x40",
    showBrand: true,
    showName: true,
    showSku: true,
    showPrice: true,
    showAddr: true,
    showQty: true,
  });
  const [sizes, setSizes] = useState(Object.keys(SIZE_L));
  const [products, setProducts] = useState<Prod[]>([]);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [copies, setCopies] = useState(1);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/labels", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d.template) setTpl({ ...tpl, ...d.template });
        if (d.sizes?.length) setSizes(d.sizes);
      })
      .catch(() => {});
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    if (!s) return products;
    return products.filter(
      (p) =>
        p.name.toLocaleLowerCase("tr").includes(s) ||
        (p.sku || "").toLocaleLowerCase("tr").includes(s) ||
        (p.barcode || "").includes(s),
    );
  }, [products, q]);

  const allOn = filtered.length > 0 && filtered.every((p) => picked.includes(p.slug));

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/labels", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tpl),
    });
    setBusy(false);
    setMsg(r.ok ? "Şablon kaydedildi." : "Kaydedilemedi");
  }

  function openPrint(kind: "products") {
    const slugs = picked.length ? picked : filtered.slice(0, 40).map((p) => p.slug);
    if (!slugs.length) {
      setMsg("Ürün seçin");
      return;
    }
    window.open(
      `/api/labels/products?slugs=${encodeURIComponent(slugs.join(","))}&qty=${copies}&size=${encodeURIComponent(tpl.size)}`,
      "_blank",
      "noopener",
    );
    void kind;
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Barkod etiket</h1>
          <p className="ps-sub">Şablonunu kaydet, tek tek veya toplu yazdır</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>
            Şablonu kaydet
          </button>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <article className="ps-card" style={{ marginBottom: 14 }}>
        <h2>Etiket şablonu</h2>
        <label className="ps-lab">Boyut</label>
        <select className="ps-select" value={tpl.size} onChange={(e) => setTpl({ ...tpl, size: e.target.value })}>
          {sizes.map((s) => (
            <option key={s} value={s}>{SIZE_L[s] || s}</option>
          ))}
        </select>
        <div className="ps-split" style={{ marginTop: 8 }}>
          {([
            ["showBrand", "Mağaza adı"],
            ["showName", "Ürün / sipariş adı"],
            ["showSku", "SKU"],
            ["showPrice", "Fiyat"],
            ["showQty", "Adet"],
            ["showAddr", "Adres (sipariş fişi)"],
          ] as const).map(([k, lab]) => (
            <label key={k} className="ps-check">
              <input type="checkbox" checked={!!tpl[k]} onChange={(e) => setTpl({ ...tpl, [k]: e.target.checked })} />
              {lab}
            </label>
          ))}
        </div>
        <p className="ps-sub">Yazdırınca tarayıcı yazıcı penceresi açılır. Termal yazıcıda kağıt boyutunu etikete göre seçin.</p>
      </article>

      <article className="ps-card">
        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün, SKU, barkod" />
          </label>
          <div className="ps-filters">
            <label className="ps-check" style={{ margin: 0 }}>
              Adet
              <input
                className="ps-input"
                type="number"
                min={1}
                max={20}
                value={copies}
                onChange={(e) => setCopies(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                style={{ width: 72, margin: 0 }}
              />
            </label>
            <button type="button" className="ps-btn ps-btn-dark" onClick={() => openPrint("products")}>
              <Printer size={15} /> {picked.length ? `${picked.length} ürünü bas` : "Görünenleri bas"}
            </button>
          </div>
        </div>
        <div className="ps-ocard-bar">
          <label className="ps-check" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={allOn}
              onChange={() => setPicked(allOn ? picked.filter((s) => !filtered.some((p) => p.slug === s)) : [...new Set([...picked, ...filtered.map((p) => p.slug)])])}
            />
            Tümünü seç
          </label>
          {picked.length > 0 && <span className="ps-sub">{picked.length} seçili</span>}
        </div>
        <div className="ps-table-wrap">
          <table className="ps-table">
            <thead>
              <tr>
                <th />
                <th>Ürün</th>
                <th>SKU</th>
                <th>Barkod</th>
                <th>Fiyat</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 80).map((p) => (
                <tr key={p.slug}>
                  <td>
                    <input
                      type="checkbox"
                      checked={picked.includes(p.slug)}
                      onChange={() => setPicked((x) => (x.includes(p.slug) ? x.filter((s) => s !== p.slug) : [...x, p.slug]))}
                    />
                  </td>
                  <td>
                    <div className="ps-prod">
                      {p.images?.[0] ? <img src={p.images[0]} alt="" /> : <span className="ps-thumb-empty" />}
                      <span>{p.name}</span>
                    </div>
                  </td>
                  <td className="ps-mono">{p.sku || "—"}</td>
                  <td className="ps-mono">{p.barcode || "—"}</td>
                  <td>{tl(p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
