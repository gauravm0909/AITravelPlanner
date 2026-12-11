import type { BudgetTier, CurrencyCode } from "@/types/trip";

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; label: string; rateFromUsd: number }
> = {
  USD: { symbol: "$", label: "USD ($)", rateFromUsd: 1 },
  EUR: { symbol: "€", label: "EUR (€)", rateFromUsd: 0.92 },
  GBP: { symbol: "£", label: "GBP (£)", rateFromUsd: 0.79 },
  INR: { symbol: "₹", label: "INR (₹)", rateFromUsd: 84 },
  JPY: { symbol: "¥", label: "JPY (¥)", rateFromUsd: 154 },
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(safeAmount);
  } catch {
    const symbol = CURRENCY_META[currency]?.symbol ?? "$";
    return `${symbol}${safeAmount.toLocaleString()}`;
  }
}

export function inferBudgetTier(
  budget: number,
  days: number,
  travelers: number,
  currency: CurrencyCode
): BudgetTier {
  const rate = CURRENCY_META[currency]?.rateFromUsd ?? 1;
  const usdPerPersonPerDay = budget / rate / Math.max(1, days) / Math.max(1, travelers);
  if (usdPerPersonPerDay < 95) return "shoestring";
  if (usdPerPersonPerDay < 240) return "moderate";
  return "luxury";
}

export function buildGoogleMapsSearchUrl(
  query: string,
  lat?: number,
  lng?: number,
  placeId?: string
): string {
  const params = new URLSearchParams({ api: "1" });
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    params.set("query", `${query} ${lat},${lng}`);
  } else {
    params.set("query", query);
  }
  if (placeId) {
    params.set("query_place_id", placeId);
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}
