export type OrderItem = {
  slug: string;
  name: string;
  qty: number;
  price: number;
  image: string;
  kind?: string;
  gift?: boolean;
};

export type ShopOrder = {
  id: string;
  createdAt: string;
  customer?: { name?: string; phone?: string; email?: string };
  address?: { line?: string; city?: string; zip?: string };
  invoice?: { name?: string; type?: string; taxNo?: string; taxOffice?: string; address?: string };
  items: OrderItem[];
  payment: string;
  paid: boolean;
  receipt?: string;
  einvoice?: {
    no?: string;
    url?: string;
    at?: string;
    status?: string;
    provider?: string;
    parasutId?: string;
    eDoc?: string;
    error?: string;
  };
  cargo: {
    company: string;
    tracking: string;
    carrier?: string;
    fee?: number;
    desi?: number;
    weight?: number;
    status?: string;
    trackUrl?: string;
  };
  notes: { at: string; text: string; by: string }[];
  history: { at: string; action: string; from?: string; to?: string; by: string }[];
  status: string;
  total: number;
  source?: string;
  stockRestore?: {
    kind?: string;
    at?: string;
    lines?: { slug: string; name: string; qty: number; from: number; to: number }[];
  };
  marketNotify?: { channel: string; kind?: string; ok: boolean; skipped?: boolean; error?: string }[];
  returns?: {
    id: string;
    status: string;
    reasonLabel: string;
    amount: number;
    note?: string;
    rejectReason?: string;
    at: string;
  }[];
};

export function itemCount(o: ShopOrder) {
  return (o.items || []).reduce((s, i) => s + i.qty, 0);
}

export function addr(o: ShopOrder) {
  return [o.address?.line, o.address?.city].filter(Boolean).join(", ");
}
