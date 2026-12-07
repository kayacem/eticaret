import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { useGrow } from "../grow/GrowProvider";

type Popup = { enabled: boolean; title: string; text: string; coupon: string; delaySec: number };

export default function NewsletterPopup() {
  const { popup: popupOn } = useGrow();
  const [cfg, setCfg] = useState<Popup | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [done, setDone] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!popupOn || sessionStorage.getItem("shop_popup")) return;
    fetch("/api/grow/popup")
      .then((r) => r.json())
      .then((d) => {
        if (d?.popup?.enabled) setCfg(d.popup);
      })
      .catch(() => {});
  }, [popupOn]);

  useEffect(() => {
    if (!cfg) return;
    const t = window.setTimeout(() => setOpen(true), (cfg.delaySec || 8) * 1000);
    return () => window.clearTimeout(t);
  }, [cfg]);

  function close() {
    sessionStorage.setItem("shop_popup", "1");
    setOpen(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const r = await fetch("/api/grow/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const d = await r.json();
    if (!d.ok) {
      setErr("Geçerli bir e-posta girin");
      return;
    }
    setDone(cfg?.coupon ? `Kaydedildi. Kod: ${cfg.coupon}` : "Kaydedildi");
    window.setTimeout(close, 1800);
  }

  if (!open || !cfg) return null;

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 grid place-items-center px-4" onClick={close}>
      <div className="relative max-w-md w-full bg-paper rounded-3xl p-7 border border-sand" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="absolute top-4 right-4 text-mute" onClick={close} aria-label="Kapat">
          <X size={18} />
        </button>
        <h2 className="font-display text-3xl uppercase">{cfg.title}</h2>
        <p className="mt-3 text-sm text-mute">{cfg.text}</p>
        {done ? (
          <p className="mt-5 text-sage">{done}</p>
        ) : (
          <form className="mt-5 flex gap-2" onSubmit={submit}>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              placeholder="E-posta"
              className="flex-1 border border-sand rounded-full px-4 py-2.5 text-sm outline-none bg-cream"
            />
            <button type="submit" className="bg-forest text-cream rounded-full px-5 text-sm">
              Katıl
            </button>
          </form>
        )}
        {err && <p className="text-sm text-earth mt-2">{err}</p>}
        {cfg.coupon && !done && (
          <p className="mt-3 text-xs text-mute">
            Kayıt olunca <Link to={`/sepet?kupon=${cfg.coupon}`} className="underline">{cfg.coupon}</Link> kodunu kullan.
          </p>
        )}
      </div>
    </div>
  );
}
