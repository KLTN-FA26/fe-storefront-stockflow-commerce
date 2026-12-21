import { formatNumber } from "@/lib/format/number";

/** "8%" — the BE's VAT rate is a percentage (Vat.rate). */
export const ratePercent = (rate: number | null | undefined) =>
  rate == null ? null : `${formatNumber(rate)}%`;
