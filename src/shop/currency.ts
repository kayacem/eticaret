let locale = "tr-TR";
let symbol = "₺";

export function setMoney(next: { locale?: string; symbol?: string }) {
  if (next.locale) locale = next.locale;
  if (next.symbol != null) symbol = next.symbol;
}

export function money(n: number) {
  return `${Math.round(Number(n) || 0).toLocaleString(locale)} ${symbol}`.trim();
}
