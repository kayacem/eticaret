import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCart } from "../cart";
import RelatedProducts from "../components/RelatedProducts";
import { money } from "../data/shop";
import { useGrow } from "../grow/GrowProvider";
import { useMember } from "../member/MemberProvider";
import { useShop } from "../shop/ShopProvider";

const COUPON_ERR: Record<string, string> = {
  adet: "Katlı indirim için yeterli adet yok",
  kod: "Kupon kodu girin",
  bulunamadı: "Geçersiz kupon",
  pasif: "Bu kupon kapalı",
  süre: "Kupon süresi dolmuş",
  limit: "Kullanım limiti doldu",
  ilk: "Yalnızca ilk alışverişte geçerli",
  min: "Minimum sepet tutarına ulaşılmadı",
  ürün: "Sepette bu kupona uygun ürün yok",
  kategori: "Sepette bu kategori yok",
};

type Deal = { code: string; discount: number; freeShip: boolean; label: string; total: number; auto?: boolean };
type GiftDeal = { slug: string; name: string; image: string; code: string; label: string };
type GiftHint = { remain: number; minCart: number; name: string };
type PayMethods = {
  card: { enabled: boolean; title: string; provider: string; providerLabel?: string };
  transfer: { enabled: boolean; title: string; fee: number; iban: string; accountName: string; bank: string; instruction: string };
  cod: { enabled: boolean; title: string; fee: number };
  wallet?: { enabled: boolean; title: string; members?: boolean };
};
type Done = {
  id: string;
  method: string;
  total: number;
  payment?: string;
  bank?: { iban: string; accountName: string; bank: string; instruction: string } | null;
  iframe?: string;
};

const PAY_IDS = ["transfer", "cod", "card", "wallet"] as const;
type PayId = (typeof PAY_IDS)[number];

function ibanPretty(iban: string) {
  return iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();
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

export default function Cart() {
  const { items, total, setQty, remove, clear } = useCart();
  const { shop } = useShop();
  const { abandonCart, orderTrack, bulkDiscount, members } = useGrow();
  const { member, refresh } = useMember();
  const [sp] = useSearchParams();
  const [code, setCode] = useState(sp.get("kupon") || "");
  const [deal, setDeal] = useState<Deal | null>(null);
  const [gift, setGift] = useState<GiftDeal | null>(null);
  const [giftHint, setGiftHint] = useState<GiftHint | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [pay, setPay] = useState<PayId | "">("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [methods, setMethods] = useState<PayMethods | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [ship, setShip] = useState<{ fee: number; free: boolean; freeOver: number; desi: number } | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpOk, setOtpOk] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpVia, setOtpVia] = useState("");
  const [otpWait, setOtpWait] = useState(0);
  const [receiptName, setReceiptName] = useState("");
  const [receiptData, setReceiptData] = useState("");
  const [copied, setCopied] = useState(false);
  const [bill, setBill] = useState<"bireysel" | "kurumsal">("bireysel");
  const [company, setCompany] = useState("");
  const [taxOffice, setTaxOffice] = useState("");
  const [taxNo, setTaxNo] = useState("");
  const [addrId, setAddrId] = useState("");

  useEffect(() => {
    fetch("/api/payments/methods")
      .then((r) => r.json())
      .then(setMethods)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!member) return;
    if (!name) setName(member.name || "");
    if (!email) setEmail(member.email || "");
    if (!phone) setPhone(member.phone || "");
    const saved = member.addresses || [];
    if (!address && saved.length) {
      const def = saved.find((a) => a.isDefault) || saved[0];
      setAddrId(def.id);
      setAddress(def.line);
      setCity(def.city || "");
      if (def.phone && !phone) setPhone(def.phone);
    }
  }, [member]);

  const openPays = useMemo(() => {
    if (!methods) return [] as { id: PayId; title: string }[];
    return PAY_IDS.filter((id) => {
      if (id === "card") return methods.card.enabled;
      if (id === "transfer") return methods.transfer.enabled && !!methods.transfer.iban;
      if (id === "wallet") return !!methods.wallet?.enabled;
      return methods.cod.enabled;
    }).map((id) => ({
      id,
      title:
        id === "card"
          ? methods.card.title || "Kredi kartı"
          : id === "transfer"
            ? methods.transfer.title || "Havale / EFT"
            : id === "wallet"
              ? methods.wallet?.title || "Bakiyeyle öde"
              : methods.cod.title || "Kapıda ödeme",
    }));
  }, [methods]);

  useEffect(() => {
    if (!openPays.length) return;
    if (pay && openPays.some((m) => m.id === pay)) return;
    const prefer =
      member && (member.credit || 0) > 0
        ? openPays.find((m) => m.id === "wallet")
        : openPays.find((m) => m.id !== "wallet");
    setPay((prefer || openPays[0]).id);
  }, [openPays, pay, member]);

  useEffect(() => {
    if (otpWait <= 0) return;
    const t = window.setTimeout(() => setOtpWait((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [otpWait]);

  useEffect(() => {
    if (!abandonCart || !items.length || phone.replace(/\D/g, "").length < 10) return;
    const t = window.setTimeout(() => {
      fetch("/api/grow/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          items: items.map((i) => ({ slug: i.product.slug, name: i.product.name, qty: i.qty, price: i.product.price })),
        }),
      }).catch(() => {});
    }, 2500);
    return () => window.clearTimeout(t);
  }, [items, phone]);

  const payload = useMemo(
    () => ({
      code,
      items: items.map((i) => ({ slug: i.product.slug, qty: i.qty, price: i.product.price, kind: i.product.kind })),
    }),
    [code, items],
  );

  async function apply(next = code) {
    const raw = next.trim();
    if (!raw) {
      if (!bulkDiscount || !items.length) {
        setDeal(null);
        setErr("");
        return;
      }
      setBusy(true);
      setErr("");
      const r = await fetch("/api/coupon/auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      setBusy(false);
      if (!d.ok) {
        setDeal(null);
        return;
      }
      setDeal({ code: d.code, discount: d.discount, freeShip: d.freeShip, label: d.label, total: d.total, auto: true });
      return;
    }
    setBusy(true);
    setErr("");
    const r = await fetch("/api/coupon/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, code: raw }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setDeal(null);
      setErr(COUPON_ERR[d.error] || (d.error === "adet" ? "Katlı indirim için yeterli adet yok" : "Kupon uygulanamadı"));
      return;
    }
    setDeal({ code: d.code, discount: d.discount, freeShip: d.freeShip, label: d.label, total: d.total, auto: !!d.auto });
  }

  useEffect(() => {
    if (!items.length) return;
    if (sp.get("kupon")) apply(sp.get("kupon") || "");
    else apply("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  useEffect(() => {
    if (deal) apply(deal.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  useEffect(() => {
    if (!items.length) {
      setGift(null);
      setGiftHint(null);
      return;
    }
    fetch("/api/coupon/gift", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.gift) {
          setGift({ slug: d.gift.slug, name: d.gift.name, image: d.gift.image, code: d.code, label: d.label });
          setGiftHint(null);
          return;
        }
        setGift(null);
        if (d.error === "min" && d.remain > 0) {
          setGiftHint({ remain: d.remain, minCart: d.minCart, name: d.name || "" });
        } else {
          setGiftHint(null);
        }
      })
      .catch(() => {
        setGift(null);
        setGiftHint(null);
      });
  }, [payload]);

  const sum = deal ? deal.total : total;
  const fee = pay === "transfer" ? methods?.transfer.fee || 0 : pay === "cod" ? methods?.cod.fee || 0 : 0;
  const shipFee = ship ? ship.fee : 0;
  const grand = sum + fee + shipFee;
  const cardLabel = methods?.card.providerLabel || (methods?.card.provider === "paytr" ? "PayTR" : methods?.card.provider === "stripe" ? "Stripe" : "iyzico");

  useEffect(() => {
    if (!items.length) return;
    fetch("/api/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({ slug: i.product.slug, qty: i.qty })),
        total: sum,
        freeShip: !!deal?.freeShip,
      }),
    })
      .then((r) => r.json())
      .then(setShip)
      .catch(() => {});
  }, [items, sum, deal?.freeShip]);

  async function sendOtp() {
    if (!name.trim() || phone.replace(/\D/g, "").length < 10) {
      setErr("Kapıda ödeme için ad soyad ve telefon gerekli");
      return;
    }
    setOtpBusy(true);
    setErr("");
    const r = await fetch("/api/checkout/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send", phone, name }),
    });
    const d = await r.json();
    setOtpBusy(false);
    if (!d.ok) {
      setErr(
        d.error === "phone"
          ? "Geçerli bir telefon girin"
          : d.error === "wait"
            ? "Yeni kod için biraz bekleyin"
            : d.error === "limit"
              ? "Çok fazla kod istendi, sonra deneyin"
              : d.error === "deliver"
                ? "Kod gönderilemedi. Ödemeler → Kapıda ayarına WhatsApp token ekleyin veya SMS açın."
                : "Kod gönderilemedi. WhatsApp veya SMS ayarını kontrol edin.",
      );
      return;
    }
    setOtpSent(true);
    setOtpOk(false);
    setOtp("");
    setOtpVia(d.via || "");
    setOtpWait(45);
  }

  async function checkOtp() {
    setOtpBusy(true);
    setErr("");
    const r = await fetch("/api/checkout/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", phone, code: otp }),
    });
    const d = await r.json();
    setOtpBusy(false);
    if (!d.ok) {
      setErr(
        d.error === "expired"
          ? "Kodun süresi doldu, yeniden gönderin"
          : d.error === "tries"
            ? "Çok fazla hatalı deneme"
            : "Kod hatalı",
      );
      return;
    }
    setOtpOk(true);
  }

  async function onReceipt(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErr("Dekont en fazla 5 MB olabilir");
      return;
    }
    const ok = /\.(png|jpe?g|webp|pdf)$/i.test(file.name);
    if (!ok) {
      setErr("Dekont jpg, png, webp veya pdf olmalı");
      return;
    }
    setErr("");
    setReceiptName(file.name);
    setReceiptData(await fileToB64(file));
  }

  async function checkout() {
    if (!pay) {
      setErr("Bir ödeme yöntemi seçin");
      return null;
    }
    if (!name.trim() || phone.replace(/\D/g, "").length < 10) {
      setErr("Ad soyad ve telefon gerekli");
      return null;
    }
    if (pay === "cod" && !otpOk) {
      setErr("WhatsApp onay kodunu doğrulayın");
      return null;
    }
    if (pay === "transfer" && !receiptData) {
      setErr("Havale dekontunu yükleyin");
      return null;
    }
    if (pay === "wallet" && !member) {
      setErr("Bakiyeyle ödemek için giriş yapın");
      return null;
    }
    if (pay === "wallet" && member && (member.credit || 0) + 0.009 < grand) {
      setErr("Bakiyeniz bu sipariş için yetersiz");
      return null;
    }
    if (bill === "kurumsal") {
      const vkn = taxNo.replace(/\D/g, "");
      if (!company.trim() || !taxOffice.trim() || vkn.length < 10) {
        setErr("Kurumsal fatura için şirket adı, vergi dairesi ve vergi numarası gerekli");
        return null;
      }
    }
    setBusy(true);
    setErr("");
    const r = await fetch("/api/checkout", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({ slug: i.product.slug, qty: i.qty })),
        payment: pay,
        name,
        phone,
        city,
        address,
        code: deal?.code || "",
        freeShip: !!deal?.freeShip,
        receipt: receiptData,
        receiptName,
        email,
        invoiceType: bill,
        company,
        taxOffice,
        taxNo,
      }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setErr(
        d.error === "stok"
          ? `${d.name || "Ürün"} stokta yok`
          : d.error === "adet"
            ? `${d.name || "Ürün"} için yetersiz stok (${d.stock ?? 0})`
            : d.error === "method"
              ? "Bu ödeme yöntemi kapalı"
              : d.error === "provider"
                ? "Kart ödemesi için sağlayıcı ayarlanmamış"
                : d.error === "card"
                  ? "Kart bilgisi bu sitede alınmaz"
                  : d.error === "kupon"
                    ? COUPON_ERR[d.reason] || "Kupon uygulanamadı"
                    : d.error === "iletisim"
                      ? "Ad soyad ve telefon gerekli"
                      : d.error === "otp"
                        ? "WhatsApp onay kodunu doğrulayın"
                        : d.error === "receipt"
                          ? "Havale dekontunu yükleyin"
                          : d.error === "boyut"
                            ? "Dekont en fazla 5 MB olabilir"
                            : d.error === "type"
                              ? "Dekont jpg, png, webp veya pdf olmalı"
                              : d.error === "fatura"
                                ? "Kurumsal fatura için şirket adı, vergi dairesi ve vergi numarası gerekli"
                              : d.error === "paytr"
                                ? d.reason || "PayTR ödeme sayfası açılamadı"
                                : d.error === "uye"
                                  ? "Bakiyeyle ödemek için giriş yapın"
                                  : d.error === "bakiye"
                                    ? "Bakiyeniz bu sipariş için yetersiz"
                                    : "Sipariş alınamadı",
      );
      return null;
    }
    return d as Done & { ok: boolean; iframe?: string };
  }

  const payBack = sp.get("pay");
  useEffect(() => {
    if (payBack === "ok") clear();
  }, [payBack, clear]);

  if (payBack === "ok" || payBack === "fail") {
    return (
      <div className="max-w-xl mx-auto px-5 py-16">
        <h1 className="font-display text-3xl uppercase">{payBack === "ok" ? "Ödeme alındı" : "Ödeme tamamlanmadı"}</h1>
        <p className="mt-3 text-mute">
          {payBack === "ok"
            ? "Kart ödemesi PayTR tarafından onaylandı. Siparişiniz hazırlanacak."
            : "Kart ödemesi başarısız veya iptal edildi. Sepetten tekrar deneyebilirsiniz."}
        </p>
        {sp.get("oid") && <p className="mt-2 text-sm text-mute">#{sp.get("oid")}</p>}
        <Link to="/magaza" className="inline-block mt-8 bg-forest text-cream rounded-full px-6 py-2.5 text-sm">Mağazaya dön</Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className={done.iframe ? "max-w-3xl mx-auto px-5 py-10" : "max-w-xl mx-auto px-5 py-16"}>
        <h1 className="font-display text-3xl uppercase">{done.iframe ? "Kart ile öde" : "Sipariş alındı"}</h1>
        <p className="mt-3 text-mute">#{done.id} · {money(done.total)}</p>
        {done.method === "transfer" && done.bank && (
          <div className="mt-8 bg-cream rounded-2xl p-5 border border-sand space-y-2 text-sm">
            <p className="font-medium text-forest">Havale / EFT</p>
            {done.bank.bank && <p>{done.bank.bank}</p>}
            {done.bank.accountName && <p>{done.bank.accountName}</p>}
            {done.bank.iban && <p className="tracking-wide">{ibanPretty(done.bank.iban)}</p>}
            <p className="text-mute">{done.bank.instruction || "Açıklamaya sipariş numarasını yazın."}</p>
            <p className="text-sage">Dekontunuz alındı, havale onayından sonra kargoya verilir.</p>
          </div>
        )}
        {done.method === "cod" && <p className="mt-6 text-forest">Kapıda ödeme. Teslimatta tahsil edilecek.</p>}
        {done.iframe && (
          <div className="mt-6 rounded-2xl overflow-hidden border border-sand bg-paper">
            <iframe
              title="PayTR"
              src={done.iframe}
              className="w-full min-h-[720px] border-0"
              allow="payment"
            />
          </div>
        )}
        {done.method === "card" && !done.iframe && (
          <p className="mt-6 text-forest">Kart ödemesi {done.payment || cardLabel} sayfasında tamamlanır. Kart numarası bu sitede saklanmaz.</p>
        )}
        {orderTrack && <Link to={`/siparis-takip`} className="inline-block mt-4 text-sm text-sage underline">Siparişi takip et</Link>}
        <Link to="/magaza" className="inline-block mt-8 bg-forest text-cream rounded-full px-6 py-2.5 text-sm">Mağazaya dön</Link>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Sepet boş</h1>
        <Link to="/magaza" className="inline-block mt-6 bg-forest text-cream rounded-full px-6 py-2.5 text-sm">Mağazaya dön</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-5 md:px-8 py-10">
      <h1 className="font-display text-4xl uppercase mb-8">Sepet</h1>
      <ul className="space-y-4">
        {items.map(({ product: p, qty }) => (
          <li key={p.slug} className="flex gap-4 bg-cream rounded-2xl p-3 border border-sand">
            <img src={p.image} alt="" className="w-20 h-20 rounded-xl object-cover" />
            <div className="flex-1">
              <div className="font-medium text-forest">{p.name}</div>
              <div className="text-sm text-mute">{money(p.price)}</div>
              <div className="flex items-center gap-2 mt-2">
                <button className="w-7 h-7 border border-sand rounded-full" onClick={() => setQty(p.slug, qty - 1)}>−</button>
                <span>{qty}</span>
                <button className="w-7 h-7 border border-sand rounded-full" onClick={() => setQty(p.slug, qty + 1)}>+</button>
                <button className="ml-auto text-xs text-earth" onClick={() => remove(p.slug)}>Kaldır</button>
              </div>
            </div>
          </li>
        ))}
        {gift && (
          <li className="flex gap-4 bg-cream rounded-2xl p-3 border border-sand">
            {gift.image ? <img src={gift.image} alt="" className="w-20 h-20 rounded-xl object-cover" /> : <span className="w-20 h-20 rounded-xl bg-foam" />}
            <div className="flex-1">
              <div className="font-medium text-forest">{gift.name}</div>
              <div className="text-sm text-sage">Hediye · Ücretsiz</div>
              <p className="text-xs text-mute mt-1">{gift.label}</p>
            </div>
          </li>
        )}
      </ul>
      {giftHint && (
        <p className="text-sm text-sage mt-4">
          {money(giftHint.remain)} daha ekle{giftHint.name ? ` — sepete ${giftHint.name} hediye` : " — sepete hediye ürün"}.
        </p>
      )}

      <form
        className="mt-8 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Kupon kodu"
          className="flex-1 border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm"
        />
        <button type="submit" disabled={busy} className="bg-forest text-cream rounded-full px-5 py-2.5 text-sm">
          {busy ? "…" : "Uygula"}
        </button>
      </form>
      {err && <p className="text-sm text-earth mt-2">{err}</p>}
      {deal && (
        <p className="text-sm text-sage mt-2">
          {deal.code}: {deal.label}
          {deal.freeShip ? " · ücretsiz kargo" : ""}
        </p>
      )}

      <div className="mt-6 space-y-2">
        <div className="flex items-center justify-between text-mute">
          <span>Ara toplam</span>
          <span>{money(total)}</span>
        </div>
        {deal && deal.discount > 0 && (
          <div className="flex items-center justify-between text-sage">
            <span>İndirim</span>
            <span>−{money(deal.discount)}</span>
          </div>
        )}
        {fee > 0 && (
          <div className="flex items-center justify-between text-mute">
            <span>Ödeme ücreti</span>
            <span>{money(fee)}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-mute">
          <span>Kargo</span>
          <span>{shipFee > 0 ? money(shipFee) : ship?.free ? "Ücretsiz" : "—"}</span>
        </div>
        {ship && ship.freeOver > 0 && !ship.free && (
          <p className="text-xs text-mute">{money(ship.freeOver)} üzeri kargo bedava</p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-mute">Toplam</span>
          <span className="text-2xl text-forest">{money(grand)}</span>
        </div>
        <p className="text-xs text-mute">
          {shop.pricesIncludeVat
            ? `Fiyatlara %${shop.vatDefault} KDV dahildir`
            : `Fiyatlara KDV dahil değildir (KDV %${shop.vatDefault})`}
        </p>
      </div>

      <div className="mt-8 space-y-2">
        {members && !member && (
          <p className="text-sm text-mute mb-3">
            Kayıtlı müşteri misiniz? <Link to="/giris" className="underline text-sage">Giriş yapın</Link>
            {" · "}
            <Link to="/uye-ol" className="underline text-sage">Üye olun</Link>
          </p>
        )}
        {members && member && (
          <p className="text-sm text-sage mb-3">
            {member.name || member.email} olarak alışveriş. <Link to="/hesap" className="underline">Hesabım</Link>
          </p>
        )}
        <p className="text-sm text-mute mb-3">Ödeme yöntemi</p>
        {!openPays.length && <p className="text-sm text-earth">Şu an açık ödeme yöntemi yok.</p>}
        {openPays.map((m) => {
          const walletLow = m.id === "wallet" && !!member && (member.credit || 0) + 0.009 < grand;
          const walletNeed = m.id === "wallet" && !member;
          return (
            <label key={m.id} className={"flex items-center gap-3 rounded-2xl border px-4 py-3 cursor-pointer " + (pay === m.id ? "border-forest bg-foam" : "border-sand")}>
              <input type="radio" name="pay" checked={pay === m.id} onChange={() => { setPay(m.id); setErr(""); }} />
              <span className="text-sm text-forest">{m.title}</span>
              {m.id === "card" && <span className="ml-auto text-xs text-mute">{cardLabel}</span>}
              {m.id === "wallet" && member && (
                <span className={"ml-auto text-xs " + (walletLow ? "text-earth" : "text-mute")}>
                  {money(member.credit || 0)} bakiye{walletLow ? " · yetersiz" : ""}
                </span>
              )}
              {walletNeed && <span className="ml-auto text-xs text-mute">Üye girişi gerekir</span>}
            </label>
          );
        })}
      </div>

      {pay && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad soyad" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" required />
          <input value={phone} onChange={(e) => { setPhone(e.target.value); setOtpSent(false); setOtpOk(false); }} placeholder="Telefon" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" required />
          {member && (member.addresses || []).length > 0 && (
            <div className="sm:col-span-2 grid gap-2">
              <p className="text-sm text-mute">Kayıtlı adres</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(member.addresses || []).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={
                      "text-left rounded-2xl border px-4 py-3 " +
                      (addrId === a.id ? "border-forest bg-foam" : "border-sand")
                    }
                    onClick={() => {
                      setAddrId(a.id);
                      setAddress(a.line);
                      setCity(a.city || "");
                      if (a.phone) setPhone(a.phone);
                    }}
                  >
                    <span className="block text-sm font-medium text-forest">{a.title}</span>
                    <span className="block text-xs text-mute mt-1">
                      {a.line}
                      {a.city ? ` · ${a.city}` : ""}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  className={"text-left rounded-2xl border px-4 py-3 " + (addrId === "yeni" ? "border-forest bg-foam" : "border-sand")}
                  onClick={() => {
                    setAddrId("yeni");
                    setAddress("");
                    setCity("");
                  }}
                >
                  <span className="block text-sm font-medium text-forest">Yeni adres</span>
                  <span className="block text-xs text-mute mt-1">Bu sipariş için farklı yazın</span>
                </button>
              </div>
              <Link to="/hesap#adreslerim" className="text-xs underline text-mute">
                Adreslerimi yönet
              </Link>
            </div>
          )}
          <input value={city} onChange={(e) => { setCity(e.target.value); setAddrId("yeni"); }} placeholder="İl" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
          <input value={address} onChange={(e) => { setAddress(e.target.value); setAddrId((id) => (id && id !== "yeni" ? id : "yeni")); }} placeholder="Adres" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm sm:col-span-2" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-posta" type="email" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm sm:col-span-2" />
        </div>
      )}

      {pay && (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-mute mb-1">Fatura</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className={"flex items-center gap-3 rounded-2xl border px-4 py-3 cursor-pointer " + (bill === "bireysel" ? "border-forest bg-foam" : "border-sand")}>
              <input type="radio" name="bill" checked={bill === "bireysel"} onChange={() => { setBill("bireysel"); setErr(""); }} />
              <span className="text-sm text-forest">Bireysel</span>
            </label>
            <label className={"flex items-center gap-3 rounded-2xl border px-4 py-3 cursor-pointer " + (bill === "kurumsal" ? "border-forest bg-foam" : "border-sand")}>
              <input type="radio" name="bill" checked={bill === "kurumsal"} onChange={() => { setBill("kurumsal"); setErr(""); }} />
              <span className="text-sm text-forest">Kurumsal</span>
            </label>
          </div>
          {bill === "kurumsal" && (
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Şirket adı / unvan" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm sm:col-span-2" />
              <input value={taxOffice} onChange={(e) => setTaxOffice(e.target.value)} placeholder="Vergi dairesi" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
              <input value={taxNo} onChange={(e) => setTaxNo(e.target.value.replace(/\D/g, "").slice(0, 11))} placeholder="Vergi numarası (VKN)" inputMode="numeric" className="border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm" />
            </div>
          )}
        </div>
      )}

      {pay === "cod" && (
        <div className="mt-4 rounded-2xl border border-sand bg-cream p-4 space-y-3">
          <p className="text-sm text-forest font-medium">WhatsApp onay kodu</p>
          <p className="text-xs text-mute">Kapıda ödeme için telefonunuza 6 haneli kod gönderilir.</p>
          {!otpOk && (
            <button type="button" className="bg-forest text-cream rounded-full px-5 py-2 text-sm disabled:opacity-50" disabled={otpBusy || otpWait > 0} onClick={sendOtp}>
              {otpBusy ? "Gönderiliyor…" : otpSent ? (otpWait > 0 ? `Yeniden gönder (${otpWait})` : "Yeniden gönder") : "Kodu WhatsApp ile gönder"}
            </button>
          )}
          {otpSent && !otpOk && (
            <div className="flex gap-2">
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="6 haneli kod"
                inputMode="numeric"
                className="flex-1 border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm tracking-widest"
              />
              <button type="button" className="bg-forest text-cream rounded-full px-5 py-2.5 text-sm disabled:opacity-50" disabled={otpBusy || otp.length !== 6} onClick={checkOtp}>
                Doğrula
              </button>
            </div>
          )}
          {otpOk && <p className="text-sm text-sage">Telefon doğrulandı.</p>}
          {otpVia === "sms" && otpSent && !otpOk && <p className="text-xs text-mute">Kod SMS olarak da gidebilir.</p>}
        </div>
      )}

      {pay === "transfer" && methods?.transfer && (
        <div className="mt-4 rounded-2xl border border-sand bg-cream p-4 space-y-3 text-sm">
          <p className="font-medium text-forest">Havale / EFT bilgileri</p>
          {methods.transfer.bank && <p>{methods.transfer.bank}</p>}
          {methods.transfer.accountName && <p>{methods.transfer.accountName}</p>}
          <div className="flex items-center gap-2 flex-wrap">
            <p className="tracking-wide font-medium">{ibanPretty(methods.transfer.iban)}</p>
            <button
              type="button"
              className="text-xs text-forest underline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(methods.transfer.iban);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* */
                }
              }}
            >
              {copied ? "Kopyalandı" : "IBAN kopyala"}
            </button>
          </div>
          <p className="text-mute">{methods.transfer.instruction || "Açıklamaya sipariş numarasını yazın."}</p>
          <label className="mt-2 block rounded-2xl border border-dashed border-forest/40 bg-paper px-4 py-6 text-center cursor-pointer">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => onReceipt(e.target.files?.[0])}
            />
            <span className="text-sm text-forest">
              {receiptName ? `Dekont: ${receiptName}` : "Havale kağıdını / dekontu yükle"}
            </span>
            <span className="block text-xs text-mute mt-1">jpg, png, webp veya pdf · en fazla 5 MB</span>
          </label>
        </div>
      )}

      {pay === "wallet" && (
        <div className="mt-4 rounded-2xl border border-sand bg-cream p-4 space-y-2">
          <p className="text-sm font-medium text-forest">Bakiyeyle ödeme</p>
          {!member && (
            <p className="text-xs text-mute">
              Bu yöntem için <Link to="/giris" className="underline text-sage">giriş yapın</Link>
              {" · "}
              <Link to="/uye-ol" className="underline text-sage">üye olun</Link>
            </p>
          )}
          {member && (member.credit || 0) + 0.009 < grand && (
            <p className="text-xs text-earth">Bakiyeniz {money(member.credit || 0)}. Bu sipariş {money(grand)}.</p>
          )}
          {member && (member.credit || 0) + 0.009 >= grand && (
            <p className="text-xs text-mute">Sipariş bakiyenizden düşülür. Kalan {money((member.credit || 0) - grand)}.</p>
          )}
        </div>
      )}

      {pay === "card" && (
        <div className="mt-4 rounded-2xl border border-sand bg-cream p-4 space-y-2">
          <p className="text-sm font-medium text-forest">{cardLabel} ile ödeme</p>
          <p className="text-xs text-mute">
            Kart bilgisi bu sitede girilmez. Sipariş sonrası {cardLabel} güvenli ödeme sayfası açılır.
          </p>
        </div>
      )}

      <button
        type="button"
        className="mt-6 w-full bg-forest text-cream rounded-full py-3 disabled:opacity-50"
        disabled={busy || !pay}
        onClick={async () => {
          const d = await checkout();
          if (!d) return;
          if (d.method !== "card") clear();
          if (d.method === "wallet") refresh();
          setDone({ id: d.id, method: d.method, total: d.total, payment: d.payment, bank: d.bank, iframe: d.iframe });
        }}
      >
        {busy
          ? "Sipariş yazılıyor…"
          : pay === "card"
            ? `${cardLabel} ile öde`
            : pay === "cod"
              ? "Kapıda öde"
              : pay === "transfer"
                ? "Siparişi oluştur"
                : pay === "wallet"
                  ? "Bakiyeyle öde"
                  : "Siparişi oluştur"}
      </button>
      {items[0] && <RelatedProducts slug={items[0].product.slug} title="Sepete eklenebilecekler" />}
    </div>
  );
}
