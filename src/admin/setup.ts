export type NavCounts = {
  products: number;
  categories: number;
  customers: number;
  members: number;
};

export type SetupAlerts = {
  payments: string;
  content: string;
  legal: string;
  counts?: NavCounts;
};

export const EMPTY_ALERTS: SetupAlerts = { payments: "", content: "", legal: "" };

export const NAV_COUNT_OF: Record<string, keyof NavCounts> = {
  "/ps-admin/urunler": "products",
  "/ps-admin/kategoriler": "categories",
  "/ps-admin/musteriler": "customers",
  "/ps-admin/uyeler": "members",
};

const COUNT_KEY = "ps-nav-counts";

export function readCachedCounts(): NavCounts | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(COUNT_KEY) || "");
    if (v && typeof v.products === "number") return v as NavCounts;
  } catch {
    /* yok */
  }
  return null;
}

export function writeCachedCounts(counts: NavCounts) {
  try {
    sessionStorage.setItem(COUNT_KEY, JSON.stringify(counts));
  } catch {
    /* kota */
  }
}

export const SETUP_NAV: Record<string, keyof SetupAlerts> = {
  "/ps-admin/odemeler": "payments",
  "/ps-admin/icerik": "content",
  "/ps-admin/yasal": "legal",
};

export function pingSetup() {
  window.dispatchEvent(new Event("ps-setup"));
}
