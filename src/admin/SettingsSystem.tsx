import { useEffect, useState } from "react";
import { DEFAULT_SHOP } from "../shop/defaults";
import type { ShopSettings } from "../shop/types";
import { uploadMedia } from "./upload";
import { num } from "./format";

type Tab = "genel" | "renk" | "ticari" | "smtp" | "dil" | "bakim" | "guvenlik" | "yedek";
type Smtp = { enabled: boolean; host: string; port: number; secure: boolean; user: string; pass: string; from: string; fromName: string };
type Sec = { require2fa: boolean; sessionHours: number };
type Backup = { file: string; size: number; at: string };

const TABS: { id: Tab; label: string }[] = [
  { id: "genel", label: "Genel" },
  { id: "renk", label: "Renkler" },
  { id: "ticari", label: "Para / KDV / fatura" },
  { id: "smtp", label: "E-posta SMTP" },
  { id: "dil", label: "Dil" },
  { id: "bakim", label: "Bakım" },
  { id: "guvenlik", label: "Güvenlik" },
  { id: "yedek", label: "Yedek" },
];

const emptySmtp: Smtp = { enabled: false, host: "", port: 587, secure: false, user: "", pass: "", from: "", fromName: "" };

function mergeShop(raw: Partial<ShopSettings> | undefined): ShopSettings {
  return {
    ...DEFAULT_SHOP,
    ...raw,
    social: { ...DEFAULT_SHOP.social, ...raw?.social },
    contact: { ...DEFAULT_SHOP.contact, ...raw?.contact },
    invoice: { ...DEFAULT_SHOP.invoice, ...raw?.invoice },
    colors: { ...DEFAULT_SHOP.colors, ...raw?.colors },
    languages: raw?.languages?.length ? raw.languages : DEFAULT_SHOP.languages,
    vatRates: raw?.vatRates?.length ? raw.vatRates : DEFAULT_SHOP.vatRates,
  };
}

export default function SettingsSystem() {
  const [tab, setTab] = useState<Tab>("genel");
  const [shop, setShop] = useState<ShopSettings>(DEFAULT_SHOP);
  const [name, setName] = useState("");
  const [smtp, setSmtp] = useState<Smtp>(emptySmtp);
  const [sec, setSec] = useState<Sec>({ require2fa: false, sessionHours: 720 });
  const [backups, setBackups] = useState<Backup[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    fetch("/api/system", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setShop(mergeShop(d.shop));
        setName(d.brandName || "");
        setSmtp({ ...emptySmtp, ...(d.smtp || {}) });
        setSec({ require2fa: !!d.security?.require2fa, sessionHours: d.security?.sessionHours || 720 });
        setBackups(d.backups || []);
      })
      .catch(() => {});
  }

  useEffect(load, []);

  async function save(extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/system", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shop, brandName: name, smtp, security: sec, ...extra }),
    });
    setBusy(false);
    setMsg(r.ok ? "Kaydedildi." : "Kayıt başarısız");
    if (r.ok) load();
  }

  async function onLogo(file: File | undefined, key: "logo" | "favicon") {
    if (!file) return;
    try {
      const url = await uploadMedia(file, "brand");
      setShop((s) => ({ ...s, [key]: url }));
    } catch {
      setMsg("Yükleme başarısız");
    }
  }

  async function testMail() {
    setBusy(true);
    await save();
    const r = await fetch("/api/notify/test", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel: "email" }),
    });
    const d = await r.json();
    setBusy(false);
    setMsg(d.ok ? "Test e-posta gönderildi." : d.error || "Gönderilemedi");
  }

  async function doBackup() {
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/system/backup", { method: "POST", credentials: "include" });
    const d = await r.json();
    setBusy(false);
    setMsg(r.ok ? `Yedek alındı: ${d.file}` : d.error || "Yedek alınamadı");
    load();
  }

  async function restore(file: string) {
    if (!confirm(`${file} geri yüklensin mi? Mevcut veri üzerine yazılır.`)) return;
    setBusy(true);
    const r = await fetch("/api/system/restore", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file }),
    });
    const d = await r.json();
    setBusy(false);
    setMsg(r.ok ? "Geri yüklendi. Sayfayı yenileyin." : d.error || "Geri yüklenemedi");
    load();
  }

  async function removeBackup(file: string) {
    if (!confirm("Yedek silinsin mi?")) return;
    await fetch(`/api/system/backup/${encodeURIComponent(file)}`, { method: "DELETE", credentials: "include" });
    load();
  }

  const c = shop.contact;
  const inv = shop.invoice;
  const so = shop.social;
  const col = shop.colors;

  return (
    <article className="ps-card">
      <div className="ps-head" style={{ marginBottom: 8 }}>
        <div>
          <h2>Sistem ayarları</h2>
          <p className="ps-sub">Site, para birimi, fatura, SMTP, dil, bakım ve yedek</p>
        </div>
        {tab !== "yedek" && (
          <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={() => save()}>
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        )}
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
        <>
          <label className="ps-lab">Site adı</label>
          <input className="ps-input" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="ps-split">
            <div>
              <label className="ps-lab">Logo</label>
              {shop.logo && <img src={shop.logo} alt="" className="ps-cat-preview" style={{ height: 72, width: "auto" }} />}
              <input type="file" accept="image/*" onChange={(e) => onLogo(e.target.files?.[0], "logo")} />
            </div>
            <div>
              <label className="ps-lab">Favicon</label>
              {shop.favicon && <img src={shop.favicon} alt="" width={32} height={32} />}
              <input type="file" accept="image/*" onChange={(e) => onLogo(e.target.files?.[0], "favicon")} />
            </div>
          </div>
          <h2 style={{ marginTop: 18 }}>İletişim</h2>
          <div className="ps-split">
            <div>
              <label className="ps-lab">E-posta</label>
              <input className="ps-input" value={c.email} onChange={(e) => setShop({ ...shop, contact: { ...c, email: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">Telefon</label>
              <input className="ps-input" value={c.phone} onChange={(e) => setShop({ ...shop, contact: { ...c, phone: e.target.value } })} />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">WhatsApp (90…)</label>
              <input className="ps-input" value={c.whatsapp} onChange={(e) => setShop({ ...shop, contact: { ...c, whatsapp: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">Çalışma saatleri</label>
              <input className="ps-input" value={c.hours} onChange={(e) => setShop({ ...shop, contact: { ...c, hours: e.target.value } })} />
            </div>
          </div>
          <label className="ps-lab">Adres</label>
          <textarea className="ps-input ps-area" rows={2} value={c.address} onChange={(e) => setShop({ ...shop, contact: { ...c, address: e.target.value } })} />
          <label className="ps-lab">Harita linki</label>
          <input className="ps-input" value={c.map} onChange={(e) => setShop({ ...shop, contact: { ...c, map: e.target.value } })} />
          <h2 style={{ marginTop: 18 }}>Sosyal medya</h2>
          {(["instagram", "facebook", "twitter", "youtube", "tiktok", "linkedin"] as const).map((k) => (
            <div key={k}>
              <label className="ps-lab">{k}</label>
              <input className="ps-input" value={so[k]} onChange={(e) => setShop({ ...shop, social: { ...so, [k]: e.target.value } })} placeholder="https://" />
            </div>
          ))}
        </>
      )}

      {tab === "renk" && (
        <>
          <p className="ps-sub">Boş bırakılan renk tema paletinden gelir. Tema seçimi “Site teması”nda.</p>
          <div className="ps-sys-colors">
            {(["forest", "sage", "clay", "cream", "paper", "ink"] as const).map((k) => (
              <label key={k} className="ps-lab">
                {k}
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(col[k]) ? col[k] : "#111111"}
                  onChange={(e) => setShop({ ...shop, colors: { ...col, [k]: e.target.value } })}
                />
                <input className="ps-input" value={col[k]} onChange={(e) => setShop({ ...shop, colors: { ...col, [k]: e.target.value } })} placeholder="#…" />
                {col[k] && (
                  <button type="button" className="ps-btn" onClick={() => setShop({ ...shop, colors: { ...col, [k]: "" } })}>
                    Sıfırla
                  </button>
                )}
              </label>
            ))}
          </div>
        </>
      )}

      {tab === "ticari" && (
        <>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Para birimi</label>
              <select className="ps-select" value={shop.currency} onChange={(e) => setShop({ ...shop, currency: e.target.value })}>
                <option value="TRY">TRY ₺</option>
                <option value="USD">USD $</option>
                <option value="EUR">EUR €</option>
                <option value="GBP">GBP £</option>
              </select>
            </div>
            <div>
              <label className="ps-lab">Varsayılan KDV %</label>
              <input className="ps-input" value={shop.vatDefault} onChange={(e) => setShop({ ...shop, vatDefault: Number(e.target.value) || 0 })} />
            </div>
          </div>
          <label className="ps-lab">KDV oranları (virgülle)</label>
          <input
            className="ps-input"
            value={shop.vatRates.join(", ")}
            onChange={(e) => setShop({ ...shop, vatRates: e.target.value.split(/[, ]+/).map(Number).filter((n) => n >= 0) })}
          />
          <label className="ps-check">
            <input type="checkbox" checked={shop.pricesIncludeVat} onChange={(e) => setShop({ ...shop, pricesIncludeVat: e.target.checked })} />
            Fiyatlara KDV dahil
          </label>
          <h2 style={{ marginTop: 18 }}>Fatura bilgileri</h2>
          <label className="ps-lab">Unvan</label>
          <input className="ps-input" value={inv.title} onChange={(e) => setShop({ ...shop, invoice: { ...inv, title: e.target.value } })} />
          <div className="ps-split">
            <div>
              <label className="ps-lab">Vergi dairesi</label>
              <input className="ps-input" value={inv.taxOffice} onChange={(e) => setShop({ ...shop, invoice: { ...inv, taxOffice: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">VKN / TCKN</label>
              <input className="ps-input" value={inv.taxNo} onChange={(e) => setShop({ ...shop, invoice: { ...inv, taxNo: e.target.value } })} />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">MERSİS</label>
              <input className="ps-input" value={inv.mersis} onChange={(e) => setShop({ ...shop, invoice: { ...inv, mersis: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">Tic. sicil no</label>
              <input className="ps-input" value={inv.tradeReg || ""} onChange={(e) => setShop({ ...shop, invoice: { ...inv, tradeReg: e.target.value } })} />
            </div>
          </div>
          <label className="ps-lab">İl</label>
          <input className="ps-input" value={inv.city} onChange={(e) => setShop({ ...shop, invoice: { ...inv, city: e.target.value } })} />
          <label className="ps-lab">Fatura adresi</label>
          <textarea className="ps-input ps-area" rows={2} value={inv.address} onChange={(e) => setShop({ ...shop, invoice: { ...inv, address: e.target.value } })} />
          <div className="ps-split">
            <div>
              <label className="ps-lab">Fatura e-posta</label>
              <input className="ps-input" value={inv.email} onChange={(e) => setShop({ ...shop, invoice: { ...inv, email: e.target.value } })} />
            </div>
            <div>
              <label className="ps-lab">Fatura telefon</label>
              <input className="ps-input" value={inv.phone} onChange={(e) => setShop({ ...shop, invoice: { ...inv, phone: e.target.value } })} />
            </div>
          </div>
        </>
      )}

      {tab === "smtp" && (
        <>
          <label className="ps-check">
            <input type="checkbox" checked={smtp.enabled} onChange={(e) => setSmtp({ ...smtp, enabled: e.target.checked })} />
            SMTP ile e-posta gönder
          </label>
          <p className="ps-sub">Bildirimler ve üye hesap aktivasyon e-postaları bu hesaptan gider.</p>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Sunucu</label>
              <input className="ps-input" value={smtp.host} onChange={(e) => setSmtp({ ...smtp, host: e.target.value })} />
            </div>
            <div>
              <label className="ps-lab">Port</label>
              <input className="ps-input" value={smtp.port} onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) || 587 })} />
            </div>
          </div>
          <label className="ps-check">
            <input type="checkbox" checked={smtp.secure} onChange={(e) => setSmtp({ ...smtp, secure: e.target.checked })} />
            SSL (465)
          </label>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Kullanıcı</label>
              <input className="ps-input" value={smtp.user} onChange={(e) => setSmtp({ ...smtp, user: e.target.value })} autoComplete="off" />
            </div>
            <div>
              <label className="ps-lab">Şifre</label>
              <input className="ps-input" type="password" value={smtp.pass} onChange={(e) => setSmtp({ ...smtp, pass: e.target.value })} autoComplete="new-password" />
            </div>
          </div>
          <div className="ps-split">
            <div>
              <label className="ps-lab">Gönderen</label>
              <input className="ps-input" value={smtp.from} onChange={(e) => setSmtp({ ...smtp, from: e.target.value })} />
            </div>
            <div>
              <label className="ps-lab">Gönderen adı</label>
              <input className="ps-input" value={smtp.fromName} onChange={(e) => setSmtp({ ...smtp, fromName: e.target.value })} />
            </div>
          </div>
          <button type="button" className="ps-btn" disabled={busy} onClick={testMail} style={{ marginTop: 12 }}>
            Test e-posta gönder
          </button>
        </>
      )}

      {tab === "dil" && (
        <>
          <label className="ps-lab">Varsayılan dil</label>
          <select className="ps-select" value={shop.locale} onChange={(e) => setShop({ ...shop, locale: e.target.value })}>
            {shop.languages.filter((l) => l.enabled).map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
          <div className="ps-table-wrap">
            <table className="ps-table">
              <thead>
                <tr><th>Kod</th><th>Ad</th><th>Açık</th></tr>
              </thead>
              <tbody>
                {shop.languages.map((l, i) => (
                  <tr key={l.id + i}>
                    <td>
                      <input className="ps-input" value={l.id} onChange={(e) => {
                        const languages = [...shop.languages];
                        languages[i] = { ...l, id: e.target.value };
                        setShop({ ...shop, languages });
                      }} />
                    </td>
                    <td>
                      <input className="ps-input" value={l.label} onChange={(e) => {
                        const languages = [...shop.languages];
                        languages[i] = { ...l, label: e.target.value };
                        setShop({ ...shop, languages });
                      }} />
                    </td>
                    <td>
                      <input type="checkbox" checked={l.enabled} onChange={(e) => {
                        const languages = [...shop.languages];
                        languages[i] = { ...l, enabled: e.target.checked };
                        setShop({ ...shop, languages });
                      }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="ps-btn"
            style={{ marginTop: 10 }}
            onClick={() => setShop({ ...shop, languages: [...shop.languages, { id: "", label: "", enabled: true }] })}
          >
            Dil ekle
          </button>
        </>
      )}

      {tab === "bakim" && (
        <>
          <label className="ps-check">
            <input type="checkbox" checked={shop.maintenance} onChange={(e) => setShop({ ...shop, maintenance: e.target.checked })} />
            Bakım modu — vitrin kapanır, panel açık kalır
          </label>
          <label className="ps-lab">Ziyaretçi mesajı</label>
          <textarea className="ps-input ps-area" rows={3} value={shop.maintenanceMsg} onChange={(e) => setShop({ ...shop, maintenanceMsg: e.target.value })} />
        </>
      )}

      {tab === "guvenlik" && (
        <>
          <label className="ps-check">
            <input type="checkbox" checked={sec.require2fa} onChange={(e) => setSec({ ...sec, require2fa: e.target.checked })} />
            Tüm kullanıcılar için 2FA zorunlu
          </label>
          <label className="ps-lab">Oturum süresi (saat)</label>
          <input className="ps-input" value={sec.sessionHours} onChange={(e) => setSec({ ...sec, sessionHours: Number(e.target.value) || 720 })} />
          <p className="ps-sub">Giriş 30 gün (720 saat) saklanır, sonra yeniden sorulur. API yeniden başlasa da oturum durur. 2FA hesabım sayfasından açılır.</p>
        </>
      )}

      {tab === "yedek" && (
        <>
          <div className="ps-head-actions" style={{ marginBottom: 12 }}>
            <button type="button" className="ps-btn ps-btn-dark" disabled={busy} onClick={doBackup}>
              {busy ? "Alınıyor…" : "Yedek al"}
            </button>
          </div>
          <p className="ps-sub">config.json ve data/ (sipariş, ürün, ayar). Yüklemeler dahil değil.</p>
          {!backups.length && <p className="ps-empty">Yedek yok</p>}
          {!!backups.length && (
            <div className="ps-table-wrap">
              <table className="ps-table">
                <thead>
                  <tr><th>Dosya</th><th>Boyut</th><th>Tarih</th><th /></tr>
                </thead>
                <tbody>
                  {backups.map((b) => (
                    <tr key={b.file}>
                      <td className="ps-mono">{b.file}</td>
                      <td>{num(Math.round(b.size / 1024))} KB</td>
                      <td>{new Date(b.at).toLocaleString("tr-TR")}</td>
                      <td className="ps-row-act">
                        <a className="ps-btn" href={`/api/system/backup/${encodeURIComponent(b.file)}`} download>İndir</a>
                        <button type="button" className="ps-btn" onClick={() => restore(b.file)}>Geri yükle</button>
                        <button type="button" className="ps-icon-btn is-danger" onClick={() => removeBackup(b.file)}>Sil</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </article>
  );
}
