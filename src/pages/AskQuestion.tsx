import AskQuestionForm from "../components/AskQuestionForm";
import Breadcrumb from "../components/Breadcrumb";

export default function AskQuestion() {
  return (
    <div className="px-5 md:px-8 py-14 max-w-xl mx-auto">
      <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { label: "Soru sor" }]} />
      <p className="text-[11px] tracking-[0.2em] uppercase text-sage">Yardım</p>
      <h1 className="font-display text-4xl uppercase mt-2">Soru sor</h1>
      <p className="mt-4 text-sm text-mute">Ürün veya sipariş sorunuzu ad, soyad ve telefon ile gönderin.</p>
      <div className="mt-8">
        <AskQuestionForm />
      </div>
    </div>
  );
}
