import { useState } from "react";
import { useCatalog } from "../../catalog/CatalogProvider";
import { useCms } from "../../cms/CmsProvider";
import { useShop } from "../../shop/ShopProvider";

const FALLBACK_VALUES = [
  { t: "Doğal içerik", d: "Katkısız, toksinsiz" },
  { t: "Klinik özen", d: "Saf distilasyon" },
  { t: "Hayvan dostu", d: "Test edilmez" },
  { t: "Her cilt tipi", d: "Nazik ve etkili" },
];

export function useHomeData() {
  const [slide, setSlide] = useState(0);
  const { shop, menuCats } = useCatalog();
  const cms = useCms();
  const { brand, campaign } = useShop();
  const h = cms.hero;
  const slides = cms.slides.filter((s) => s.enabled !== false && s.image);
  const feat = slides[slide] || slides[0];
  const featured = shop.filter((p) => p.featured);
  const arrivals = (featured.length ? featured : shop).slice(0, 4);
  const trending = shop.slice(0, 5);
  const popular = shop.slice(0, 8);
  const tiles = menuCats.slice(0, 4);
  const gridCats = menuCats;
  const sec = cms.sections;
  const values = cms.values.length ? cms.values : FALLBACK_VALUES;
  const posts = cms.posts.filter((p) => p.published !== false).slice(0, 3);
  const offer = campaign.enabled && (campaign.title || campaign.image) ? campaign : null;
  const heroImg = h.image || shop[0]?.image || slides[0]?.image || "";
  const heroProduct = featured[0] || shop[0];
  return {
    slide,
    setSlide,
    shop,
    menuCats,
    cms,
    brand,
    campaign,
    h,
    slides,
    feat,
    arrivals,
    trending,
    popular,
    tiles,
    gridCats,
    sec,
    values,
    posts,
    offer,
    featured,
    heroImg,
    heroProduct,
  };
}

export function lines(s: string) {
  return s.split("\n").map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line}
    </span>
  ));
}
