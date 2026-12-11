import { useState } from "react";
import { Link } from "react-router-dom";
import { useCms } from "../cms/CmsProvider";
import { t } from "../shop/i18n";
import { useGrow } from "../grow/GrowProvider";
import { useMember } from "../member/MemberProvider";
import { useShop } from "../shop/ShopProvider";

export default function Footer() {
  const { brand, shop } = useShop();
  const { newsletter, favorites, orderTrack, members } = useGrow();
  const { member } = useMember();
  const { footer: f } = useCms();
  const [email, setEmail] = useState("");
  const [news, setNews] = useState("");
  const social = Object.entries(shop.social).filter(([, v]) => v);
  const links = f.links.length
    ? f.links
    : [
        { to: "/kurumsal", label: "Kurumsal" },
        { to: "/iletisim", label: "İletişim" },
        { to: "/soru-sor", label: "Soru sor" },
        { to: "/magaza", label: "Mağaza" },
      ];
  return (
    <footer className="mt-4">
      <div className="bg-foam/70 border-t border-sand/60">
        <div className="px-6 md:px-10 py-14 grid md:grid-cols-3 gap-10">
          <div>
            <div className="text-[11px] tracking-[0.22em] uppercase text-forest font-semibold mb-3">{f.col1Title}</div>
            <p className="text-sm leading-relaxed text-mute whitespace-pre-line">{f.col1Text}</p>
          </div>
          <div>
            <div className="text-[11px] tracking-[0.22em] uppercase text-forest font-semibold mb-3">{f.col2Title}</div>
            <p className="text-sm text-mute mb-3">{f.col2Text}</p>
            {newsletter && (
            <form
              className="flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await fetch("/api/grow/newsletter", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ email }),
                });
                const d = await r.json();
                setNews(d.ok ? "Kaydedildi" : "Geçerli e-posta girin");
              }}
            >
              <input value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1 bg-white border border-sand rounded-full px-4 py-2.5 text-sm outline-none" placeholder="E-posta adresiniz" />
              <button type="submit" className="bg-forest text-cream rounded-full px-5 text-sm">Kaydol</button>
            </form>
            )}
            {news && <p className="text-xs text-sage mt-2">{news}</p>}
          </div>
          <div>
            <div className="text-[11px] tracking-[0.22em] uppercase text-forest font-semibold mb-3">{f.col3Title || brand.name}</div>
            <p className="text-sm text-mute leading-relaxed whitespace-pre-line">{f.col3Text}</p>
            {f.col3Cta && (
              <Link to={f.col3Href || "/kurumsal"} className="inline-block mt-3 text-sm text-sage underline underline-offset-4">
                {f.col3Cta}
              </Link>
            )}
            {social.length > 0 && (
              <p className="mt-4 flex flex-wrap gap-3 text-sm">
                {social.map(([k, href]) => (
                  <a key={k} href={href} className="underline underline-offset-4 capitalize" target="_blank" rel="noreferrer">
                    {k}
                  </a>
                ))}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="bg-forest text-foam/70 text-[11px] tracking-wide py-4 px-6 flex flex-wrap justify-between gap-3">
        <span>© {new Date().getFullYear()} {brand.name}. {t(shop.locale, "rights")}</span>
        <span className="flex flex-wrap gap-4">
          {members && <Link to={member ? "/hesap" : "/giris"}>Üyelik</Link>}
          {orderTrack && <Link to="/siparis-takip">Sipariş takip</Link>}
          <Link to="/iade">İade talebi</Link>
          {favorites && <Link to="/favoriler">Favoriler</Link>}
          {links.map((l) => (
            <Link key={l.to + l.label} to={l.to}>{l.label}</Link>
          ))}
        </span>
      </div>
    </footer>
  );
}
