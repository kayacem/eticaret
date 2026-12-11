import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link2 } from "lucide-react";
import type { CatalogProduct } from "../catalog/types";

type Preview = {
  name: string;
  images: string[];
  price?: number;
  slug?: string;
};

export default function ImportUrl({
  onFilled,
}: {
  onFilled?: (p: CatalogProduct) => void;
}) {
  const nav = useNavigate();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [card, setCard] = useState<Preview | null>(null);

  async function run(save: boolean) {
    const link = url.trim();
    if (!link) {
      setMsg("Ürün sayfası linkini yapıştırın");
      return;
    }
    setBusy(true);
    setMsg("");
    setCard(null);
    try {
      const r = await fetch("/api/catalog/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url: link, save }),
      });
      const d = await r.json();
      if (!r.ok) {
        setMsg(d.error || "Ürün alınamadı");
        return;
      }
      const p = (d.product || d.preview) as CatalogProduct | undefined;
      if (p?.name) {
        setCard({ name: p.name, images: p.images || [], price: p.price, slug: p.slug });
      }
      if (d.warn) setMsg(d.warn);
      else if (p?.name) setMsg(`${p.images?.length || 0} görsel · ürün kartı hazır`);
      if (!save && d.preview && onFilled) {
        onFilled(d.preview as CatalogProduct);
        if (!d.warn) setMsg("Ad ve görseller dolduruldu. Kontrol edip kaydedin.");
        return;
      }
    } catch {
      setMsg("Bağlantı hatası");
    } finally {
      setBusy(false);
    }
  }

  const fillForm = !!onFilled;

  return (
    <article className="ps-card ps-import">
      <h2>Link ile ürün ekle</h2>
      <p className="ps-sub">Adresi yapıştırın; ürün adı ve görseller bağlantıdan alınır, kart hazırlanır.</p>
      <div className="ps-import-row">
        <Link2 size={16} />
        <input
          className="ps-input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://… ürün sayfası"
          onKeyDown={(e) => {
            if (e.key === "Enter") run(!fillForm);
          }}
        />
        <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => run(!fillForm)}>
          {busy ? "Hazırlanıyor…" : "Kartı hazırla"}
        </button>
      </div>
      {msg && <p className="ps-sub" style={{ marginTop: 10 }}>{msg}</p>}
      {card && (
        <div className="ps-import-card">
          <div className="ps-import-hero">
            {card.images[0] ? <img src={card.images[0]} alt="" /> : <span>Görsel yok</span>}
          </div>
          <div>
            <p className="ps-import-name">{card.name}</p>
            {!!card.price && <p className="ps-sub">{card.price.toLocaleString("tr-TR")} ₺</p>}
            {card.images.length > 1 && (
              <div className="ps-import-thumbs">
                {card.images.slice(1, 4).map((src) => (
                  <img key={src} src={src} alt="" />
                ))}
              </div>
            )}
            {card.slug && (
              <button type="button" className="ps-btn ps-btn-dark" style={{ marginTop: 12 }} onClick={() => nav(`/ps-admin/urunler/${card.slug}`)}>
                Taslağı aç
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
