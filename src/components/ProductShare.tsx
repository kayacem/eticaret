import { useState } from "react";
import { Instagram } from "lucide-react";

function pageUrl(slug: string) {
  if (typeof window === "undefined") return `/urun/${slug}`;
  return `${window.location.origin}/urun/${slug}`;
}

export default function ProductShare({ name, slug }: { name: string; slug: string }) {
  const [hint, setHint] = useState("");
  const url = pageUrl(slug);
  const text = `${name}\n${url}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;

  async function instagram() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* */
    }
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: name, text: name, url });
        setHint("");
        return;
      } catch {
        /* iptal */
      }
    }
    setHint("Link kopyalandı — Instagram hikaye veya mesajına yapıştırın.");
    window.setTimeout(() => setHint(""), 4000);
  }

  return (
    <div className="mt-4">
      <p className="text-[11px] tracking-[0.2em] uppercase text-mute mb-2">Paylaş</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="border border-sand rounded-full px-4 py-2.5 text-sm text-forest inline-flex items-center gap-2 hover:border-forest transition"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="#25D366" aria-hidden>
            <path d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.55 2 2.1 6.45 2.1 11.94c0 1.76.46 3.47 1.34 4.98L2 22l5.22-1.37a9.9 9.9 0 0 0 4.82 1.23h.01c5.49 0 9.94-4.45 9.94-9.94 0-2.65-1.03-5.15-2.94-7.01zm-7 15.23h-.01a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.1.81.83-3.02-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.42 5.83c0 4.55-3.7 8.24-8.26 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.8-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74 1.76.76 2.12.82 2.57.7.45-.12 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29z" />
          </svg>
          WhatsApp
        </a>
        <button
          type="button"
          onClick={instagram}
          className="border border-sand rounded-full px-4 py-2.5 text-sm text-forest inline-flex items-center gap-2 hover:border-forest transition"
        >
          <Instagram size={16} />
          Instagram
        </button>
      </div>
      {hint && <p className="text-sm text-sage mt-2">{hint}</p>}
    </div>
  );
}
