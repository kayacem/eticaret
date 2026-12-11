import { useState } from "react";
import { money } from "../data/shop";

const ST: Record<string, string> = {
  pending: "Bekliyor",
  packing: "Hazırlanıyor",
  shipping: "Kargoda",
  complete: "Teslim edildi",
  cancel: "İptal",
  return: "İade",
  exchange: "Değişim",
  requested: "Talebiniz alındı",
  review: "İnceleniyor",
  approved: "Onaylandı — ürünü gönderin",
  in_transit: "İade kargoda",
  received: "Ürün teslim alındı",
  refunded: "Bedel iade edildi",
  rejected: "Talep reddedildi",
  cancelled: "Talep iptal",
};

export type RetItem = { slug: string; name: string; qty: number; price?: number; image?: string };
export type RetInfo = {
  eligible?: boolean;
  eligibility?: string;
  deadline?: string;
  windowDays?: number;
  needsShip?: boolean;
  reasons?: { id: string; label: string }[];
  request?: {
    id: string;
    status: string;
    reasonLabel: string;
    rejectReason?: string;
    items: RetItem[];
    amount: number;
    cargo?: { company?: string; tracking?: string };
    at: string;
  } | null;
};
export type OrderRow = {
  id: string;
  status: string;
  payment: string;
  paid: boolean;
  total: number;
  items: RetItem[];
  cargo?: { company?: string; tracking?: string; trackUrl?: string };
  return?: RetInfo | null;
};

const ERR: Record<string, string> = {
  yok: "Sipariş bulunamadı. Numara ve telefonu kontrol edin.",
  durum: "Bu sipariş iadeye uygun değil.",
  sure: "14 günlük cayma süresi doldu.",
  acik: "Bu siparişte zaten açık bir iade talebi var.",
  urun: "En az bir ürün seçin.",
  tracking: "Takip numarası girin.",
};

function day(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export function ReturnPanel({
  row,
  phone,
  onUpdate,
}: {
  row: OrderRow;
  phone: string;
  onUpdate: (next: OrderRow) => void;
}) {
  const info = row.return;
  const req = info?.request;
  const [reason, setReason] = useState(info?.reasons?.[0]?.id || "changed");
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>(() =>
    Object.fromEntries((row.items || []).map((i) => [i.slug, i.qty])),
  );
  const [tracking, setTracking] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function post(url: string, body: unknown) {
    setBusy(true);
    setMsg("");
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg(ERR[d.error] || "İşlem başarısız");
      return null;
    }
    return d;
  }

  async function send() {
    const items = (row.items || [])
      .filter((i) => (picked[i.slug] || 0) > 0)
      .map((i) => ({ slug: i.slug, qty: picked[i.slug] }));
    const d = await post("/api/order/return", { id: row.id, phone, items, reason, note });
    if (!d?.ok) return;
    onUpdate({ ...row, return: { ...info, eligible: false, eligibility: "acik", request: d.request } });
  }

  async function sendTrack() {
    const d = await post("/api/order/return/track", { id: row.id, phone, tracking, company: row.cargo?.company || "" });
    if (!d?.ok) return;
    onUpdate({ ...row, return: { ...info, request: d.request } });
  }

  return (
    <div className="mt-6 border-t border-sand pt-5 space-y-3">
      <h2 className="font-medium text-forest">İade talebi</h2>
      {req ? (
        <>
          <p className="text-sm">{ST[req.status] || req.status} · {req.reasonLabel} · {money(req.amount)}</p>
          {req.rejectReason && <p className="text-sm text-earth">{req.rejectReason}</p>}
          {req.cargo?.tracking && <p className="text-sm text-mute">Kargo {req.cargo.company} {req.cargo.tracking}</p>}
          {req.status === "approved" && (
            <div className="space-y-2">
              <p className="text-sm text-mute">Ürünü gönderin, takip numarasını yazın.</p>
              <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="İade kargo takip no" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
              <button type="button" disabled={busy} onClick={sendTrack} className="w-full bg-forest text-cream rounded-full py-3 text-sm disabled:opacity-60">Kargoya verdim</button>
            </div>
          )}
        </>
      ) : info?.eligible ? (
        <>
          <p className="text-sm text-mute">
            {info.windowDays || 14} gün içinde cayma hakkı. Son gün {day(info.deadline)}.
          </p>
          <ul className="space-y-2 text-sm">
            {(row.items || []).map((i) => (
              <li key={i.slug} className="flex items-center justify-between gap-3">
                <span>{i.name}</span>
                <select
                  className="border border-sand rounded-full px-3 py-1 bg-paper text-sm"
                  value={picked[i.slug] || 0}
                  onChange={(e) => setPicked({ ...picked, [i.slug]: Number(e.target.value) })}
                >
                  {Array.from({ length: i.qty + 1 }, (_, n) => (
                    <option key={n} value={n}>{n === 0 ? "İade yok" : `${n} adet`}</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <select className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper text-sm" value={reason} onChange={(e) => setReason(e.target.value)}>
            {(info.reasons || []).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Not (opsiyonel)" className="w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
          <button type="button" disabled={busy} onClick={send} className="w-full bg-forest text-cream rounded-full py-3 text-sm disabled:opacity-60">İade talebi gönder</button>
        </>
      ) : (
        <p className="text-sm text-mute">
          {info?.eligibility === "sure"
            ? `Cayma süresi doldu${info.deadline ? ` (${day(info.deadline)})` : ""}.`
            : info?.eligibility === "durum"
              ? "Bu sipariş durumunda siteden iade açılamaz."
              : "Bu sipariş için yeni iade talebi yok."}
        </p>
      )}
      {msg && <p className="text-sm text-earth">{msg}</p>}
    </div>
  );
}

export { ST as ORDER_ST };
