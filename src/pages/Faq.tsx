import { useState } from "react";
import { Link } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import { useCms } from "../cms/CmsProvider";

export default function Faq() {
  const { faq, ready } = useCms();
  const [open, setOpen] = useState(0);
  return (
    <div className="px-5 md:px-8 py-14 max-w-2xl mx-auto">
      <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { label: "SSS" }]} />
      <p className="text-[11px] tracking-[0.2em] uppercase text-sage">Yardım</p>
      <h1 className="font-display text-4xl uppercase mt-2">Sık sorulan sorular</h1>
      <div className="mt-10 space-y-3">
        {faq.map((x, i) => (
          <div key={i} className="rounded-[1.2rem] bg-cream overflow-hidden">
            <button
              type="button"
              className="w-full text-left px-5 py-4 font-medium text-forest"
              onClick={() => setOpen(open === i ? -1 : i)}
            >
              {x.q}
            </button>
            {open === i && <p className="px-5 pb-5 text-sm text-mute leading-relaxed">{x.a}</p>}
          </div>
        ))}
        {ready && faq.length === 0 && <p className="text-mute">Henüz soru yok.</p>}
      </div>
      <p className="mt-10 text-sm text-mute">
        Aradığınız yoksa <Link to="/soru-sor" className="underline text-sage">soru sorun</Link>.
      </p>
    </div>
  );
}
