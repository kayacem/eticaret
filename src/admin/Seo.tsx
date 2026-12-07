import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { uploadMedia } from "./upload";

type Page = { id: string; path: string; title: string; description: string; ogImage: string };
type Redir = { id: string; from: string; to: string; enabled: boolean; note: string };
type Prod = { slug: string; name: string; seoTitle: string; seoDesc: string; ogImage: string; noindex?: boolean; images?: string[] };
type Cat = { id: string; title: string; seoUrl: string; seoTitle: string; seoDesc: string; ogImage: string; image?: string };
type Seo = {
  title: string;
  description: string;
  ogImage: string;
  canonical: string;
  index: boolean;
  gsc: string;
  gscFile: string;
  gscFileBody: string;
  robots: string;
  include: { products: boolean; categories: boolean; blog: boolean; pages: boolean };
  pages: Page[];
  redirects: Redir[];
};

const empty: Seo = {
  title: "{page} | {brand}",
  description: "",
  ogImage: "",
  canonical: "",
  index: true,
  gsc: "",
  gscFile: "",
  gscFileBody: "",
  robots: "",
  include: { products: true, categories: true, blog: true, pages: true },
  pages: [],
  redirects: [],
};

type Tab = "genel" | "sayfalar" | "katalog" | "sitemap" | "yon";

const TABS: { id: Tab; label: string }[] = [
  { id: "genel", label: "Genel" },
  { id: "sayfalar", label: "Sayfalar" },
  { id: "katalog", label: "Ürün / kategori" },
  { id: "sitemap", label: "Sitemap & robots" },
  { id: "yon", label: "301 yönlendirme" },
];

function nid() {
  return `d-${Date.now().toString(36)}`;
}

function Count({ n, max }: { n: number; max: number }) {
  return <em className={"ps-seo-n" + (n > max ? " is-over" : "")}>{n}/{max}</em>;
}

export default function Seo() {
  const [tab, setTab] = useState<Tab>("genel");
  const [seo, setSeo] = useState<Seo>(empty);
  const [prods, setProds] = useState<Prod[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [xml, setXml] = useState("");

  function load() {
    fetch("/api/seo/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setSeo({ ...empty, ...d, include: { ...empty.include, ...(d.include || {}) }, pages: d.pages || [], redirects: d.redirects || [] }))
      .catch(() => {});
  }

  useEffect(load, []);
  useEffect(() => {
    fetch("/api/catalog/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setProds(d.products || []);
        setCats(d.categories || []);
      })
      .catch(() => {});
  }, []);

  function set<K extends keyof Seo>(k: K, v: Seo[K]) {
    setSeo((s) => ({ ...s, [k]: v }));
  }

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/seo", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(seo),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg("Kayıt başarısız");
      return;
    }
    setSeo({ ...empty, ...d, include: { ...empty.include, ...(d.include || {}) } });
    setMsg("Kaydedildi.");
  }

  async function uploadOg(file: File | undefined, apply: (url: string) => void) {
    if (!file) return;
    try {
      apply(await uploadMedia(file, "seo"));
    } catch {
      setMsg("Görsel yüklenemedi");
    }
  }

  async function previewMap() {
    const r = await fetch("/api/seo/sitemap.xml");
    setXml(await r.text());
  }

  const missing = prods.filter((p) => !p.seoDesc).length;

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>SEO</h1>
          <p className="ps-sub">Meta, sitemap, robots, Open Graph ve 301. {missing ? `${missing} üründe açıklama boş.` : "Ürün meta dolu."}</p>
        </div>
        <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
      <div className="ps-tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={"ps-tab" + (tab === t.id ? " is-on" : "")} onClick={() => { setTab(t.id); setMsg(""); }}>
            {t.label}
          </button>
        ))}
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "genel" && (
        <div className="ps-grid-2">
          <article className="ps-card">
            <h2>Site meta</h2>
            <label className="ps-lab">Başlık şablonu <Count n={seo.title.length} max={60} /></label>
            <input className="ps-input" value={seo.title} onChange={(e) => set("title", e.target.value)} placeholder="{page} | {brand}" />
            <p className="ps-sub">{`{page} sayfa adı, {brand} mağaza adı.`}</p>
            <label className="ps-lab">Varsayılan description <Count n={seo.description.length} max={160} /></label>
            <textarea className="ps-input ps-area" rows={3} value={seo.description} onChange={(e) => set("description", e.target.value)} />
            <label className="ps-lab">Canonical alan adı</label>
            <input className="ps-input" value={seo.canonical} onChange={(e) => set("canonical", e.target.value)} placeholder="https://ornek.com" />
            <label className="ps-check" style={{ marginTop: 14 }}>
              <input type="checkbox" checked={seo.index} onChange={(e) => set("index", e.target.checked)} />
              Arama motorlarında indexle
            </label>
          </article>
          <article className="ps-card">
            <h2>Open Graph</h2>
            <p className="ps-sub">Paylaşım görseli. Ürün/kategori kendi görselini yoksa bunu kullanır.</p>
            {seo.ogImage && <img src={seo.ogImage} alt="" className="ps-cat-preview" />}
            <label className="ps-btn" style={{ marginTop: 8 }}>
              Görsel yükle
              <input type="file" accept="image/*" hidden onChange={(e) => uploadOg(e.target.files?.[0], (url) => set("ogImage", url))} />
            </label>
            <input className="ps-input" style={{ marginTop: 8 }} value={seo.ogImage} onChange={(e) => set("ogImage", e.target.value)} placeholder="/uploads/og.jpg" />
            <h2 style={{ marginTop: 22 }}>Google Search Console</h2>
            <label className="ps-lab">Meta doğrulama (content)</label>
            <input className="ps-input" value={seo.gsc} onChange={(e) => set("gsc", e.target.value)} placeholder="google-site-verification değeri" />
            <label className="ps-lab">HTML dosya adı</label>
            <input className="ps-input" value={seo.gscFile} onChange={(e) => set("gscFile", e.target.value)} placeholder="googleXXXXXXXX.html" />
            <label className="ps-lab">HTML içeriği</label>
            <textarea className="ps-input ps-area" rows={2} value={seo.gscFileBody} onChange={(e) => set("gscFileBody", e.target.value)} placeholder="google-site-verification: …" />
            <p className="ps-sub">
              Search Console’da site ekleyin, meta veya HTML dosyasını yapıştırın.{" "}
              <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Search Console</a>
            </p>
          </article>
        </div>
      )}

      {tab === "sayfalar" && (
        <article className="ps-card">
          <h2>Sayfa meta</h2>
          <p className="ps-sub">Anasayfa, mağaza, kurumsal ve yasal sayfalar. Boş bırakılan alan site varsayılanını kullanır.</p>
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr>
                  <th>URL</th>
                  <th>Title</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {seo.pages.map((p, i) => (
                  <tr key={p.id}>
                    <td className="ps-mono">{p.path}</td>
                    <td>
                      <input className="ps-input" value={p.title} onChange={(e) => {
                        const pages = [...seo.pages];
                        pages[i] = { ...p, title: e.target.value };
                        set("pages", pages);
                      }} />
                    </td>
                    <td>
                      <input className="ps-input" value={p.description} onChange={(e) => {
                        const pages = [...seo.pages];
                        pages[i] = { ...p, description: e.target.value };
                        set("pages", pages);
                      }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {tab === "katalog" && (
        <div className="ps-grid-2">
          <article className="ps-card">
            <div className="ps-card-h">
              <h2>Ürün SEO</h2>
              <Link to="/ps-admin/urunler" className="ps-more" style={{ marginTop: 0 }}>Ürünler</Link>
            </div>
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>URL</th>
                    <th>Title</th>
                  </tr>
                </thead>
                <tbody>
                  {prods.map((p) => (
                    <tr key={p.slug}>
                      <td>
                        <Link to={`/ps-admin/urunler/${p.slug}`}>{p.name}</Link>
                        {!p.seoDesc && <div className="ps-sub is-warn">açıklama yok</div>}
                      </td>
                      <td className="ps-mono">/urun/{p.slug}</td>
                      <td>{p.seoTitle || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
          <article className="ps-card">
            <div className="ps-card-h">
              <h2>Kategori SEO</h2>
              <Link to="/ps-admin/kategoriler" className="ps-more" style={{ marginTop: 0 }}>Kategoriler</Link>
            </div>
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Kategori</th>
                    <th>URL</th>
                    <th>Title</th>
                  </tr>
                </thead>
                <tbody>
                  {cats.map((c) => (
                    <tr key={c.id}>
                      <td>{c.title}</td>
                      <td className="ps-mono">/magaza/{c.seoUrl || c.id}</td>
                      <td>{c.seoTitle || c.title}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      )}

      {tab === "sitemap" && (
        <div className="ps-grid-2">
          <article className="ps-card">
            <h2>Sitemap</h2>
            <p className="ps-sub">Dinamik: <a href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a></p>
            <label className="ps-check"><input type="checkbox" checked={seo.include.pages} onChange={(e) => set("include", { ...seo.include, pages: e.target.checked })} /> Sayfalar</label>
            <label className="ps-check"><input type="checkbox" checked={seo.include.products} onChange={(e) => set("include", { ...seo.include, products: e.target.checked })} /> Ürünler</label>
            <label className="ps-check"><input type="checkbox" checked={seo.include.categories} onChange={(e) => set("include", { ...seo.include, categories: e.target.checked })} /> Kategoriler</label>
            <label className="ps-check"><input type="checkbox" checked={seo.include.blog} onChange={(e) => set("include", { ...seo.include, blog: e.target.checked })} /> Blog</label>
            <button type="button" className="ps-btn" style={{ marginTop: 12 }} onClick={previewMap}>Önizle</button>
            {xml && <pre className="ps-seo-pre">{xml.slice(0, 4000)}</pre>}
          </article>
          <article className="ps-card">
            <h2>robots.txt</h2>
            <p className="ps-sub">Yayın: <a href="/robots.txt" target="_blank" rel="noreferrer">/robots.txt</a> — {`{sitemap}`} otomatik dolar.</p>
            <textarea className="ps-input ps-area" rows={12} value={seo.robots} onChange={(e) => set("robots", e.target.value)} />
          </article>
        </div>
      )}

      {tab === "yon" && (
        <article className="ps-card">
          <div className="ps-head" style={{ marginBottom: 12 }}>
            <div>
              <h2>301 yönlendirmeleri</h2>
              <p className="ps-sub">Eski URL → yeni. Ürün/kategori slug değişince otomatik eklenir.</p>
            </div>
            <button
              type="button"
              className="ps-btn"
              onClick={() => set("redirects", [{ id: nid(), from: "", to: "", enabled: true, note: "" }, ...seo.redirects])}
            >
              <Plus size={14} /> Ekle
            </button>
          </div>
          {seo.redirects.length === 0 && <p className="ps-empty">Yönlendirme yok</p>}
          {seo.redirects.map((r, i) => (
            <div key={r.id} className="ps-row ps-seo-redir">
              <input className="ps-input" placeholder="/eski-url" value={r.from} onChange={(e) => {
                const redirects = [...seo.redirects];
                redirects[i] = { ...r, from: e.target.value };
                set("redirects", redirects);
              }} />
              <input className="ps-input" placeholder="/yeni-url" value={r.to} onChange={(e) => {
                const redirects = [...seo.redirects];
                redirects[i] = { ...r, to: e.target.value };
                set("redirects", redirects);
              }} />
              <input className="ps-input" placeholder="Not" value={r.note} onChange={(e) => {
                const redirects = [...seo.redirects];
                redirects[i] = { ...r, note: e.target.value };
                set("redirects", redirects);
              }} />
              <button type="button" className={"ps-switch" + (r.enabled ? " is-on" : "")} onClick={() => {
                const redirects = [...seo.redirects];
                redirects[i] = { ...r, enabled: !r.enabled };
                set("redirects", redirects);
              }} />
              <button type="button" className="ps-icon-btn is-danger" onClick={() => set("redirects", seo.redirects.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </article>
      )}
    </div>
  );
}
