import { Compass, Eye, PawPrint } from "lucide-react";
import Breadcrumb from "../components/Breadcrumb";
import { useCms } from "../cms/CmsProvider";

function paras(s: string) {
  return s.split(/\n{2,}/).filter(Boolean);
}

export default function About() {
  const { about: a } = useCms();
  const cards = [
    { icon: Compass, t: a.missionTitle, d: a.mission },
    { icon: Eye, t: a.visionTitle, d: a.vision },
    { icon: PawPrint, t: a.socialTitle, d: a.social },
  ].filter((x) => x.t || x.d);

  return (
    <div>
      <section className="px-5 md:px-8 py-12 md:py-16">
        <div className="grid md:grid-cols-2 gap-10 items-center max-w-6xl mx-auto">
          <div>
            <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { label: a.title || "Kurumsal" }]} />
            {a.kicker && <p className="text-[11px] tracking-[0.22em] uppercase text-sage mb-3">{a.kicker}</p>}
            <h1 className="font-display text-4xl md:text-6xl uppercase">{a.title || "Hakkımızda"}</h1>
            <div className="mt-6 space-y-4 text-mute leading-relaxed">
              {paras(a.body).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
          {a.image && (
            <div className="rounded-[1.6rem] bg-cream p-8 md:p-12 grid place-items-center">
              <img src={a.image} alt={a.title} className="w-full max-w-md object-contain" />
            </div>
          )}
        </div>
      </section>

      {cards.length > 0 && (
        <section className="px-5 md:px-8 pb-12">
          <div className="max-w-6xl mx-auto">
            {a.valuesTitle && <h2 className="font-display text-3xl md:text-4xl uppercase text-center mb-10">{a.valuesTitle}</h2>}
            <div className="grid md:grid-cols-3 gap-5">
              {cards.map((x) => (
                <article key={x.t} className="rounded-[1.4rem] bg-cream p-7">
                  <span className="w-12 h-12 rounded-full border border-forest/20 grid place-items-center text-forest mb-4">
                    <x.icon size={22} />
                  </span>
                  <h3 className="font-medium text-forest text-lg">{x.t}</h3>
                  <p className="mt-3 text-sm text-mute leading-relaxed">{x.d}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {(a.founderTitle || a.founderBody) && (
        <section className="px-5 md:px-8 pb-12">
          <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center">
            <div>
              <h2 className="font-display text-3xl md:text-4xl uppercase">{a.founderTitle}</h2>
              {a.founderLead && <p className="mt-4 text-sage text-sm">{a.founderLead}</p>}
              <div className="mt-5 space-y-4 text-mute leading-relaxed">
                {paras(a.founderBody).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {a.founderName && <p className="mt-6 font-medium text-forest">{a.founderName}</p>}
              {a.founderRole && <p className="text-sm text-mute">{a.founderRole}</p>}
            </div>
            {a.founderImage && (
              <div className="rounded-[1.6rem] overflow-hidden bg-sand aspect-[3/4] md:aspect-[4/5]">
                <img src={a.founderImage} alt={a.founderName} className="w-full h-full object-cover object-top" />
              </div>
            )}
          </div>
        </section>
      )}

      <section className="px-5 md:px-8 pb-16">
        <div className="max-w-6xl mx-auto">
          <h2 className="font-display text-3xl uppercase text-center mb-8">{a.marketTitle || "Pazaryerleri"}</h2>
          <div className="flex justify-center gap-8 md:gap-16 items-center">
            <img src="/images/pazar-2.jpg" alt="Pazaryeri" className="h-20 md:h-28 w-auto object-contain" />
            <img src="/images/pazar-1.jpg" alt="Pazaryeri" className="h-20 md:h-28 w-auto object-contain" />
          </div>
        </div>
      </section>
    </div>
  );
}
