import { loadCms } from "./cms.mjs";
import { publicMethods } from "./payments.mjs";
import { sampleLabels } from "./legal.mjs";

function filled(v, n = 4) {
  return String(v || "").trim().length >= n;
}

export function setupAlerts(root) {
  const pay = publicMethods(root);
  const cms = loadCms(root);
  const sample = sampleLabels(cms);
  const payments = !(pay.card?.enabled || pay.transfer?.enabled || pay.cod?.enabled || pay.wallet?.enabled);
  const content = !(filled(cms.hero?.title, 4) && filled(cms.about?.body, 40));
  return {
    payments: payments ? "Sitede açık ödeme yöntemi yok — havale, kapıda, bakiye veya kart seçin" : "",
    content: content ? "Anasayfa başlığı ve hakkımızda metni eksik" : "",
    legal: sample.length ? `Örnek metin: ${sample.join(", ")} — kendi işinize göre düzenleyin` : "",
  };
}
