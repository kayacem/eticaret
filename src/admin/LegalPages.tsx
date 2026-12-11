import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EMPTY_CMS, type Cms } from "../cms/types";
import { useCms } from "../cms/CmsProvider";
import { DEFAULT_SHOP } from "../shop/defaults";
import type { ShopSettings } from "../shop/types";
import { LEGAL_DOCS, ensureLegalFooter, legalBodies, phoneToWa, type LegalFirm, type LegalKey } from "./legalTemplates";
import { pingSetup } from "./setup";

type Firm = {
  unvan: string;
  address: string;
  city: string;
  taxOffice: string;
  taxNo: string;
  tradeReg: string;
  phone: string;
  email: string;
  hours: string;
};

const emptyFirm = (): Firm => ({
  unvan: "",
  address: "",
  city: "",
  taxOffice: "",
  taxNo: "",
  tradeReg: "",
  phone: "",
  email: "",
  hours: "Hafta içi 09:00–18:00",
});

function mergeCms(d: Partial<Cms>): Cms {
  return {
    ...EMPTY_CMS,
    ...d,
    contact: { ...EMPTY_CMS.contact, ...d.contact },
    terms: { ...EMPTY_CMS.terms, ...d.terms },
    privacy: { ...EMPTY_CMS.privacy, ...d.privacy },
    kvkk: { ...EMPTY_CMS.kvkk, ...d.kvkk },
    distance: { ...EMPTY_CMS.distance, ...d.distance },
    shipping: { ...EMPTY_CMS.shipping, ...d.shipping },
    returns: { ...EMPTY_CMS.returns, ...d.returns },
    footer: { ...EMPTY_CMS.footer, ...d.footer, links: d.footer?.links || EMPTY_CMS.footer.links },
  };
}

function firmOf(shop: ShopSettings): Firm {
  const inv = shop.invoice || DEFAULT_SHOP.invoice;
  const c = shop.contact || DEFAULT_SHOP.contact;
  return {
    unvan: inv.title || "",
    address: inv.address || c.address || "",
    city: inv.city || "",
    taxOffice: inv.taxOffice || "",
    taxNo: inv.taxNo || "",
    tradeReg: inv.tradeReg || "",
    phone: inv.phone || c.phone || "",
    email: inv.email || c.email || "",
    hours: c.hours || "Hafta içi 09:00–18:00",
  };
}

export default function LegalPages() {
  const store = useCms();
  const [shop, setShop] = useState<ShopSettings>(DEFAULT_SHOP);
  const [cms, setCms] = useState<Cms>(EMPTY_CMS);
  const [firm, setFirm] = useState<Firm>(emptyFirm);
  const [tab, setTab] = useState<LegalKey>("distance");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    Promise.all([
      fetch("/api/system", { credentials: "include" }).then((r) => r.json()),
      fetch("/api/cms/admin", { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([sys, content]) => {
        const s = { ...DEFAULT_SHOP, ...(sys.shop || {}), contact: { ...DEFAULT_SHOP.contact, ...sys.shop?.contact }, invoice: { ...DEFAULT_SHOP.invoice, ...sys.shop?.invoice } };
        setShop(s);
        setFirm(firmOf(s));
        setCms(mergeCms(content));
      })
      .catch(() => {});
  }

  useEffect(load, []);

  function patchFirm(k: keyof Firm, v: string) {
    setFirm((f) => ({ ...f, [k]: v }));
  }

  function patchDoc(key: LegalKey, field: "title" | "body", v: string) {
    setCms((c) => ({ ...c, [key]: { ...c[key], [field]: v } }));
  }

  function firmPayload(): LegalFirm {
    return {
      unvan: firm.unvan,
      address: firm.address,
      city: firm.city,
      taxOffice: firm.taxOffice,
      taxNo: firm.taxNo,
      tradeReg: firm.tradeReg,
      phone: firm.phone,
      email: firm.email,
      site: window.location.origin,
    };
  }

  async function saveFirm() {
    setBusy(true);
    setMsg("");
    const nextShop: ShopSettings = {
      ...shop,
      contact: {
        ...shop.contact,
        phone: firm.phone,
        email: firm.email,
        address: firm.address,
        hours: firm.hours,
        whatsapp: shop.contact.whatsapp || phoneToWa(firm.phone),
      },
      invoice: {
        ...shop.invoice,
        title: firm.unvan,
        address: firm.address.replace(/\n/g, ", "),
        city: firm.city,
        taxOffice: firm.taxOffice,
        taxNo: firm.taxNo,
        tradeReg: firm.tradeReg,
        email: firm.email,
        phone: firm.phone,
      },
    };
    const r = await fetch("/api/system", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shop: nextShop }),
    });
    setBusy(false);
    if (!r.ok) {
      setMsg("Firma kaydı başarısız");
      return;
    }
    setShop(nextShop);
    setMsg("Firma bilgileri kaydedildi");
  }

  async function saveDocs(next = cms, ok = "Yasal sayfalar kaydedildi") {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/cms", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg("Sayfa kaydı başarısız");
      return;
    }
    setCms(mergeCms(d));
    store.reload();
    pingSetup();
    setMsg(ok);
  }

  function fillTemplates() {
    if (!window.confirm("Altı yasal metin, yukarıdaki firma bilgisiyle yeniden yazılır. Mevcut metinlerin üzerine gider.")) return;
    const bodies = legalBodies(firmPayload());
    const next: Cms = {
      ...cms,
      contact: { ...cms.contact, address: firm.address, hours: firm.hours },
      footer: { ...cms.footer, links: ensureLegalFooter(cms.footer.links) },
    };
    for (const k of Object.keys(bodies) as LegalKey[]) next[k] = { ...bodies[k], sample: true };
    setCms(next);
    void saveDocs(next, "Şablonlar dolduruldu ve kaydedildi");
  }

  const doc = LEGAL_DOCS.find((d) => d.key === tab) || LEGAL_DOCS[0];
  const page = cms[doc.key];
  const posters: LegalKey[] = ["distance", "privacy", "returns"];

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <h1>Yasal sayfalar</h1>
          <p className="ps-sub">Kurulumda örnek metinlerle gelir. Kendi unvanınızı yazıp metni düzenleyene kadar menüde kırmızı nokta kalır.</p>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <article className="ps-card" style={{ marginBottom: 16 }}>
        <h2>Firma / satıcı</h2>
        <p className="ps-sub">İletişim, fatura ve sözleşmeler bu kayıttan beslenir. PayTR canlı moda bu bilgileri ister.</p>
        <div className="ps-fields" style={{ marginTop: 12 }}>
          <label><span className="ps-lab">Unvan</span>
            <input className="ps-input" value={firm.unvan} onChange={(e) => patchFirm("unvan", e.target.value)} placeholder="… SAN. VE TİC. LTD. ŞTİ." />
          </label>
          <label><span className="ps-lab">Adres</span>
            <textarea className="ps-input ps-area" rows={3} value={firm.address} onChange={(e) => patchFirm("address", e.target.value)} placeholder={"Mahalle, sokak, no\nİlçe / İl"} />
          </label>
          <div className="ps-split">
            <label><span className="ps-lab">İl</span>
              <input className="ps-input" value={firm.city} onChange={(e) => patchFirm("city", e.target.value)} />
            </label>
            <label><span className="ps-lab">Vergi dairesi</span>
              <input className="ps-input" value={firm.taxOffice} onChange={(e) => patchFirm("taxOffice", e.target.value)} />
            </label>
          </div>
          <div className="ps-split">
            <label><span className="ps-lab">VKN</span>
              <input className="ps-input" value={firm.taxNo} onChange={(e) => patchFirm("taxNo", e.target.value)} />
            </label>
            <label><span className="ps-lab">Tic. sicil no</span>
              <input className="ps-input" value={firm.tradeReg} onChange={(e) => patchFirm("tradeReg", e.target.value)} />
            </label>
          </div>
          <div className="ps-split">
            <label><span className="ps-lab">Telefon</span>
              <input className="ps-input" value={firm.phone} onChange={(e) => patchFirm("phone", e.target.value)} />
            </label>
            <label><span className="ps-lab">E-posta</span>
              <input className="ps-input" value={firm.email} onChange={(e) => patchFirm("email", e.target.value)} />
            </label>
          </div>
          <label><span className="ps-lab">Çalışma saati</span>
            <input className="ps-input" value={firm.hours} onChange={(e) => patchFirm("hours", e.target.value)} />
          </label>
        </div>
        <div className="ps-head-actions" style={{ marginTop: 14 }}>
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={saveFirm}>Firma bilgisini kaydet</button>
          <button type="button" className="ps-btn" disabled={busy} onClick={fillTemplates}>Şablonları bu firma ile doldur</button>
        </div>
      </article>

      <div className="ps-pay-grid" style={{ marginBottom: 16, gridTemplateColumns: "repeat(3, 1fr)" }}>
        {posters.map((key) => {
          const d = LEGAL_DOCS.find((x) => x.key === key)!;
          const sample = !!cms[key]?.sample;
          return (
            <button
              key={key}
              type="button"
              className={"ps-addr-card" + (tab === key ? " is-live" : "")}
              style={{ margin: 0, textAlign: "left" }}
              onClick={() => setTab(key)}
            >
              <strong>{d.label.replace(" sözleşmesi", "").replace("İptal ve iade", "İade politikası")}</strong>
              <span className={sample ? "ps-pill ps-pill-wait" : "ps-pill ps-pill-ok"} style={{ marginTop: 8 }}>
                {sample ? "Örnek metin" : "Düzenlendi"}
              </span>
              <p className="ps-sub" style={{ marginTop: 8 }}>{d.path}</p>
            </button>
          );
        })}
      </div>

      <div className="ps-tabs">
        {LEGAL_DOCS.map((d) => (
          <button key={d.key} type="button" className={"ps-tab" + (tab === d.key ? " is-on" : "")} onClick={() => setTab(d.key)}>
            {d.label}
            {cms[d.key]?.sample ? <i className="ps-nav-warn" style={{ marginLeft: 8, display: "inline-block", verticalAlign: "middle" }} /> : null}
          </button>
        ))}
      </div>

      <article className="ps-card">
        <div className="ps-head" style={{ marginBottom: 8 }}>
          <div>
            <h2>{doc.label}</h2>
            <p className="ps-sub">
              {doc.hint} · {doc.path}
              {page.sample ? " · Bu örnek metin; kaydetmeden önce kendi işinize göre düzenleyin." : ""}
            </p>
          </div>
          <a className="ps-btn" href={doc.path} target="_blank" rel="noreferrer">Sitede gör</a>
        </div>
        <label><span className="ps-lab">Başlık</span>
          <input className="ps-input" value={page.title} onChange={(e) => patchDoc(doc.key, "title", e.target.value)} />
        </label>
        <label><span className="ps-lab">Metin</span>
          <textarea className="ps-input ps-area ps-legal-area" value={page.body} onChange={(e) => patchDoc(doc.key, "body", e.target.value)} />
        </label>
        <div className="ps-head-actions" style={{ marginTop: 14 }}>
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => saveDocs()}>Sayfaları kaydet</button>
          <Link to="/ps-admin/icerik" className="ps-more">İçerik yönetimi</Link>
        </div>
      </article>
    </div>
  );
}
