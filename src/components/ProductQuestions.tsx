import { useEffect, useState } from "react";
import AskQuestionForm from "./AskQuestionForm";

type Row = {
  id: string;
  name: string;
  body: string;
  at: string;
  reply: { text: string; at: string; by: string } | null;
};

function when(iso: string) {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export default function ProductQuestions({ slug, name }: { slug: string; name: string }) {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    fetch(`/api/questions?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setRows(d?.questions || []))
      .catch(() => {});
  }, [slug]);

  return (
    <section className="px-5 md:px-8 pb-14">
      <div className="border-t border-sand pt-10">
        <p className="text-[11px] tracking-[0.2em] uppercase text-sage">Yardım</p>
        <h2 className="font-display text-3xl mt-1 uppercase">Ürün soruları</h2>
        <div className="mt-6 grid md:grid-cols-[1fr_minmax(0,380px)] gap-8 items-start">
          <div className="space-y-6">
            {!rows.length && <p className="text-mute text-sm">Bu ürüne henüz cevaplanmış soru yok. İlk soruyu siz sorun.</p>}
            {rows.map((r) => (
              <article key={r.id} className="border-b border-sand pb-6">
                <p className="text-sm text-forest">
                  <strong>{r.name}</strong>
                  <span className="text-xs text-mute ml-2">{when(r.at)}</span>
                </p>
                <p className="mt-1 text-mute text-sm leading-relaxed">{r.body}</p>
                {r.reply && (
                  <div className="mt-3 ml-1 pl-3 border-l-2 border-forest/30">
                    <p className="text-xs text-sage uppercase tracking-wide">{r.reply.by}</p>
                    <p className="text-sm text-forest mt-0.5">{r.reply.text}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
          <AskQuestionForm slug={slug} product={name} />
        </div>
      </div>
    </section>
  );
}
