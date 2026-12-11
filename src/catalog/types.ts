export type Cat = {
  id: string;
  title: string;
  image: string;
  description: string;
  parentId: string;
  menu: boolean;
  sort: number;
  seoUrl: string;
  seoTitle: string;
  seoDesc: string;
  ogImage: string;
};

export type VariantOpt = { id: string; label: string; price: number; sku: string; stock: number };
export type Variant = { name: string; options: VariantOpt[] };
export type Attr = { k: string; v: string };

export type CatalogProduct = {
  slug: string;
  name: string;
  latin: string;
  description: string;
  content: string;
  images: string[];
  video: string;
  categoryId: string;
  subcategoryId: string;
  price: number;
  salePrice: number;
  sku: string;
  barcode: string;
  stock: number;
  low: number;
  stockMode: "in_stock" | "out" | "preorder";
  volume: string;
  variants: Variant[];
  attrs: Attr[];
  benefits: string[];
  method: string;
  use: string[];
  warnings: string[];
  seoTitle: string;
  seoDesc: string;
  ogImage: string;
  noindex: boolean;
  status: "published" | "draft";
  featured: boolean;
  sort: number;
  kind: string;
  sourceUrl: string;
  sourceMarket: string;
};

export const KIND_LABEL: Record<string, string> = {
  ucucu: "Uçucu yağ",
  sabit: "Sabit yağ",
  karisim: "Karışım",
};

export function emptyProduct(): CatalogProduct {
  return {
    slug: "",
    name: "",
    latin: "",
    description: "",
    content: "",
    images: [],
    video: "",
    categoryId: "",
    subcategoryId: "",
    price: 0,
    salePrice: 0,
    sku: "",
    barcode: "",
    stock: 0,
    low: 8,
    stockMode: "in_stock",
    volume: "",
    variants: [],
    attrs: [],
    benefits: [],
    method: "",
    use: [],
    warnings: [],
    seoTitle: "",
    seoDesc: "",
    ogImage: "",
    noindex: false,
    status: "draft",
    featured: false,
    sort: 0,
    kind: "",
    sourceUrl: "",
    sourceMarket: "",
  };
}

export function emptyCat(): Cat {
  return {
    id: "",
    title: "",
    image: "",
    description: "",
    parentId: "",
    menu: true,
    sort: 0,
    seoUrl: "",
    seoTitle: "",
    seoDesc: "",
    ogImage: "",
  };
}

export function sellPrice(p: { price: number; salePrice: number }) {
  return p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
}

export function money(n: number) {
  return `${n.toLocaleString("tr-TR")} ₺`;
}
