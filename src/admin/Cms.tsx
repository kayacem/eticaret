import { useEffect, useState } from "react";
import type { Cms, CmsBanner, CmsPost, CmsSlide } from "../cms/types";
import { EMPTY_CMS } from "../cms/types";
import { useCms } from "../cms/CmsProvider";

type Tab = "banners" | "slider" | "home" | "blog" | "about" | "contact" | "faq" | "legal" | "menu" | "footer";

const TABS: { id: Tab; label: string }[] = [
  { id: "banners", label: "Banner" },
  { id: "slider", label: "Slider" },
  { id: "home", label: "Anasayfa" },
  { id: "blog", label: "Blog" },
  { id: "about", label: "Hakkımızda" },
  { id: "contact", label: "İletişim" },
  { id: "faq", label: "SSS" },
  { id: "legal", label: "Yasal" },
  { id: "menu", label: "Menü" },
  { id: "footer", label: "Footer" },
];

function nid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}`;
}

function move<T>(arr: T[], i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function fileToB64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      resolve(s.includes(",") ? s.split(",")[1] : s);
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export default function Cms() {
  const store = useCms();
  const [tab, setTab] = useState<Tab>("banners");
  const [cms, setCms] = useState<Cms>(EMPTY_CMS);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/cms/admin", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCms({ ...EMPTY_CMS, ...d, hero: { ...EMPTY_CMS.hero, ...d.hero }, sections: { ...EMPTY_CMS.sections, ...d.sections }, about: { ...EMPTY_CMS.about, ...d.about }, contact: { ...EMPTY_CMS.contact, ...d.contact }, terms: { ...EMPTY_CMS.terms, ...d.terms }, privacy: { ...EMPTY_CMS.privacy, ...d.privacy }, kvkk: { ...EMPTY_CMS.kvkk, ...d.kvkk }, distance: { ...EMPTY_CMS.distance, ...d.distance }, shipping: { ...EMPTY_CMS.shipping, ...d.shipping }, returns: { ...EMPTY_CMS.returns, ...d.returns }, footer: { ...EMPTY_CMS.footer, ...d.footer, links: d.footer?.links || [] } }))
      .catch(() => {});
  }, []);

  async function save() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/cms", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cms),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg("Kayıt başarısız");
      return;
    }
    setCms({ ...EMPTY_CMS, ...d });
    store.reload();
    setMsg("Kaydedildi.");
  }

  async function upload(file: File | undefined, apply: (url: string) => void) {
    if (!file) return;
    setBusy(true);
    const data = await fileToB64(file);
    const r = await fetch("/api/upload", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: file.name, data, kind: "content" }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (d.url) apply(d.url);
    else setMsg(d.error || "Yükleme başarısız");
  }

  function patchHero(k: keyof Cms["hero"], v: string) {
    setCms((c) => ({ ...c, hero: { ...c.hero, [k]: v } }));
  }

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>İçerik yönetimi</h1>
          <p className="ps-sub">Kampanya banner’ları, slider, sayfalar, menü ve footer. Anasayfada görünen banner buradan değişir.</p>
        </div>
        <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={save}>
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>

      <div className="ps-tabs">
        {TABS.map((x) => (
          <button key={x.id} type="button" className={"ps-tab" + (tab === x.id ? " is-on" : "")} onClick={() => { setTab(x.id); setMsg(""); }}>
            {x.label}
          </button>
        ))}
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      {tab === "banners" && (
        <>
          <div className="ps-head" style={{ marginBottom: 12 }}>
            <p className="ps-sub" style={{ margin: 0 }}>Açık ve görseli olan banner’lar anasayfada kampanya alanı olarak görünür.</p>
            <button
              type="button"
              className="ps-btn"
              onClick={() =>
                setCms((c) => ({
                  ...c,
                  banners: [
                    ...c.banners,
                    { id: nid("b"), enabled: true, kicker: "", title: "Yeni kampanya", cta: "Teklifleri gör", href: "/magaza", image: "" },
                  ],
                }))
              }
            >
              Banner ekle
            </button>
          </div>
          <div className="ps-coup-grid">
            {cms.banners.map((b, i) => (
              <article key={b.id} className={"ps-card" + (b.enabled ? "" : " is-off")} style={{ opacity: b.enabled ? 1 : 0.62 }}>
                {b.image ? <img src={b.image} alt="" className="ps-camp-img" /> : <div className="ps-camp-img" style={{ background: "#f3f4f6", height: 120 }} />}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => setBanner(i, { image: url }))} />
                <label className="ps-check" style={{ marginTop: 10 }}>
                  <input type="checkbox" checked={b.enabled} onChange={(e) => setBanner(i, { enabled: e.target.checked })} />
                  Anasayfada göster
                </label>
                <label>
                  <span className="ps-lab">Üst satır</span>
                  <textarea className="ps-input ps-area" rows={2} value={b.kicker} onChange={(e) => setBanner(i, { kicker: e.target.value })} />
                </label>
                <label>
                  <span className="ps-lab">Başlık</span>
                  <textarea className="ps-input ps-area" rows={2} value={b.title} onChange={(e) => setBanner(i, { title: e.target.value })} />
                </label>
                <label>
                  <span className="ps-lab">Buton</span>
                  <input className="ps-input" value={b.cta} onChange={(e) => setBanner(i, { cta: e.target.value })} />
                </label>
                <label>
                  <span className="ps-lab">Adres</span>
                  <input className="ps-input" value={b.href} onChange={(e) => setBanner(i, { href: e.target.value })} placeholder="/magaza" />
                </label>
                <div className="ps-row-btns" style={{ display: "flex", gap: 6, marginTop: 12 }}>
                  <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, banners: move(c.banners, i, -1) }))}>↑</button>
                  <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, banners: move(c.banners, i, 1) }))}>↓</button>
                  <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, banners: c.banners.filter((_, j) => j !== i) }))}>Sil</button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "slider" && (
        <>
          <div className="ps-head" style={{ marginBottom: 12 }}>
            <p className="ps-sub" style={{ margin: 0 }}>Anasayfa koleksiyon slider’ı.</p>
            <button
              type="button"
              className="ps-btn"
              onClick={() =>
                setCms((c) => ({
                  ...c,
                  slides: [...c.slides, { id: nid("s"), enabled: true, kicker: "", title: "Yeni slayt", text: "", image: "", href: "/magaza", cta: "İncele" }],
                }))
              }
            >
              Slayt ekle
            </button>
          </div>
          <div className="ps-coup-grid">
            {cms.slides.map((s, i) => (
              <article key={s.id} className="ps-card" style={{ opacity: s.enabled ? 1 : 0.62 }}>
                {s.image ? <img src={s.image} alt="" className="ps-camp-img" /> : null}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => setSlide(i, { image: url }))} />
                <label className="ps-check" style={{ marginTop: 10 }}>
                  <input type="checkbox" checked={s.enabled} onChange={(e) => setSlide(i, { enabled: e.target.checked })} />
                  Göster
                </label>
                <label><span className="ps-lab">Üst satır</span><input className="ps-input" value={s.kicker} onChange={(e) => setSlide(i, { kicker: e.target.value })} /></label>
                <label><span className="ps-lab">Başlık</span><input className="ps-input" value={s.title} onChange={(e) => setSlide(i, { title: e.target.value })} /></label>
                <label><span className="ps-lab">Metin</span><textarea className="ps-input ps-area" rows={3} value={s.text} onChange={(e) => setSlide(i, { text: e.target.value })} /></label>
                <label><span className="ps-lab">Buton</span><input className="ps-input" value={s.cta} onChange={(e) => setSlide(i, { cta: e.target.value })} /></label>
                <label><span className="ps-lab">Adres</span><input className="ps-input" value={s.href} onChange={(e) => setSlide(i, { href: e.target.value })} /></label>
                <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
                  <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, slides: move(c.slides, i, -1) }))}>↑</button>
                  <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, slides: move(c.slides, i, 1) }))}>↓</button>
                  <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, slides: c.slides.filter((_, j) => j !== i) }))}>Sil</button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "home" && (
        <article className="ps-card">
          <h2>Hero</h2>
          <div className="ps-fields">
            <label><span className="ps-lab">Üst satır</span><input className="ps-input" value={cms.hero.kicker} onChange={(e) => patchHero("kicker", e.target.value)} /></label>
            <label><span className="ps-lab">Başlık (satır için Enter)</span><textarea className="ps-input ps-area" rows={3} value={cms.hero.title} onChange={(e) => patchHero("title", e.target.value)} /></label>
            <label><span className="ps-lab">Metin</span><textarea className="ps-input ps-area" rows={3} value={cms.hero.text} onChange={(e) => patchHero("text", e.target.value)} /></label>
            <label><span className="ps-lab">Ana buton</span><input className="ps-input" value={cms.hero.cta} onChange={(e) => patchHero("cta", e.target.value)} /></label>
            <label><span className="ps-lab">Ana adres</span><input className="ps-input" value={cms.hero.ctaHref} onChange={(e) => patchHero("ctaHref", e.target.value)} /></label>
            <label><span className="ps-lab">İkinci buton</span><input className="ps-input" value={cms.hero.secondary} onChange={(e) => patchHero("secondary", e.target.value)} /></label>
            <label><span className="ps-lab">İkinci adres</span><input className="ps-input" value={cms.hero.secondaryHref} onChange={(e) => patchHero("secondaryHref", e.target.value)} /></label>
            <label><span className="ps-lab">Müşteri satırı</span><input className="ps-input" value={cms.hero.customers} onChange={(e) => patchHero("customers", e.target.value)} /></label>
            <label><span className="ps-lab">Rozet başlık</span><input className="ps-input" value={cms.hero.badgeTitle} onChange={(e) => patchHero("badgeTitle", e.target.value)} /></label>
            <label><span className="ps-lab">Rozet alt</span><input className="ps-input" value={cms.hero.badgeSub} onChange={(e) => patchHero("badgeSub", e.target.value)} /></label>
            <label><span className="ps-lab">Güven 1</span><input className="ps-input" value={cms.hero.trust1Title} onChange={(e) => patchHero("trust1Title", e.target.value)} /></label>
            <label><span className="ps-lab">Güven 1 metin</span><input className="ps-input" value={cms.hero.trust1Text} onChange={(e) => patchHero("trust1Text", e.target.value)} /></label>
            <label><span className="ps-lab">Güven 2</span><input className="ps-input" value={cms.hero.trust2Title} onChange={(e) => patchHero("trust2Title", e.target.value)} /></label>
            <label><span className="ps-lab">Güven 2 metin</span><input className="ps-input" value={cms.hero.trust2Text} onChange={(e) => patchHero("trust2Text", e.target.value)} /></label>
          </div>
          <span className="ps-lab">Hero görsel</span>
          {cms.hero.image ? <img src={cms.hero.image} alt="" className="ps-camp-img" /> : null}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => patchHero("image", url))} />
          <span className="ps-lab">Rozet görsel</span>
          {cms.hero.badgeImage ? <img src={cms.hero.badgeImage} alt="" className="ps-camp-img" /> : null}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => patchHero("badgeImage", url))} />

          <h2 style={{ marginTop: 24 }}>Bölümler</h2>
          {(["tiles", "slider", "values", "categories", "campaign", "arrivals"] as const).map((k) => (
            <label key={k} className="ps-check">
              <input type="checkbox" checked={cms.sections[k]} onChange={(e) => setCms((c) => ({ ...c, sections: { ...c.sections, [k]: e.target.checked } }))} />
              {k === "tiles" ? "Kategori kutuları" : k === "slider" ? "Slider" : k === "values" ? "Değerler" : k === "categories" ? "Kategoriler" : k === "campaign" ? "Kampanya banner" : "Yeni gelenler"}
            </label>
          ))}
          <label><span className="ps-lab">Kategori başlığı</span><input className="ps-input" value={cms.sections.catsTitle} onChange={(e) => setCms((c) => ({ ...c, sections: { ...c.sections, catsTitle: e.target.value } }))} /></label>
          <label><span className="ps-lab">Yeni gelenler başlığı</span><input className="ps-input" value={cms.sections.arrivalsTitle} onChange={(e) => setCms((c) => ({ ...c, sections: { ...c.sections, arrivalsTitle: e.target.value } }))} /></label>

          <h2 style={{ marginTop: 24 }}>Değer satırları</h2>
          {cms.values.map((v, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, marginTop: 8 }}>
              <input className="ps-input" value={v.t} onChange={(e) => setCms((c) => ({ ...c, values: c.values.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)) }))} />
              <input className="ps-input" value={v.d} onChange={(e) => setCms((c) => ({ ...c, values: c.values.map((x, j) => (j === i ? { ...x, d: e.target.value } : x)) }))} />
              <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, values: c.values.filter((_, j) => j !== i) }))}>Sil</button>
            </div>
          ))}
          <button type="button" className="ps-btn" style={{ marginTop: 10 }} onClick={() => setCms((c) => ({ ...c, values: [...c.values, { t: "", d: "" }] }))}>Satır ekle</button>
        </article>
      )}

      {tab === "blog" && (
        <>
          <div className="ps-head" style={{ marginBottom: 12 }}>
            <p className="ps-sub" style={{ margin: 0 }}>Yayındaki yazılar /blog altında görünür.</p>
            <button
              type="button"
              className="ps-btn"
              onClick={() =>
                setCms((c) => ({
                  ...c,
                  posts: [{ slug: nid("yazi"), title: "Yeni yazı", excerpt: "", body: "", image: "", at: new Date().toISOString().slice(0, 10), published: true }, ...c.posts],
                }))
              }
            >
              Yazı ekle
            </button>
          </div>
          {cms.posts.map((p, i) => (
            <article key={p.slug + i} className="ps-card" style={{ marginBottom: 12, opacity: p.published ? 1 : 0.62 }}>
              {p.image ? <img src={p.image} alt="" className="ps-camp-img" /> : null}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => setPost(i, { image: url }))} />
              <label className="ps-check" style={{ marginTop: 10 }}>
                <input type="checkbox" checked={p.published} onChange={(e) => setPost(i, { published: e.target.checked })} />
                Yayında
              </label>
              <div className="ps-fields">
                <label><span className="ps-lab">Başlık</span><input className="ps-input" value={p.title} onChange={(e) => setPost(i, { title: e.target.value })} /></label>
                <label><span className="ps-lab">Slug</span><input className="ps-input" value={p.slug} onChange={(e) => setPost(i, { slug: e.target.value })} /></label>
                <label><span className="ps-lab">Tarih</span><input className="ps-input" value={p.at} onChange={(e) => setPost(i, { at: e.target.value })} /></label>
                <label><span className="ps-lab">Özet</span><textarea className="ps-input ps-area" rows={2} value={p.excerpt} onChange={(e) => setPost(i, { excerpt: e.target.value })} /></label>
                <label><span className="ps-lab">Metin</span><textarea className="ps-input ps-area" rows={8} value={p.body} onChange={(e) => setPost(i, { body: e.target.value })} /></label>
              </div>
              <button type="button" className="ps-btn" style={{ marginTop: 12 }} onClick={() => setCms((c) => ({ ...c, posts: c.posts.filter((_, j) => j !== i) }))}>Sil</button>
            </article>
          ))}
        </>
      )}

      {tab === "about" && (
        <article className="ps-card">
          <div className="ps-fields">
            <label><span className="ps-lab">Üst satır</span><input className="ps-input" value={cms.about.kicker} onChange={(e) => patchAbout("kicker", e.target.value)} /></label>
            <label><span className="ps-lab">Başlık</span><input className="ps-input" value={cms.about.title} onChange={(e) => patchAbout("title", e.target.value)} /></label>
            <label><span className="ps-lab">Metin</span><textarea className="ps-input ps-area" rows={8} value={cms.about.body} onChange={(e) => patchAbout("body", e.target.value)} /></label>
            <label><span className="ps-lab">Değerler başlığı</span><input className="ps-input" value={cms.about.valuesTitle} onChange={(e) => patchAbout("valuesTitle", e.target.value)} /></label>
            <label><span className="ps-lab">Misyon başlık</span><input className="ps-input" value={cms.about.missionTitle} onChange={(e) => patchAbout("missionTitle", e.target.value)} /></label>
            <label><span className="ps-lab">Misyon</span><textarea className="ps-input ps-area" rows={4} value={cms.about.mission} onChange={(e) => patchAbout("mission", e.target.value)} /></label>
            <label><span className="ps-lab">Vizyon başlık</span><input className="ps-input" value={cms.about.visionTitle} onChange={(e) => patchAbout("visionTitle", e.target.value)} /></label>
            <label><span className="ps-lab">Vizyon</span><textarea className="ps-input ps-area" rows={4} value={cms.about.vision} onChange={(e) => patchAbout("vision", e.target.value)} /></label>
            <label><span className="ps-lab">Sosyal başlık</span><input className="ps-input" value={cms.about.socialTitle} onChange={(e) => patchAbout("socialTitle", e.target.value)} /></label>
            <label><span className="ps-lab">Sosyal</span><textarea className="ps-input ps-area" rows={4} value={cms.about.social} onChange={(e) => patchAbout("social", e.target.value)} /></label>
            <label><span className="ps-lab">Kurucu başlık</span><input className="ps-input" value={cms.about.founderTitle} onChange={(e) => patchAbout("founderTitle", e.target.value)} /></label>
            <label><span className="ps-lab">Kurucu lead</span><input className="ps-input" value={cms.about.founderLead} onChange={(e) => patchAbout("founderLead", e.target.value)} /></label>
            <label><span className="ps-lab">Kurucu metin</span><textarea className="ps-input ps-area" rows={6} value={cms.about.founderBody} onChange={(e) => patchAbout("founderBody", e.target.value)} /></label>
            <label><span className="ps-lab">Kurucu adı</span><input className="ps-input" value={cms.about.founderName} onChange={(e) => patchAbout("founderName", e.target.value)} /></label>
            <label><span className="ps-lab">Kurucu unvan</span><input className="ps-input" value={cms.about.founderRole} onChange={(e) => patchAbout("founderRole", e.target.value)} /></label>
            <label><span className="ps-lab">Pazaryeri başlığı</span><input className="ps-input" value={cms.about.marketTitle} onChange={(e) => patchAbout("marketTitle", e.target.value)} /></label>
          </div>
          <span className="ps-lab">Sayfa görseli</span>
          {cms.about.image ? <img src={cms.about.image} alt="" className="ps-camp-img" /> : null}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => patchAbout("image", url))} />
          <span className="ps-lab">Kurucu görseli</span>
          {cms.about.founderImage ? <img src={cms.about.founderImage} alt="" className="ps-camp-img" /> : null}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0], (url) => patchAbout("founderImage", url))} />
        </article>
      )}

      {tab === "contact" && (
        <article className="ps-card">
          <div className="ps-fields">
            <label><span className="ps-lab">Üst satır</span><input className="ps-input" value={cms.contact.kicker} onChange={(e) => setCms((c) => ({ ...c, contact: { ...c.contact, kicker: e.target.value } }))} /></label>
            <label><span className="ps-lab">Başlık</span><input className="ps-input" value={cms.contact.title} onChange={(e) => setCms((c) => ({ ...c, contact: { ...c.contact, title: e.target.value } }))} /></label>
            <label><span className="ps-lab">Metin</span><textarea className="ps-input ps-area" rows={3} value={cms.contact.text} onChange={(e) => setCms((c) => ({ ...c, contact: { ...c.contact, text: e.target.value } }))} /></label>
            <label><span className="ps-lab">Adres</span><input className="ps-input" value={cms.contact.address} onChange={(e) => setCms((c) => ({ ...c, contact: { ...c.contact, address: e.target.value } }))} /></label>
            <label><span className="ps-lab">Saatler</span><input className="ps-input" value={cms.contact.hours} onChange={(e) => setCms((c) => ({ ...c, contact: { ...c.contact, hours: e.target.value } }))} /></label>
          </div>
          <p className="ps-sub" style={{ marginTop: 12 }}>Telefon ve e-posta Ayarlar → Marka’dan gelir.</p>
        </article>
      )}

      {tab === "faq" && (
        <article className="ps-card">
          {cms.faq.map((x, i) => (
            <div key={i} style={{ marginBottom: 14 }}>
              <label><span className="ps-lab">Soru</span><input className="ps-input" value={x.q} onChange={(e) => setCms((c) => ({ ...c, faq: c.faq.map((f, j) => (j === i ? { ...f, q: e.target.value } : f)) }))} /></label>
              <label><span className="ps-lab">Cevap</span><textarea className="ps-input ps-area" rows={3} value={x.a} onChange={(e) => setCms((c) => ({ ...c, faq: c.faq.map((f, j) => (j === i ? { ...f, a: e.target.value } : f)) }))} /></label>
              <button type="button" className="ps-btn" style={{ marginTop: 8 }} onClick={() => setCms((c) => ({ ...c, faq: c.faq.filter((_, j) => j !== i) }))}>Sil</button>
            </div>
          ))}
          <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, faq: [...c.faq, { q: "", a: "" }] }))}>Soru ekle</button>
        </article>
      )}

      {tab === "legal" && (
        <article className="ps-card">
          {(["terms", "distance", "shipping", "returns", "privacy", "kvkk"] as const).map((k) => (
            <div key={k} style={{ marginBottom: 20 }}>
              <label><span className="ps-lab">{k === "terms" ? "Koşullar başlık" : k === "distance" ? "Mesafeli satış başlık" : k === "shipping" ? "Teslimat başlık" : k === "returns" ? "İade başlık" : k === "privacy" ? "Gizlilik başlık" : "KVKK başlık"}</span>
                <input className="ps-input" value={cms[k].title} onChange={(e) => setCms((c) => ({ ...c, [k]: { ...c[k], title: e.target.value } }))} />
              </label>
              <label><span className="ps-lab">Metin</span>
                <textarea className="ps-input ps-area" rows={8} value={cms[k].body} onChange={(e) => setCms((c) => ({ ...c, [k]: { ...c[k], body: e.target.value } }))} />
              </label>
            </div>
          ))}
        </article>
      )}

      {tab === "menu" && (
        <article className="ps-card">
          {cms.menu.map((m, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr auto auto auto", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <input className="ps-input" value={m.label} onChange={(e) => setMenu(i, { label: e.target.value })} placeholder="Etiket" />
              <input className="ps-input" value={m.to} onChange={(e) => setMenu(i, { to: e.target.value })} placeholder="/" />
              <label className="ps-check" style={{ margin: 0 }}>
                <input type="checkbox" checked={m.enabled !== false} onChange={(e) => setMenu(i, { enabled: e.target.checked })} />
                Açık
              </label>
              <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, menu: move(c.menu, i, -1) }))}>↑</button>
              <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, menu: c.menu.filter((_, j) => j !== i) }))}>Sil</button>
            </div>
          ))}
          <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, menu: [...c.menu, { to: "/", label: "Link", enabled: true }] }))}>Madde ekle</button>
        </article>
      )}

      {tab === "footer" && (
        <article className="ps-card">
          <div className="ps-fields">
            <label><span className="ps-lab">Sütun 1 başlık</span><input className="ps-input" value={cms.footer.col1Title} onChange={(e) => patchFooter("col1Title", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 1 metin</span><textarea className="ps-input ps-area" rows={4} value={cms.footer.col1Text} onChange={(e) => patchFooter("col1Text", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 2 başlık</span><input className="ps-input" value={cms.footer.col2Title} onChange={(e) => patchFooter("col2Title", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 2 metin</span><textarea className="ps-input ps-area" rows={3} value={cms.footer.col2Text} onChange={(e) => patchFooter("col2Text", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 3 başlık (boşsa marka adı)</span><input className="ps-input" value={cms.footer.col3Title} onChange={(e) => patchFooter("col3Title", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 3 metin</span><textarea className="ps-input ps-area" rows={4} value={cms.footer.col3Text} onChange={(e) => patchFooter("col3Text", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 3 buton</span><input className="ps-input" value={cms.footer.col3Cta} onChange={(e) => patchFooter("col3Cta", e.target.value)} /></label>
            <label><span className="ps-lab">Sütun 3 adres</span><input className="ps-input" value={cms.footer.col3Href} onChange={(e) => patchFooter("col3Href", e.target.value)} /></label>
          </div>
          <h2 style={{ marginTop: 20 }}>Alt linkler</h2>
          {cms.footer.links.map((l, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr auto", gap: 8, marginTop: 8 }}>
              <input className="ps-input" value={l.label} onChange={(e) => setCms((c) => ({ ...c, footer: { ...c.footer, links: c.footer.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) } }))} />
              <input className="ps-input" value={l.to} onChange={(e) => setCms((c) => ({ ...c, footer: { ...c.footer, links: c.footer.links.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)) } }))} />
              <button type="button" className="ps-btn" onClick={() => setCms((c) => ({ ...c, footer: { ...c.footer, links: c.footer.links.filter((_, j) => j !== i) } }))}>Sil</button>
            </div>
          ))}
          <button type="button" className="ps-btn" style={{ marginTop: 10 }} onClick={() => setCms((c) => ({ ...c, footer: { ...c.footer, links: [...c.footer.links, { to: "/", label: "Link" }] } }))}>Link ekle</button>
        </article>
      )}
    </div>
  );

  function setBanner(i: number, patch: Partial<CmsBanner>) {
    setCms((c) => ({ ...c, banners: c.banners.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  }
  function setSlide(i: number, patch: Partial<CmsSlide>) {
    setCms((c) => ({ ...c, slides: c.slides.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  }
  function setPost(i: number, patch: Partial<CmsPost>) {
    setCms((c) => ({ ...c, posts: c.posts.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  }
  function setMenu(i: number, patch: Partial<Cms["menu"][number]>) {
    setCms((c) => ({ ...c, menu: c.menu.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  }
  function patchAbout(k: keyof Cms["about"], v: string) {
    setCms((c) => ({ ...c, about: { ...c.about, [k]: v } }));
  }
  function patchFooter(k: keyof Cms["footer"], v: string) {
    setCms((c) => ({ ...c, footer: { ...c.footer, [k]: v } }));
  }
}
