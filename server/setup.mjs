import fs from "node:fs";
import { catalogPath } from "./catalog.mjs";
import { loadCms } from "./cms.mjs";
import { customersPath } from "./customers.mjs";
import { membersPath } from "./members.mjs";
import { publicMethods } from "./payments.mjs";
import { sampleLabels } from "./legal.mjs";

function filled(v, n = 4) {
  return String(v || "").trim().length >= n;
}

function readObj(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function arrLen(file, key) {
  const raw = readObj(file)[key];
  return Array.isArray(raw) ? raw.length : 0;
}

export function navCounts(root) {
  const cat = readObj(catalogPath(root));
  return {
    products: Array.isArray(cat.products) ? cat.products.length : 0,
    categories: Array.isArray(cat.categories) ? cat.categories.length : 0,
    customers: arrLen(customersPath(root), "customers"),
    members: arrLen(membersPath(root), "members"),
  };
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
    counts: navCounts(root),
  };
}
