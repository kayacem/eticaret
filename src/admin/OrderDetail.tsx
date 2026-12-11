import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, FileText, Package, Printer, Store } from "lucide-react";
import { useShop } from "../shop/ShopProvider";
import { CARGO_FIRMS, day, histLabel, STATUS, STATUS_FLOW, tl } from "./format";
import type { ShopOrder } from "./orderTypes";

const EI_ERR: Record<string, string> = {
  kapalı: "E-fatura kapalı — E-fatura sayfasından aç",
  bağla: "Önce Paraşüt hesabını bağla",
  oauth: "Paraşüt oturumu düştü, yeniden bağla",
  yok: "Sipariş yok",
  kalem: "Faturaya çevrilecek kalem yok",
  api: "Paraşüt Client ID / Secret eksik",
  gib: "GİB kontrolü şu an yapılamıyor",
};

export default function OrderDetail() {
  const { shop } = useShop();
  const { id } = useParams();
  const [o, setO] = useState<ShopOrder | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [shot, setShot] = useState("");
  const [ei, setEi] = useState<{ provider?: string; connected?: boolean; enabled?: boolean }>({});

  function load() {
    fetch(`/api/orders/${id}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setO)
      .catch(() => setErr("Sipariş bulunamadı"));
  }

  useEffect(load, [id]);
  useEffect(() => {
    fetch("/api/einvoice", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setEi({ provider: d.provider, connected: d.connected, enabled: d.enabled }))
      .catch(() => {});
  }, []);

  async function patch(body: Record<string, unknown>) {
    if (!id) return;
    setBusy(true);
    setMsg("");
    const r = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) {
      setMsg("Kaydedilemedi");
      return;
    }
    setO(d);
    if (body.status === "cancel") {
      setMsg(d.stockRestore?.kind === "return" ? "İptal edildi · stok iade edildi" : "Sipariş iptal edildi");
    } else {
      setMsg("Kaydedildi");
    }
  }

  if (err) {
    return (
      <div className="ps-page">
        <p className="ps-sub is-warn">{err}</p>
        <Link to="/ps-admin/siparisler" className="ps-more"><ArrowLeft size={14} /> Listeye dön</Link>
      </div>
    );
  }
  if (!o) return <div className="ps-page"><p className="ps-sub">Yükleniyor…</p></div>;

  const st = STATUS[o.status] || STATUS.pending;
  const city = [o.address?.line, o.address?.city, o.address?.zip].filter(Boolean).join(" · ");

  return (
    <div className="ps-page">
      <div className="ps-head">
        <div>
          <Link to="/ps-admin/siparisler" className="ps-more" style={{ marginTop: 0 }}>
            <ArrowLeft size={14} /> Siparişler
          </Link>
          <h1>#{o.id}</h1>
          <p className="ps-sub">{day(o.createdAt)} · {o.customer?.name} · {st.label}</p>
        </div>
        <div className="ps-head-actions">
          <button type="button" className="ps-btn" onClick={() => window.open(`/api/labels/orders?ids=${encodeURIComponent(o.id)}&kind=order`, "_blank", "noopener")}>
            <Printer size={15} /> Barkod
          </button>
          <button type="button" className="ps-btn" onClick={() => window.open(`/api/labels/orders?ids=${encodeURIComponent(o.id)}&kind=items`, "_blank", "noopener")}>
            Ürün etiketleri
          </button>
          <button type="button" className="ps-btn ps-btn-dark" onClick={() => window.open(`/api/labels/orders?ids=${encodeURIComponent(o.id)}&kind=slip`, "_blank", "noopener")}>
            Paket fişi
          </button>
          <span className={st.cls}>{st.label}</span>
        </div>
      </div>
      {msg && <p className="ps-sub" style={{ marginBottom: 12 }}>{msg}</p>}

      <div className="ps-detail-grid">
        <article className="ps-card">
          <h2>Ürünler</h2>
          <table className="ps-table">
            <thead>
              <tr><th>Ürün</th><th>Adet</th><th>Fiyat</th><th>Toplam</th></tr>
            </thead>
            <tbody>
              {(o.items || []).map((it, i) => (
                <tr key={`${it.slug}-${it.gift ? "g" : "p"}-${i}`}>
                  <td>
                    <div className="ps-prod">
                      {it.image && <img src={it.image} alt="" />}
                      <span>
                        {it.name}
                        {it.gift || it.price === 0 ? <em className="ps-sub"> · Hediye</em> : null}
                      </span>
                    </div>
                  </td>
                  <td>{it.qty}</td>
                  <td>{it.gift || it.price === 0 ? "Ücretsiz" : tl(it.price)}</td>
                  <td>{it.gift || it.price === 0 ? "—" : tl(it.qty * it.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ps-total">Toplam <b>{tl(o.total)}</b></div>
        </article>

        <div className="ps-col-right">
          <article className="ps-card" id="durum">
            <h2>Durum</h2>
            <select
              className="ps-select"
              disabled={busy}
              value={o.status}
              onChange={(e) => patch({ status: e.target.value })}
            >
              {STATUS_FLOW.map((k) => (
                <option key={k} value={k}>{STATUS[k].label}</option>
              ))}
            </select>
            <div className="ps-quick" id="iptal">
              <button type="button" className="ps-btn" disabled={busy || o.status === "cancel"} onClick={() => patch({ status: "cancel" })}>İptal et</button>
              <button type="button" className="ps-btn" disabled={busy || o.status === "return"} onClick={() => patch({ status: "return" })}>İade kapat</button>
              <button type="button" className="ps-btn" disabled={busy || o.status === "exchange"} onClick={() => patch({ status: "exchange" })}>Değişim</button>
            </div>
            {o.status === "cancel" && (o.stockRestore || o.marketNotify) ? <CancelResult o={o} /> : null}
            <p className="ps-sub" style={{ marginTop: 8 }}>Siteden gelen talepler <Link to="/ps-admin/iadeler">İadeler</Link> sürecinde onaylanır; mal gelmeden siparişi iadeye çekmeyin.</p>
          </article>

          {(o.returns || []).length > 0 && (
            <article className="ps-card">
              <h2>İade talebi</h2>
              {(o.returns || []).map((r) => (
                <p key={r.id} className="ps-sub" style={{ marginTop: 8 }}>
                  {r.reasonLabel} · {tl(r.amount)} · {r.status}
                  {r.rejectReason ? ` · ${r.rejectReason}` : ""}
                </p>
              ))}
              <Link to="/ps-admin/iadeler" className="ps-more">Süreci yönet</Link>
            </article>
          )}

          <article className="ps-card">
            <h2>Ödeme</h2>
            <p className="ps-sub">{o.payment}</p>
            <p>
              <span className={o.paid ? "ps-paid yes" : "ps-paid no"}>
                {o.paid ? "Ödendi" : o.payment === "Havale" ? "Havale geldi mi? Eki kontrol et" : "Ödenmedi"}
              </span>
            </p>
            {o.receipt && (
              <button
                type="button"
                className="ps-receipt-card"
                onClick={() => {
                  if (/\.(png|jpe?g|webp)(\?|$)/i.test(o.receipt || "")) setShot(o.receipt || "");
                  else window.open(o.receipt, "_blank", "noopener,noreferrer");
                }}
              >
                {/\.(png|jpe?g|webp)(\?|$)/i.test(o.receipt) ? (
                  <img src={o.receipt} alt="" />
                ) : (
                  <span className="ps-receipt-file"><FileText size={28} /></span>
                )}
                <span>Dekont · bas, büyüt</span>
              </button>
            )}
            {shot && (
              <div className="ps-lightbox" onClick={() => setShot("")} role="presentation">
                <img src={shot} alt="Havale dekontu" />
              </div>
            )}
            <p className="ps-sub" style={{ marginTop: 8 }}>Kart numarası saklanmaz.</p>
            <div className="ps-quick">
              <button
                type="button"
                className="ps-btn"
                disabled={busy}
                onClick={() => patch({ paid: !o.paid })}
              >
                {o.paid ? "Ödenmedi işaretle" : "Ödendi işaretle"}
              </button>
              {!o.paid && (o.payment === "Havale" || o.payment === "Kapıda") && (
                <button
                  type="button"
                  className="ps-btn ps-btn-dark"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setMsg("");
                    const r = await fetch("/api/payments/confirm", {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ orderId: o.id }),
                    });
                    setBusy(false);
                    if (!r.ok) {
                      setMsg("Ödeme onaylanamadı");
                      return;
                    }
                    setMsg("Ödeme onaylandı");
                    load();
                  }}
                >
                  {o.payment === "Havale" ? "Havale geldi" : "Kapıda tahsil"}
                </button>
              )}
              {o.paid && (
                <button
                  type="button"
                  className="ps-btn"
                  disabled={busy}
                  onClick={async () => {
                    if (!confirm("İade kaydı oluşturulsun mu? Kart bilgisi istenmez.")) return;
                    setBusy(true);
                    setMsg("");
                    const r = await fetch("/api/payments/refund", {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ orderId: o.id }),
                    });
                    setBusy(false);
                    if (!r.ok) {
                      setMsg("İade kaydedilemedi");
                      return;
                    }
                    setMsg("İade kaydedildi");
                    load();
                  }}
                >
                  Ödeme iadesi
                </button>
              )}
            </div>
            <Link to="/ps-admin/odemeler" className="ps-more">Ödeme kayıtları</Link>
          </article>

          <article className="ps-card">
            <h2>Kargo</h2>
            {!!o.cargo?.fee && <p className="ps-sub">Ücret {tl(o.cargo.fee)}{o.cargo.desi ? ` · desi ${o.cargo.desi}` : ""}</p>}
            <label className="ps-lab">Firma</label>
            <select
              className="ps-select"
              disabled={busy}
              value={o.cargo?.company || ""}
              onChange={(e) => patch({ cargo: { company: e.target.value, tracking: o.cargo?.tracking || "" } })}
            >
              <option value="">Seçin</option>
              {CARGO_FIRMS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <label className="ps-lab">Takip no</label>
            <form
              key={o.cargo?.tracking || "t"}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                patch({ cargo: { company: o.cargo?.company || "", tracking: String(fd.get("tracking") || "") } });
              }}
            >
              <input name="tracking" className="ps-input" defaultValue={o.cargo?.tracking || ""} placeholder="Takip numarası" />
              <button type="submit" className="ps-btn" disabled={busy} style={{ marginTop: 8 }}>Kaydet</button>
            </form>
            {o.cargo?.trackUrl && o.cargo.tracking && (
              <a className="ps-more" href={o.cargo.trackUrl} target="_blank" rel="noreferrer">Kargo takip</a>
            )}
            <div className="ps-quick">
              <button
                type="button"
                className="ps-btn"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setMsg("");
                  const r = await fetch("/api/shipping/label", {
                    method: "POST",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ orderId: o.id }),
                  });
                  const d = await r.json();
                  setBusy(false);
                  if (!r.ok) {
                    setMsg("Etiket oluşturulamadı");
                    return;
                  }
                  setMsg("Etiket hazır");
                  load();
                  if (d.shipment?.id) window.open(`/api/shipping/label/${encodeURIComponent(d.shipment.id)}`, "_blank", "noopener");
                }}
              >
                Etiket bas
              </button>
            </div>
            <Link to="/ps-admin/kargo" className="ps-more">Kargo yönetimi</Link>
          </article>
        </div>
      </div>

      <div className="ps-detail-grid" style={{ marginTop: 14 }}>
        <article className="ps-card">
          <h2>Müşteri</h2>
          <p><b>{o.customer?.name}</b></p>
          <p className="ps-sub">{o.customer?.phone} · {o.customer?.email}</p>
          <p style={{ marginTop: 10 }}>{city || "Adres yok"}</p>
          {o.customer?.phone && (
            <Link
              to={`/ps-admin/musteriler/${String(o.customer.phone).replace(/\D/g, "")}`}
              className="ps-more"
            >
              Müşteri kartı
            </Link>
          )}
        </article>

        <article className="ps-card" id="fatura">
          <h2>Fatura</h2>
          <p>
            <span className={o.invoice?.type === "kurumsal" ? "ps-pill ps-pill-prog" : "ps-pill ps-pill-off"}>
              {o.invoice?.type === "kurumsal" ? "Kurumsal" : "Bireysel"}
            </span>
          </p>
          <p style={{ marginTop: 10 }}><b>{o.invoice?.name || o.customer?.name}</b></p>
          {o.invoice?.type === "kurumsal" && (
            <>
              {o.invoice?.taxOffice && <p className="ps-sub">Vergi dairesi {o.invoice.taxOffice}</p>}
              {o.invoice?.taxNo && <p className="ps-sub">VKN {o.invoice.taxNo}</p>}
            </>
          )}
          <p style={{ marginTop: 8 }}>{o.invoice?.address || city}</p>
          {shop.invoice.title && (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid #f1f3f5" }}>
              <p className="ps-sub">Satıcı</p>
              <p><b>{shop.invoice.title}</b></p>
              {shop.invoice.taxOffice && <p className="ps-sub">VD {shop.invoice.taxOffice}</p>}
              {shop.invoice.taxNo && <p className="ps-sub">VKN {shop.invoice.taxNo}</p>}
              {shop.invoice.mersis && <p className="ps-sub">MERSİS {shop.invoice.mersis}</p>}
              {shop.invoice.tradeReg && <p className="ps-sub">Tic. Sic. {shop.invoice.tradeReg}</p>}
              {(shop.invoice.address || shop.invoice.city) && (
                <p className="ps-sub">{[shop.invoice.address, shop.invoice.city].filter(Boolean).join(" · ")}</p>
              )}
              {shop.invoice.email && <p className="ps-sub">{shop.invoice.email}</p>}
              {shop.invoice.phone && <p className="ps-sub">{shop.invoice.phone}</p>}
            </div>
          )}
          {o.einvoice?.no && (
            <p style={{ marginTop: 10 }}>
              {o.einvoice.url ? (
                <a className="ps-more" href={o.einvoice.url} target="_blank" rel="noreferrer">
                  {o.einvoice.eDoc === "einvoice" ? "e-Fatura" : "e-Arşiv"} {o.einvoice.no}
                </a>
              ) : (
                <span className="ps-sub">{o.einvoice.eDoc === "einvoice" ? "e-Fatura" : "Fatura"} {o.einvoice.no}</span>
              )}
              {o.einvoice.status && (
                <span className={o.einvoice.status === "sent" ? "ps-pill ps-pill-ok" : o.einvoice.status === "error" ? "ps-pill ps-pill-off" : "ps-pill ps-pill-wait"} style={{ marginLeft: 8 }}>
                  {o.einvoice.status === "sent" ? (o.einvoice.provider === "parasut" ? "Paraşüt" : "Kesildi") : o.einvoice.status === "pending" ? "Gönderiliyor" : o.einvoice.status === "error" ? "Hata" : o.einvoice.status}
                </span>
              )}
            </p>
          )}
          {o.einvoice?.error && <p className="ps-sub is-warn">{o.einvoice.error}</p>}
          <div className="ps-quick" style={{ marginTop: 12 }}>
            <button type="button" className="ps-btn" onClick={() => window.print()}>Yazdır</button>
            <button
              type="button"
              className="ps-btn ps-btn-dark"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setMsg("");
                const already = ei.provider === "parasut" ? o.einvoice?.parasutId : o.einvoice?.url;
                const path = already && o.einvoice?.status === "pending"
                  ? `/api/einvoice/${encodeURIComponent(o.id)}/refresh`
                  : `/api/einvoice/${encodeURIComponent(o.id)}`;
                const r = await fetch(path, { method: "POST", credentials: "include" });
                const d = await r.json();
                setBusy(false);
                if (!r.ok) {
                  setMsg(EI_ERR[d.error] || d.error || "Fatura gönderilemedi");
                  load();
                  return;
                }
                setMsg(d.exists ? "Fatura zaten var" : ei.provider === "parasut" ? "Paraşüt’e gönderildi" : "E-arşiv kesildi");
                load();
                if (d.einvoice?.url) window.open(d.einvoice.url, "_blank");
              }}
            >
              {ei.provider === "parasut"
                ? o.einvoice?.parasutId
                  ? o.einvoice.status === "pending"
                    ? "Durumu yenile"
                    : "Paraşüt faturası"
                  : "Paraşüt’e fatura gönder"
                : "E-arşiv kes"}
            </button>
            {ei.provider === "parasut" && !ei.connected && (
              <Link to="/ps-admin/e-fatura" className="ps-btn">Paraşüt’ü bağla</Link>
            )}
          </div>
        </article>
      </div>

      <div className="ps-detail-grid" style={{ marginTop: 14 }}>
        <article className="ps-card">
          <h2>Sipariş notları</h2>
          <ul className="ps-notes">
            {(o.notes || []).length === 0 && <li className="ps-empty">Not yok</li>}
            {(o.notes || []).map((n, i) => (
              <li key={i}>
                <span>{n.text}</span>
                <em>{n.by} · {day(n.at)}</em>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!note.trim()) return;
              patch({ note: note.trim() }).then(() => setNote(""));
            }}
            className="ps-note-form"
          >
            <input value={note} onChange={(e) => setNote(e.target.value)} className="ps-input" placeholder="Not ekle…" />
            <button type="submit" className="ps-btn ps-btn-dark" disabled={busy || !note.trim()}>Ekle</button>
          </form>
        </article>

        <article className="ps-card">
          <h2>Sipariş geçmişi</h2>
          <ol className="ps-hist">
            {[...(o.history || [])].reverse().map((h, i) => (
              <li key={i}>
                <b>{histLabel(h)}</b>
                <em>{h.by} · {day(h.at)}</em>
              </li>
            ))}
          </ol>
        </article>
      </div>
    </div>
  );
}

const MARKET_NAME: Record<string, string> = {
  trendyol: "Trendyol",
  hepsiburada: "Hepsiburada",
  pazaryeri: "Pazaryeri",
};

function CancelResult({ o }: { o: ShopOrder }) {
  const lines = o.stockRestore?.lines || [];
  const markets = o.marketNotify || [];
  const ok = markets.some((m) => m.ok && !m.skipped);
  const skip = markets.length > 0 && markets.every((m) => m.skipped);
  const err = markets.find((m) => !m.ok && !m.skipped);
  return (
    <div className="ps-cancel-flow">
      {lines.length ? (
        lines.map((l) => (
          <div key={l.slug} className="ps-cancel-card">
            <span className="ps-cancel-ico"><Package size={18} /></span>
            <div>
              <b>Stok güncellendi</b>
              <p className="ps-sub">{l.name}</p>
              <p className="ps-cancel-delta">
                {l.from} → {l.to} <em>+{l.qty} adet</em>
              </p>
            </div>
          </div>
        ))
      ) : (
        <div className="ps-cancel-card">
          <span className="ps-cancel-ico"><Package size={18} /></span>
          <div>
            <b>Stok</b>
            <p className="ps-sub">Bu sipariş stoğu zaten iade edilmiş veya düşülmemişti</p>
          </div>
        </div>
      )}
      <div className="ps-cancel-card">
        <span className="ps-cancel-ico"><Store size={18} /></span>
        <div>
          <b>
            {ok ? "Pazaryeri bilgilendirildi" : skip ? "Pazaryeri bağlı değil" : "Pazaryeri bildirilemedi"}
            {ok ? <Check size={14} /> : null}
          </b>
          <p className="ps-sub">
            {ok
              ? markets
                  .filter((m) => m.ok && !m.skipped)
                  .map((m) => `${MARKET_NAME[m.channel] || m.channel}${m.kind ? ` ${m.kind}` : ""}`)
                  .join(" · ")
              : skip
                ? "Bağlı pazaryeri yok; stok sitede güncellendi"
                : err?.error || "Bildirim gönderilemedi"}
          </p>
        </div>
      </div>
    </div>
  );
}
