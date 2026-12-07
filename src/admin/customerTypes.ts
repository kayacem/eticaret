export const SEGMENTS: Record<string, string> = {
  yeni: "Yeni",
  duzenli: "Düzenli",
  kurumsal: "Kurumsal",
  toptan: "Toptan",
};

export type CustAddr = { id: string; label: string; line: string; city: string; zip: string };
export type CustNote = { at: string; text: string; by: string };
export type CustProduct = { slug: string; name: string; image: string; qty: number; spent: number };

export type Customer = {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  vip: boolean;
  active: boolean;
  segment: string;
  addresses: CustAddr[];
  notes: CustNote[];
  orders: number;
  spent: number;
  lastOrderAt: string;
  lastOrderId: string;
  productCount?: number;
  products?: CustProduct[];
  history?: {
    id: string;
    createdAt: string;
    status: string;
    total: number;
    items?: { slug: string; name: string; qty: number; image: string }[];
  }[];
};

export function emptyCustomer(): Customer {
  return {
    id: "",
    firstName: "",
    lastName: "",
    name: "",
    email: "",
    phone: "",
    vip: false,
    active: true,
    segment: "yeni",
    addresses: [],
    notes: [],
    orders: 0,
    spent: 0,
    lastOrderAt: "",
    lastOrderId: "",
  };
}

export function phoneFmt(p: string) {
  const d = String(p || "").replace(/\D/g, "");
  if (d.length === 10) return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  if (d.length === 11) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return p || "—";
}
