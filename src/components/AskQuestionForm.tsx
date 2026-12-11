import { useState, type FormEvent } from "react";

const ERR: Record<string, string> = {
  ad: "Ad gerekli",
  soyad: "Soyad gerekli",
  telefon: "Geçerli bir telefon girin",
  metin: "Sorunuzu yazın",
  limit: "Çok fazla soru gönderildi, sonra deneyin",
};

type Props = { slug?: string; product?: string };

export default function AskQuestionForm({ slug, product }: Props) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setOk(false);
    const r = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName, lastName, phone, body, slug, product }),
    });
    const d = await r.json();
    setBusy(false);
    if (!d.ok) {
      setMsg(ERR[d.error] || "Gönderilemedi");
      return;
    }
    setFirstName("");
    setLastName("");
    setPhone("");
    setBody("");
    setOk(true);
    setMsg("Sorunuz alındı. En kısa sürede dönüş yapılır.");
  }

  return (
    <form onSubmit={submit} className="bg-cream rounded-[1.6rem] p-5 md:p-6">
      <h3 className="font-medium text-forest">Soru sor</h3>
      <p className="text-xs text-mute mt-1">Ad, soyad ve telefon ile gönderin. Cevap üründe yayınlanabilir.</p>
      <div className="grid md:grid-cols-2 gap-3 mt-4">
        <input
          className="rounded-full border border-sand bg-paper px-4 py-2.5 text-sm"
          placeholder="Ad"
          value={firstName}
          required
          onChange={(e) => setFirstName(e.target.value)}
        />
        <input
          className="rounded-full border border-sand bg-paper px-4 py-2.5 text-sm"
          placeholder="Soyad"
          value={lastName}
          required
          onChange={(e) => setLastName(e.target.value)}
        />
      </div>
      <input
        className="mt-3 w-full rounded-full border border-sand bg-paper px-4 py-2.5 text-sm"
        placeholder="Telefon"
        value={phone}
        required
        inputMode="tel"
        onChange={(e) => setPhone(e.target.value)}
      />
      <textarea
        className="mt-3 w-full rounded-2xl border border-sand bg-paper px-4 py-3 text-sm min-h-[100px]"
        placeholder={slug ? "Bu ürün hakkında sorunuz" : "Sorunuz"}
        value={body}
        required
        onChange={(e) => setBody(e.target.value)}
      />
      {msg && <p className={"text-sm mt-2 " + (ok ? "text-sage" : "text-earth")}>{msg}</p>}
      <button type="submit" disabled={busy} className="mt-4 bg-forest text-cream rounded-full px-6 py-2.5 text-sm disabled:opacity-40">
        {busy ? "Gönderiliyor" : "Soruyu gönder"}
      </button>
    </form>
  );
}
