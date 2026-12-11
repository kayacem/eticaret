export const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Bekliyor", cls: "ps-pill ps-pill-wait" },
  packing: { label: "Kargoya hazır", cls: "ps-pill ps-pill-prog" },
  shipping: { label: "Kargoda", cls: "ps-pill ps-pill-prog" },
  complete: { label: "Tamamlandı", cls: "ps-pill ps-pill-ok" },
  cancel: { label: "İptal", cls: "ps-pill ps-pill-off" },
  return: { label: "İade", cls: "ps-pill ps-pill-wait" },
  exchange: { label: "Değişim", cls: "ps-pill ps-pill-prog" },
};

export const STATUS_FLOW = ["pending", "packing", "shipping", "complete", "cancel", "return", "exchange"];

export const CARGO_FIRMS = ["Yurtiçi Kargo", "Aras Kargo", "MNG Kargo", "PTT Kargo", "Sürat Kargo", "HepsiJet"];

export function histLabel(h: { action: string; from?: string; to?: string }) {
  if (h.action === "created") return "Sipariş oluştu";
  if (h.action === "status") return `Durum: ${STATUS[h.from || ""]?.label || h.from} → ${STATUS[h.to || ""]?.label || h.to}`;
  if (h.action === "paid") return h.to === "true" ? "Ödeme alındı" : "Ödeme bekleniyor";
  if (h.action === "cargo") return `Kargo: ${h.to || "—"}`;
  if (h.action === "note") return `Not: ${h.to || ""}`;
  if (h.action === "invoice") return "Fatura güncellendi";
  if (h.action === "einvoice") return `Fatura: ${h.to || ""}`;
  if (h.action === "stock") return h.to ? `Stok iade edildi (${h.to})` : "Stok iade edildi";
  if (h.action === "market") {
    if (h.to === "ok") return "Pazaryeri bilgilendirildi";
    if (h.to === "skip") return "Pazaryeri bağlı değil";
    return "Pazaryeri bildirilemedi";
  }
  return h.action;
}

import { money } from "../shop/currency";

export function tl(n: number) {
  return money(n);
}

export function num(n: number) {
  return Math.round(n).toLocaleString("tr-TR");
}

export function day(iso: string) {
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function when(iso: string) {
  return new Date(iso).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function delta(n: number) {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n}%`;
}
