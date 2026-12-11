import { loadCms } from "./cms.mjs";
import { publicMethods } from "./payments.mjs";

const LEGAL = [
  { key: "distance", label: "Mesafeli satış" },
  { key: "shipping", label: "Teslimat" },
  { key: "returns", label: "İade" },
  { key: "terms", label: "Koşullar" },
  { key: "privacy", label: "Gizlilik" },
  { key: "kvkk", label: "KVKK" },
];

function filled(v, n = 4) {
  return String(v || "").trim().length >= n;
}

function legalOk(page) {
  const body = String(page?.body || "").trim();
  if (body.length < 80) return false;
  if (/\[Unvan\]|\[Adres\]|\[VKN\]|\[Telefon\]|\[E-posta\]/.test(body)) return false;
  return true;
}

export function setupAlerts(root) {
  const pay = publicMethods(root);
  const cms = loadCms(root);
  const missingLegal = LEGAL.filter((x) => !legalOk(cms[x.key])).map((x) => x.label);
  const payments = !(pay.card?.enabled || pay.transfer?.enabled || pay.cod?.enabled || pay.wallet?.enabled);
  const content = !(filled(cms.hero?.title, 4) && filled(cms.about?.body, 40));
  return {
    payments: payments ? "Sitede açık ödeme yöntemi yok — havale, kapıda, bakiye veya kart seçin" : "",
    content: content ? "Anasayfa başlığı ve hakkımızda metni eksik" : "",
    legal: missingLegal.length ? `Eksik yasal metin: ${missingLegal.join(", ")}` : "",
  };
}
