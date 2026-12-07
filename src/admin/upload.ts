export function fileToB64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      resolve(s.includes(",") ? s.split(",")[1] : s);
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export async function uploadMedia(file: File, kind: "product" | "category" | "kampanya" | "seo" | "content" | "brand") {
  const data = await fileToB64(file);
  const r = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name: file.name, data, kind }),
  });
  const d = await r.json();
  if (!d.url) throw new Error(d.error || "yükleme");
  return d.url as string;
}
