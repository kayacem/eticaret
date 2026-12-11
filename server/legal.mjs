export const LEGAL_KEYS = ["distance", "shipping", "returns", "terms", "privacy", "kvkk"];
export const SAMPLE_WATCH = ["distance", "privacy", "returns"];

const LABELS = {
  distance: "Mesafeli satış",
  shipping: "Teslimat",
  returns: "İade politikası",
  terms: "Koşullar",
  privacy: "Gizlilik",
  kvkk: "KVKK",
};

function dash(v, fallback) {
  const s = String(v || "").trim();
  return s || fallback;
}

function firmOf(shop = {}, origin = "") {
  const inv = shop.invoice || {};
  const c = shop.contact || {};
  const site = String(origin || process.env.SHOP_ORIGIN || "").replace(/\/$/, "") || "https://ornek.com";
  return {
    unvan: dash(inv.title, "[Unvan]"),
    addr: dash(String(inv.address || c.address || "").replace(/\n/g, ", "), "[Adres]"),
    city: dash(inv.city, ""),
    vd: dash(inv.taxOffice, "[Vergi dairesi]"),
    vkn: dash(inv.taxNo, "[VKN]"),
    tic: dash(inv.tradeReg, "[Tic. sicil no]"),
    tel: dash(inv.phone || c.phone, "[Telefon]"),
    mail: dash(inv.email || c.email, "[E-posta]"),
    site,
  };
}

export function legalBodies(shop, origin) {
  const { unvan, addr, city, vd, vkn, tic, tel, mail, site } = firmOf(shop, origin);
  const court = city || "satıcının bulunduğu yer";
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

Uyuşmazlıklarda ${court} mahkeme ve icra daireleri yetkilidir; tüketici yasal hakları çerçevesinde Tüketici Hakem Heyeti veya Tüketici Mahkemesi’ne başvurabilir.`,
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

export function shouldFillSample(page) {
  const body = String(page?.body || "").trim();
  if (!body) return true;
  if (/\[Unvan\]|\[Adres\]|\[VKN\]|\[Telefon\]|\[E-posta\]/.test(body)) return true;
  if (/örnek vitrin için/i.test(body)) return true;
  if (body.length < 160) return true;
  return false;
}

export function stillSample(page) {
  if (page?.sample) return true;
  return shouldFillSample(page);
}

export function sampleLabels(cms) {
  return SAMPLE_WATCH.filter((k) => stillSample(cms[k])).map((k) => LABELS[k]);
}

const FOOTER_NEED = [
  { to: "/mesafeli-satis", label: "Mesafeli satış" },
  { to: "/gizlilik", label: "Gizlilik" },
  { to: "/iade-iptal", label: "İade" },
];

export function withLegalFooter(links) {
  const have = new Set((links || []).map((x) => x.to));
  const extra = FOOTER_NEED.filter((x) => !have.has(x.to));
  if (!extra.length) return links || [];
  return [...(links || []), ...extra];
}

export function applyLegalSamples(cms, shop, origin) {
  const bodies = legalBodies(shop, origin);
  let changed = false;
  const next = { ...cms };
  for (const k of LEGAL_KEYS) {
    const cur = next[k] || { title: "", body: "" };
    if (!shouldFillSample(cur)) {
      next[k] = { title: cur.title, body: cur.body, sample: !!cur.sample };
      continue;
    }
    next[k] = { title: bodies[k].title, body: bodies[k].body, sample: true };
    changed = true;
  }
  const links = withLegalFooter(next.footer?.links || []);
  if (links.length !== (next.footer?.links || []).length) {
    next.footer = { ...(next.footer || {}), links };
    changed = true;
  }
  return { cms: next, changed };
}
