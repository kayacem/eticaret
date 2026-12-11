import { useEffect, useState } from "react";
import { Check } from "lucide-react";

export type ShareProd = {
  slug: string;
  name: string;
  images?: string[];
  price?: number;
  salePrice?: number;
  stock?: number;
  status: string;
};

export type ShareFields = { product: boolean; price: boolean; stock: boolean };

const FIELDS: { id: keyof ShareFields; label: string; hint: string }[] = [
  { id: "product", label: "Ürün", hint: "Ad, görsel, açıklama" },
  { id: "price", label: "Fiyat", hint: "Satış fiyatı güncellenir" },
  { id: "stock", label: "Stok", hint: "Adet pazaryerine gider" },
];

export default function SharePicker({
  products,
  shareSlugs,
  shareFields,
  busy,
  onChange,
  onPush,
}: {
  products: ShareProd[];
  shareSlugs: string[] | null;
  shareFields: ShareFields;
  busy?: boolean;
  onChange: (next: { shareSlugs: string[] | null; shareFields: ShareFields }) => void;
  onPush?: () => void;
}) {
  const [slugs, setSlugs] = useState(shareSlugs);
  const [fields, setFields] = useState(shareFields);
  useEffect(() => setSlugs(shareSlugs), [shareSlugs]);
  useEffect(() => setFields(shareFields), [shareFields]);

  const list = products.filter((p) => p.status === "published");
  const allSlugs = list.map((p) => p.slug);
  const selected = slugs == null ? new Set(allSlugs) : new Set(slugs);
  const n = list.filter((p) => selected.has(p.slug)).length;

  function emit(nextSlugs: string[] | null, nextFields: ShareFields) {
    setSlugs(nextSlugs);
    setFields(nextFields);
    onChange({ shareSlugs: nextSlugs, shareFields: nextFields });
  }

  function toggle(slug: string) {
    const next = new Set(selected);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    const arr = allSlugs.filter((s) => next.has(s));
    emit(arr.length === allSlugs.length ? null : arr, fields);
  }

  function setAll(on: boolean) {
    emit(on ? null : [], fields);
  }

  function setField(id: keyof ShareFields) {
    emit(slugs, { ...fields, [id]: !fields[id] });
  }

  return (
    <div className="ps-share">
      <div>
        <div className="ps-share-bar">
          <p className="ps-sub" style={{ margin: 0 }}>
            {n}/{list.length} ürün paylaşılıyor
          </p>
          <div className="ps-head-actions">
            <button type="button" className="ps-btn" disabled={busy} onClick={() => setAll(true)}>
              Tümü
            </button>
            <button type="button" className="ps-btn" disabled={busy} onClick={() => setAll(false)}>
              Hiçbiri
            </button>
            {onPush && (
              <button type="button" className="ps-btn ps-btn-dark" disabled={busy || n === 0} onClick={onPush}>
                Seçilenleri gönder
              </button>
            )}
          </div>
        </div>
        {!list.length && <p className="ps-empty">Yayında ürün yok</p>}
        <div className="ps-share-grid">
          {list.map((p) => {
            const on = selected.has(p.slug);
            const img = p.images?.[0] || "";
            return (
              <button
                key={p.slug}
                type="button"
                className={"ps-share-item" + (on ? " is-on" : "")}
                onClick={() => toggle(p.slug)}
                disabled={busy}
              >
                <span className={"ps-share-tick" + (on ? " is-on" : "")}>{on ? <Check size={12} /> : null}</span>
                {img ? <img src={img} alt="" /> : <span className="ps-share-ph" />}
                <span className="ps-share-cap">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <aside className="ps-share-side">
        <h3>Paylaşılan alanlar</h3>
        <p className="ps-sub">Sınırı siz seçin. Kapalı alan pazaryerine gitmez.</p>
        {FIELDS.map((f) => {
          const on = fields[f.id];
          return (
            <button
              key={f.id}
              type="button"
              className={"ps-share-field" + (on ? " is-on" : "")}
              disabled={busy}
              onClick={() => setField(f.id)}
            >
              <span className={"ps-share-tick" + (on ? " is-on" : "")}>{on ? <Check size={12} /> : null}</span>
              <span>
                <strong>{f.label}</strong>
                <em>{f.hint}</em>
              </span>
            </button>
          );
        })}
      </aside>
    </div>
  );
}
