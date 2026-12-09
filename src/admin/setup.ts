export type SetupAlerts = {
  payments: string;
  content: string;
  legal: string;
};

export const EMPTY_ALERTS: SetupAlerts = { payments: "", content: "", legal: "" };

export const SETUP_NAV: Record<string, keyof SetupAlerts> = {
  "/ps-admin/odemeler": "payments",
  "/ps-admin/icerik": "content",
  "/ps-admin/yasal": "legal",
};

export function pingSetup() {
  window.dispatchEvent(new Event("ps-setup"));
}
