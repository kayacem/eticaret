export type LegalFirm = {
  unvan: string;
  address: string;
  city: string;
  taxOffice: string;
  taxNo: string;
  tradeReg: string;
  phone: string;
  email: string;
  site: string;
};

export type LegalKey = "terms" | "distance" | "shipping" | "returns" | "privacy" | "kvkk";

export const LEGAL_DOCS: { key: LegalKey; label: string; path: string; hint: string }[] = [
  { key: "distance", label: "Mesafeli satış sözleşmesi", path: "/mesafeli-satis", hint: "PayTR ve eticaret için zorunlu" },
  { key: "shipping", label: "Teslimat ve kargo", path: "/teslimat", hint: "Süre, ücret, hasarlı paket" },
  { key: "returns", label: "İptal ve iade", path: "/iade-iptal", hint: "14 gün cayma, kozmetik istisnası" },
  { key: "terms", label: "Kullanım koşulları", path: "/kullanim-kosullari", hint: "Site kuralları" },
  { key: "privacy", label: "Gizlilik", path: "/gizlilik", hint: "Kişisel veri işleme" },
  { key: "kvkk", label: "KVKK aydınlatma", path: "/kvkk", hint: "6698 sayılı kanun" },
];

function dash(v: string, fallback: string) {
  const s = String(v || "").trim();
  return s || fallback;
}

function addrLine(f: LegalFirm) {
  return dash(f.address.replace(/\n/g, ", "), "[Adres]");
}

export function legalBodies(f: LegalFirm): Record<LegalKey, { title: string; body: string }> {
  const unvan = dash(f.unvan, "[Unvan]");
  const addr = addrLine(f);
  const tel = dash(f.phone, "[Telefon]");
  const mail = dash(f.email, "[E-posta]");
  const site = dash(f.site, "https://ornek.com");
  const vd = dash(f.taxOffice, "[Vergi dairesi]");
  const vkn = dash(f.taxNo, "[VKN]");
  const tic = dash(f.tradeReg, "[Tic. sicil no]");
  const city = dash(f.city, "");

  return {
    terms: {
      title: "Kullanım koşulları",
      body: `${site} internet sitesi ${unvan} (“Satıcı”) tarafından işletilir.

Bu siteyi kullanarak alışveriş, içerik ve iletişim kurallarını kabul etmiş olursunuz. Ürün bilgileri, fiyat ve stok anlık değişebilir. Siteden verilen siparişler 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği hükümlerine tabidir.

Kart bilgisi sitemizde alınmaz ve saklanmaz. Kredi kartı ödemeleri ödeme kuruluşu altyapısı üzerinden tahsil edilir.

Satıcı
${unvan}
${addr}
${vd} V.D. ${vkn}
Tic. Sic. No: ${tic}
Tel: ${tel}
E-posta: ${mail}

Mesafeli satış, teslimat ve iade koşulları:
${site}/mesafeli-satis
${site}/teslimat
${site}/iade-iptal

Uyuşmazlıklarda ${city || "satıcının bulunduğu yer"} mahkeme ve icra daireleri yetkilidir; tüketici yasal hakları çerçevesinde Tüketici Hakem Heyeti veya Tüketici Mahkemesi’ne başvurabilir.`,
    },
    distance: {
      title: "Mesafeli satış sözleşmesi",
      body: `İşbu mesafeli satış sözleşmesi, 6502 sayılı Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca, aşağıda bilgileri yer alan satıcı ile siteden sipariş veren alıcı arasında elektronik ortamda kurulur.

1. Satıcı
Unvan: ${unvan}
Adres: ${addr}
Vergi dairesi / no: ${vd} V.D. ${vkn}
Ticaret sicil no: ${tic}
Telefon: ${tel}
E-posta: ${mail}
İnternet: ${site}

2. Konu
Sözleşme, alıcının ${site} üzerinden sipariş ettiği ürünlerin satışı ve teslimine ilişkindir. Ürün cinsi, adedi, satış bedeli ve kargo ücreti sipariş özeti ve fatura belgesinde yer alır.

3. Ödeme
Satış bedeli sitede açık ödeme yöntemleriyle tahsil edilir. Kart verisi satıcıya iletilmez.

4. Teslimat
Sipariş, stok durumuna göre kargoya verilir. Teslimat koşulları ${site}/teslimat sayfasındadır.

5. Cayma hakkı
Alıcı, malı teslim aldığı günden itibaren 14 gün içinde herhangi bir gerekçe göstermeksizin ve cezai şart ödemeksizin sözleşmeden cayabilir. Cayma bildirimi ${mail} adresine veya ${site}/iletisim üzerinden yapılır. Ayrıntı: ${site}/iade-iptal

6. Açılmış kozmetik
Mesafeli Sözleşmeler Yönetmeliği md. 15 uyarınca, teslimden sonra ambalajı açılmış, hijyen açısından iadesi uygun olmayan kozmetik ve kişisel bakım ürünlerinde cayma hakkı kullanılamaz.

7. Yürürlük
Alıcının siparişi onaylaması, işbu sözleşmenin kabulü anlamına gelir.`,
    },
    shipping: {
      title: "Teslimat ve kargo",
      body: `Teslimat ve kargo koşulları

Siparişler, ödemesi tamamlandıktan sonra genelde 1–3 iş gününde kargoya verilir. Teslimat süresi bölgeye göre 1–6 iş günü sürebilir. Resmî tatil ve kargo yoğunluğunda süre uzayabilir.

Ücretsiz kargo sınırı sitede ve sepette gösterilir.

Kargo, siparişte belirtilen teslimat adresine yapılır. Yanlış veya eksik adres nedeniyle oluşan gecikmeden satıcı sorumlu değildir.

Teslimatta hasarlı veya eksik paket görürseniz kargo görevlisi yanında tutanak tutturunuz ve ${mail} veya ${tel} üzerinden bildirin.

Satıcı: ${unvan}
${addr}
Tel: ${tel} · ${mail}`,
    },
    returns: {
      title: "İptal ve iade",
      body: `İptal ve iade koşulları

Cayma süresi: Ürünü teslim aldığınız günden itibaren 14 gündür. Cayma talebini ${site}/iade sayfasından, ${mail} adresine veya ${site}/iletisim üzerinden iletiniz.

İade şartı: Ürün kullanılmamış, tahrip edilmemiş ve orijinal ambalajında olmalıdır. Fatura / sipariş numarası ile birlikte gönderiniz.

Kozmetik istisnası: Ambalajı açılmış, hijyen açısından iadesi uygun olmayan ürünlerde cayma hakkı kullanılamaz (Mesafeli Sözleşmeler Yönetmeliği md. 15). Kusurlu, yanlış veya hasarlı gönderilerde bu sınır uygulanmaz.

İade kargo: Cayma hakkına dayanan iadelerde kargo ücreti kural olarak alıcıya aittir. Satıcı hatası, hasar veya yanlış üründe kargo satıcıya aittir.

İade adresi
${unvan}
${addr}

Bedel iadesi: Ürün bize ulaştıktan ve kontrol edildikten sonra, ödemenin yapıldığı yönteme göre iade edilir.

Sipariş iptali: Kargoya verilmeden önce ${mail} veya ${tel} ile iptal talep edebilirsiniz.

Satıcı: ${unvan} · ${vd} V.D. ${vkn} · Tic. Sic. No: ${tic}`,
    },
    privacy: {
      title: "Gizlilik",
      body: `Gizlilik politikası

${unvan}, ${site} üzerinden toplanan kişisel verileri siparişin ifası, teslimat, faturalama, müşteri hizmetleri ve yasal yükümlülükler için işler.

Kart numarası sitemizde saklanmaz. Kredi kartı ödemesi ödeme kuruluşu altyapısı ile alınır.

Toplanan veriler: ad soyad, telefon, e-posta, teslimat adresi, sipariş ve ödeme durumu. Veriler, hizmet aldığımız kargo ve ödeme kuruluşlarıyla yalnızca işlemin gereği kadar paylaşılır.

Haklarınız ve KVKK aydınlatması: ${site}/kvkk
İletişim: ${mail} · ${tel}
Adres: ${addr}`,
    },
    kvkk: {
      title: "KVKK aydınlatma",
      body: `KVKK aydınlatma metni

6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında veri sorumlusu:

${unvan}
${addr}
${vd} Vergi Dairesi ${vkn}
Tic. Sic. No: ${tic}
E-posta: ${mail}
Tel: ${tel}

İşlenen veriler: kimlik, iletişim, sipariş, teslimat ve işlem güvenliği verileri. Amaç: sözleşmenin kurulması ve ifası, teslimat, fatura, yasal saklama, müşteri talepleri.

Hukuki sebepler: KVKK md. 5/2 (sözleşmenin kurulması/ifası, hukuki yükümlülük, meşru menfaat).

Aktarım: kargo firmaları, ödeme kuruluşu, yasal zorunluluk halinde yetkili kamu kurumları.

Haklarınız (KVKK md. 11): verilerinize erişme, düzeltme, silme, aktarılma bilgisi isteme ve itiraz. Başvuru: ${mail}`,
    },
  };
}

export function ensureLegalFooter(links: { to: string; label: string }[]) {
  const need = LEGAL_DOCS.map((d) => ({ to: d.path, label: d.key === "distance" ? "Mesafeli satış" : d.key === "shipping" ? "Teslimat" : d.key === "returns" ? "İade" : d.key === "terms" ? "Koşullar" : d.key === "privacy" ? "Gizlilik" : "KVKK" }));
  const have = new Set(links.map((x) => x.to));
  const extra = need.filter((x) => !have.has(x.to));
  if (!extra.length) return links;
  const insertAt = Math.max(0, links.findIndex((x) => x.to === "/iletisim") + 1);
  const next = [...links];
  next.splice(insertAt, 0, ...extra);
  return next;
}

export function phoneToWa(phone: string) {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("90") && d.length >= 12) return d.slice(0, 15);
  if (d.startsWith("0") && d.length >= 11) return (`90${d.slice(1)}`).slice(0, 15);
  if (d.length === 10) return (`90${d}`).slice(0, 15);
  return d.slice(0, 15);
}
