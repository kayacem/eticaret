import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link2 } from "lucide-react";
import type { CatalogProduct } from "../catalog/types";

export default function ImportUrl({
  onFilled,
}: {
  onFilled?: (p: CatalogProduct) => void;
}) {
  const nav = useNavigate();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run(save: boolean) {
    const link = url.trim();
    if (!link) {
      setMsg("Trendyol veya Hepsiburada linki yapıştırın");
      return;
    }
    setBusy(true);
    setMsg("");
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
      if (save && d.product?.slug) {
        setMsg(`${d.imported || d.product.images?.length || 0} görsel kaydedildi. Taslak açılıyor…`);
        nav(`/ps-admin/urunler/${d.product.slug}`);
        return;
      }
      if (d.preview && onFilled) {
        onFilled(d.preview as CatalogProduct);
        setMsg("Bilgiler dolduruldu. Kontrol edip kaydedin.");
      }
    } catch {
      setMsg("Bağlantı hatası");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="ps-card ps-import">
      <h2>Pazaryerinden ekle</h2>
      <p className="ps-sub">Trendyol veya Hepsiburada ürün linkini yapıştırın. Ad, fiyat ve görseller sunucuya kaydedilir.</p>
      <div className="ps-import-row">
        <Link2 size={16} />
        <input
          className="ps-input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.trendyol.com/… veya https://www.hepsiburada.com/…"
          onKeyDown={(e) => {
            if (e.key === "Enter") run(true);
          }}
        />
        <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => run(true)}>
          {busy ? "Çekiliyor…" : "Ürünü ekle"}
        </button>
      </div>
      {msg && <p className="ps-sub" style={{ marginTop: 10 }}>{msg}</p>}
    </article>
  );
}
