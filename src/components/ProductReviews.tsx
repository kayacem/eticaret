import { useEffect, useState, type FormEvent } from "react";
import { useReviews } from "../reviews/ReviewsProvider";
import Stars from "./Stars";

type Reply = { text: string; at: string; by: string } | null;
type Row = {
  id: string;
  name: string;
  rating: number;
  title: string;
  body: string;
  photos: string[];
  at: string;
  reply: Reply;
};

function fileToData(file: File) {
  return new Promise<{ data: string; name: string }>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve({ data: String(r.result), name: file.name });
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function when(iso: string) {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export default function ProductReviews({ slug, name }: { slug: string; name: string }) {
  const summary = useReviews();
  const rating = summary.of(slug);
  const [rows, setRows] = useState<Row[]>([]);
  const [stars, setStars] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [avg, setAvg] = useState(0);
  const [count, setCount] = useState(0);
  const [form, setForm] = useState({ name: "", rating: 5, title: "", body: "" });
  const [files, setFiles] = useState<File[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);

  function load() {
    fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setRows(d.reviews || []);
        setStars(d.stars || [0, 0, 0, 0, 0, 0]);
        setAvg(d.avg || 0);
        setCount(d.count || 0);
      })
      .catch(() => {});
  }

  useEffect(load, [slug]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.body.trim() && files.length === 0) {
      setMsg("Yorum veya fotoğraf gerekli");
      return;
    }
    setBusy(true);
    setMsg("");
    const photos = await Promise.all(files.slice(0, 4).map(fileToData));
    const r = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        product: name,
        name: form.name || "Müşteri",
        rating: form.rating,
        title: form.title,
        body: form.body,
        photos,
      }),
    });
    setBusy(false);
    if (!r.ok) {
      setMsg("Gönderilemedi");
      return;
    }
    setForm({ name: "", rating: 5, title: "", body: "" });
    setFiles([]);
    setMsg("Yorumunuz onaylandıktan sonra yayınlanır.");
  }

  async function report(id: string) {
    await fetch(`/api/reviews/${encodeURIComponent(id)}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Uygunsuz içerik" }),
    });
    setReportId(id);
  }

  const shownAvg = avg || rating.avg;
  const shownCount = count || rating.count;
  const maxStar = Math.max(1, ...stars.slice(1));

  return (
    <section className="px-5 md:px-8 pb-14">
      <div className="border-t border-sand pt-10">
        <p className="text-[11px] tracking-[0.2em] uppercase text-sage">Değerlendirmeler</p>
        <h2 className="font-display text-3xl mt-1 uppercase">Müşteri yorumları</h2>

        <div className="mt-6 grid md:grid-cols-[220px_1fr] gap-8 items-start">
          <div>
            <p className="font-display text-5xl text-forest">{shownAvg || "—"}</p>
            <Stars value={shownAvg} size={16} className="text-earth mt-1" />
            <p className="text-sm text-mute mt-1">{shownCount} yorum</p>
            <ul className="mt-4 space-y-1.5">
              {[5, 4, 3, 2, 1].map((n) => (
                <li key={n} className="flex items-center gap-2 text-xs text-mute">
                  <span className="w-3">{n}</span>
                  <span className="flex-1 h-1.5 rounded-full bg-cream overflow-hidden">
                    <i className="block h-full bg-forest rounded-full" style={{ width: `${((stars[n] || 0) / maxStar) * 100}%` }} />
                  </span>
                  <span className="w-5 text-right">{stars[n] || 0}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-6">
            {rows.length === 0 && <p className="text-mute text-sm">Bu ürüne henüz yorum yok. İlk yorumu siz yazın.</p>}
            {rows.map((r) => (
              <article key={r.id} className="border-b border-sand pb-6">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-forest">{r.name}</strong>
                  <Stars value={r.rating} size={13} className="text-earth" />
                  <span className="text-xs text-mute">{when(r.at)}</span>
                </div>
                {r.title && <p className="mt-1 font-medium text-forest">{r.title}</p>}
                <p className="mt-1 text-mute text-sm leading-relaxed">{r.body}</p>
                {r.photos.length > 0 && (
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {r.photos.map((src) => (
                      <a key={src} href={src} target="_blank" rel="noreferrer" className="w-20 h-20 rounded-xl overflow-hidden bg-foam">
                        <img src={src} alt="" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                {r.reply && (
                  <div className="mt-3 ml-3 pl-3 border-l-2 border-sand">
                    <p className="text-xs text-sage uppercase tracking-wide">{r.reply.by}</p>
                    <p className="text-sm text-forest mt-0.5">{r.reply.text}</p>
                  </div>
                )}
                {reportId === r.id ? (
                  <p className="text-xs text-mute mt-2">Şikâyetiniz alındı.</p>
                ) : (
                  <button type="button" className="text-xs text-mute underline mt-2" onClick={() => report(r.id)}>
                    Şikâyet et
                  </button>
                )}
              </article>
            ))}

            <form onSubmit={submit} className="bg-cream rounded-[1.6rem] p-5 md:p-6">
              <h3 className="font-medium text-forest">Yorum yaz</h3>
              <p className="text-xs text-mute mt-1">Fotoğraf ekleyebilirsiniz. Yayın için onay gerekir.</p>
              <div className="grid md:grid-cols-2 gap-3 mt-4">
                <input
                  className="rounded-full border border-sand bg-paper px-4 py-2.5 text-sm"
                  placeholder="Adınız"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <select
                  className="rounded-full border border-sand bg-paper px-4 py-2.5 text-sm"
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} yıldız</option>
                  ))}
                </select>
              </div>
              <input
                className="mt-3 w-full rounded-full border border-sand bg-paper px-4 py-2.5 text-sm"
                placeholder="Başlık (isteğe bağlı)"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <textarea
                className="mt-3 w-full rounded-2xl border border-sand bg-paper px-4 py-3 text-sm min-h-[100px]"
                placeholder="Deneyiminizi yazın"
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
              <label className="mt-3 flex items-center gap-2 text-sm text-mute cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="text-xs"
                  onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))}
                />
                {files.length > 0 && <span>{files.length} fotoğraf</span>}
              </label>
              {msg && <p className="text-sm mt-2 text-earth">{msg}</p>}
              <button
                type="submit"
                disabled={busy}
                className="mt-4 bg-forest text-cream rounded-full px-6 py-2.5 text-sm disabled:opacity-40"
              >
                {busy ? "Gönderiliyor" : "Yorumu gönder"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
