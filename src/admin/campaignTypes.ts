export const CAMP_TYPES: { id: string; label: string }[] = [
  { id: "percent", label: "Yüzde indirim" },
  { id: "fixed", label: "Sabit tutar" },
  { id: "product", label: "Ürün bazlı" },
  { id: "category", label: "Kategori bazlı" },
  { id: "free_ship", label: "Ücretsiz kargo" },
  { id: "first", label: "İlk alışveriş" },
  { id: "bulk", label: "Çok al az öde" },
  { id: "gift", label: "Hediye ürün" },
];

export type Campaign = {
  code: string;
  title: string;
  type: string;
  valueKind: "percent" | "fixed";
  value: number;
  minCart: number;
  productSlugs: string[];
  categoryIds: string[];
  start: string;
  end: string;
  limit: number;
  used: number;
  sales: number;
  active: boolean;
  firstOrder: boolean;
  autoApply?: boolean;
  tiers?: { qty: number; value: number }[];
  label?: string;
};

export function emptyCampaign(): Campaign {
  const y = new Date().toISOString().slice(0, 10);
  return {
    code: "",
    title: "",
    type: "percent",
    valueKind: "percent",
    value: 10,
    minCart: 0,
    productSlugs: [],
    categoryIds: [],
    start: y,
    end: "",
    limit: 0,
    used: 0,
    sales: 0,
    active: true,
    firstOrder: false,
    autoApply: true,
    tiers: [
      { qty: 2, value: 10 },
      { qty: 3, value: 15 },
    ],
  };
}

export function validLabel(c: Campaign) {
  if (!c.start && !c.end) return "Süresiz";
  const a = c.start ? c.start.split("-").reverse().join(".") : "…";
  const b = c.end ? c.end.split("-").reverse().join(".") : "…";
  return `${a} – ${b}`;
}
