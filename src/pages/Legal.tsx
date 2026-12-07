import { useCms } from "../cms/CmsProvider";

export default function Legal({ page }: { page: "terms" | "privacy" | "kvkk" }) {
  const cms = useCms();
  const p = cms[page];
  return (
    <div className="px-5 md:px-8 py-14 max-w-3xl mx-auto">
      <h1 className="font-display text-4xl uppercase">{p.title}</h1>
      <div className="mt-8 text-mute leading-relaxed whitespace-pre-wrap">{p.body}</div>
    </div>
  );
}
