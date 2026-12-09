import Breadcrumb from "../components/Breadcrumb";
import { useCms } from "../cms/CmsProvider";
import type { CmsPage } from "../cms/types";

export type LegalPage = "terms" | "privacy" | "kvkk" | "distance" | "shipping" | "returns";

export default function Legal({ page }: { page: LegalPage }) {
  const cms = useCms();
  const p: CmsPage = cms[page] || { title: "", body: "" };
  return (
    <div className="px-5 md:px-8 py-14 max-w-3xl mx-auto">
      <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { label: p.title || "Yasal" }]} />
      <h1 className="font-display text-4xl uppercase">{p.title}</h1>
      <div className="mt-8 text-mute leading-relaxed whitespace-pre-wrap">{p.body}</div>
    </div>
  );
}
