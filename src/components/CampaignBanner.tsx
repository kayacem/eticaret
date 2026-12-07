import { Droplets, Leaf, Recycle } from "lucide-react";
import { Link } from "react-router-dom";
import { useCms } from "../cms/CmsProvider";
import { useShop } from "../shop/ShopProvider";

function lines(s: string) {
  return s.split("\n").map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line}
    </span>
  ));
}

type Banner = {
  kicker: string;
  title: string;
  cta: string;
  href: string;
  image: string;
};

function One({ c }: { c: Banner }) {
  const inner = (
    <div className="relative rounded-[1.6rem] overflow-hidden min-h-[420px] md:min-h-[480px] group">
      <img
        src={c.image}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-[58%_center] transition duration-700 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#e7efe4] via-[#e7efe4]/92 to-transparent md:w-[58%]" />
      <div className="relative z-10 p-8 md:p-12 lg:p-16 max-w-lg min-h-[420px] md:min-h-[480px] flex flex-col justify-center">
        {c.kicker && (
          <p className="text-[12px] tracking-[0.04em] text-forest leading-snug">{lines(c.kicker)}</p>
        )}
        <h2 className="font-display text-[2.4rem] md:text-5xl mt-4">{lines(c.title)}</h2>
        {c.cta && (
          <span className="self-start inline-block mt-6 bg-forest text-cream rounded-md px-6 py-3 text-[11px] tracking-[0.16em] uppercase">
            {c.cta}
          </span>
        )}
        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-mute">
          <span className="inline-flex items-center gap-1.5"><Leaf size={14} className="text-forest" /> Temiz güzellik</span>
          <span className="inline-flex items-center gap-1.5"><Recycle size={14} className="text-forest" /> Sürdürülebilir</span>
          <span className="inline-flex items-center gap-1.5"><Droplets size={14} className="text-forest" /> Doğal ambalaj</span>
        </div>
      </div>
    </div>
  );

  const href = c.href?.trim() || "/magaza";
  const external = /^https?:\/\//i.test(href);

  return (
    <section className="px-5 md:px-8 py-8">
      {external ? (
        <a href={href} target="_blank" rel="noreferrer" className="block">
          {inner}
        </a>
      ) : (
        <Link to={href} className="block">
          {inner}
        </Link>
      )}
    </section>
  );
}

export default function CampaignBanner() {
  const cms = useCms();
  const { campaign } = useShop();
  const fromCms = cms.banners.filter((b) => b.enabled !== false && b.image);
  const banners: Banner[] = fromCms.length
    ? fromCms
    : campaign.enabled && campaign.image
      ? [campaign]
      : [];
  if (!banners.length) return null;
  return (
    <>
      {banners.map((c, i) => (
        <One key={`${c.image}-${c.title}-${i}`} c={c} />
      ))}
    </>
  );
}
