import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Send } from "lucide-react";

type Chan = { id: string; label: string; connected: boolean; href: string; hint: string };
type Prod = { slug: string; name: string; images?: string[]; status: string };
type Row = { slug: string; channel: string; name?: string; ok?: boolean; error?: string; created?: boolean; updated?: boolean };

const ERR: Record<string, string> = {
  ürün: "Ürün seçin",
  magaza: "En az bir mağaza seçin",
  taslak: "Ürün yayında değil",
  kapalı: "Bağlantı kapalı — Ayarlar’dan kurun",
  api: "Mağaza bilgileri eksik",
  secim: "Bu ürün paylaşım listesinde değil",
  alan: "Paylaşılan alan kapalı",
  marka: "Trendyol marka seçin",
  barkod: "Barkod veya SKU yok",
  kategori: "Trendyol kategori eşleyin",
  görsel: "Ürün görseli yok",
  sku: "SKU yok",
};

const LABELS: Record<string, string> = { trendyol: "Trendyol", hepsiburada: "Hepsiburada" };

export default function Ilan() {
  const [params] = useSearchParams();
  const preset = (params.get("slugs") || params.get("slug") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const [prods, setProds] = useState<Prod[]>([]);
  const [channels, setChannels] = useState<Chan[]>([]);
  const [picked, setPicked] = useState<string[]>(preset);
  const [shops, setShops] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setProds(d.products || []))
      .catch(() => {});
    fetch("/api/marketplaces", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list: Chan[] = d.channels || [];
        setChannels(list);
        setShops(list.map((c) => c.id));
      })
      .catch(() => {});
  }, []);

  const published = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    return prods.filter((p) => {
      if (p.status !== "published") return false;
      if (!s) return true;
      return p.name.toLocaleLowerCase("tr").includes(s) || p.slug.includes(s);
    });
  }, [prods, q]);

  function toggleProd(slug: string) {
    setPicked((cur) => (cur.includes(slug) ? cur.filter((x) => x !== slug) : [...cur, slug]));
  }

  function toggleShop(id: string) {
    setShops((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  async function send() {
    setBusy(true);
    setMsg("");
    setRows([]);
    const r = await fetch("/api/marketplaces/push", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs: picked, channels: shops }),
    });
    const d = await r.json();
    setBusy(false);
    setRows(d.results || []);
    if (!d.results?.length) setMsg(ERR[d.error] || d.error || "Gönderilemedi");
  }

  const n = picked.length * shops.length;

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Tek tıkla ilan</h1>
          <p className="ps-sub">Bir ürün, birden çok pazaryeri. Ürünü seçin, mağazayı seçin, gönderin.</p>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}
      <div className="ps-ilan">
        <article className="ps-card">
          <h2>Ürün</h2>
          <input
            className="ps-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ürün ara"
            style={{ marginBottom: 12 }}
          />
          <p className="ps-sub" style={{ marginBottom: 10 }}>
            {picked.length} seçili
            {published.length ? ` · ${published.length} yayında` : ""}
          </p>
          {!published.length && <p className="ps-empty">Yayında ürün yok</p>}
          <div className="ps-share-grid">
            {published.map((p) => {
              const on = picked.includes(p.slug);
              const img = p.images?.[0] || "";
              return (
                <button
                  key={p.slug}
                  type="button"
                  className={"ps-share-item" + (on ? " is-on" : "")}
                  onClick={() => toggleProd(p.slug)}
                >
                  <span className={"ps-share-tick" + (on ? " is-on" : "")}>{on ? <Check size={12} /> : null}</span>
                  {img ? <img src={img} alt="" /> : <span className="ps-share-ph" />}
                  <span className="ps-share-cap">{p.name}</span>
                </button>
              );
            })}
          </div>
        </article>

        <article className="ps-card">
          <h2>Mağaza seçimi</h2>
          <p className="ps-sub">İşaretli mağazalara aynı anda gider.</p>
          {channels.map((c) => {
            const on = shops.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                className={"ps-share-field" + (on ? " is-on" : "")}
                onClick={() => toggleShop(c.id)}
                title={c.hint}
              >
                <span className={"ps-share-tick" + (on ? " is-on" : "")}>{on ? <Check size={12} /> : null}</span>
                <span>
                  <strong>{c.label}</strong>
                  <em>
                    {c.connected ? "Hazır" : c.hint || "Bağlı değil"}{" "}
                    {!c.connected && (
                      <Link to={c.href} onClick={(e) => e.stopPropagation()}>
                        Ayarlar
                      </Link>
                    )}
                  </em>
                </span>
              </button>
            );
          })}
        </article>

        <article className="ps-card">
          <h2>Gönder</h2>
          <p className="ps-sub">
            {picked.length} ürün × {shops.length} mağaza
          </p>
          <button
            type="button"
            className="ps-btn ps-btn-dark"
            style={{ marginTop: 12 }}
            disabled={busy || n === 0}
            onClick={send}
          >
            <Send size={14} /> {busy ? "Gönderiliyor…" : "Gönder"}
          </button>
          <ul className="ps-ilan-out">
            {rows.map((r, i) => (
              <li key={r.slug + r.channel + i} className={r.ok ? "is-ok" : "is-err"}>
                <span className={"ps-share-tick" + (r.ok ? " is-on" : "")}>{r.ok ? <Check size={12} /> : null}</span>
                <span>
                  <strong>
                    {LABELS[r.channel] || r.channel}
                    {r.name ? ` · ${r.name}` : ""}
                  </strong>
                  <em>{r.ok ? (r.created ? "İlan açıldı" : r.updated ? "Güncellendi" : "Gönderildi") : ERR[r.error || ""] || r.error || "Hata"}</em>
                </span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </div>
  );
}

export function ProductIlan({ slug }: { slug: string }) {
  const [channels, setChannels] = useState<Chan[]>([]);
  const [shops, setShops] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/marketplaces", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list: Chan[] = d.channels || [];
        setChannels(list);
        setShops(list.map((c) => c.id));
      })
      .catch(() => {});
  }, [slug]);

  async function send() {
    setBusy(true);
    setMsg("");
    setRows([]);
    const r = await fetch("/api/marketplaces/push", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs: [slug], channels: shops }),
    });
    const d = await r.json();
    setBusy(false);
    setRows(d.results || []);
    if (!d.results?.length) setMsg(ERR[d.error] || d.error || "Gönderilemedi");
  }

  return (
    <article className="ps-card">
      <h2>Pazaryerlerine gönder</h2>
      <p className="ps-sub">Tek tıkla seçili mağazalara ilan.</p>
      {channels.map((c) => {
        const on = shops.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            className={"ps-share-field" + (on ? " is-on" : "")}
            onClick={() => setShops((cur) => (cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id]))}
          >
            <span className={"ps-share-tick" + (on ? " is-on" : "")}>{on ? <Check size={12} /> : null}</span>
            <span>
              <strong>{c.label}</strong>
              <em>{c.connected ? "Hazır" : c.hint || "Bağlı değil"}</em>
            </span>
          </button>
        );
      })}
      <button type="button" className="ps-btn ps-btn-dark" style={{ marginTop: 12 }} disabled={busy || !shops.length} onClick={send}>
        <Send size={14} /> {busy ? "Gönderiliyor…" : "Gönder"}
      </button>
      {msg && <p className="ps-sub" style={{ marginTop: 8 }}>{msg}</p>}
      {rows.map((r, i) => (
        <p key={r.channel + i} className="ps-sub" style={{ marginTop: 6 }}>
          {LABELS[r.channel]}: {r.ok ? "Gönderildi" : ERR[r.error || ""] || r.error}
        </p>
      ))}
      <p className="ps-sub" style={{ marginTop: 10 }}>
        <Link to={`/ps-admin/ilan?slug=${encodeURIComponent(slug)}`}>Tüm ürünlerle aç</Link>
      </p>
    </article>
  );
}
