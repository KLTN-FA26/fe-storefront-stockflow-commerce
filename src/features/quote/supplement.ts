import type { OrderAmendment } from "@/lib/domain/quote-supplement";
import { formatMoney } from "@/lib/format/money";

import { shownTotals } from "./selectors";
import type { Quote } from "./types";

// A supplementary quote read line by line (flow audit 2026-12-03 §6.1, §6.7): every line of the
// order after it with its change (kept, changed with what was before, added), and the lines it removes.

export type SupplementChange = "KEEP" | "CHANGE" | "ADD" | "REMOVE" | "UNKNOWN";

export const isSupplement = (quote: Pick<Quote, "supplement">) =>
  quote.supplement?.kind === "SUPPLEMENT";

/** How a line of the supplement stands to the order it amends; null in a quote that amends none. */
export function lineChange(quote: Pick<Quote, "supplement">, line: Quote["lines"][number]) {
  if (!isSupplement(quote)) return null;
  const fact = line.amendment;
  const change: SupplementChange = fact?.role ?? "UNKNOWN";
  const known = change === "KEEP" || change === "CHANGE";
  return {
    change,
    cartonsBefore: (known && fact?.cartonsBefore) || null,
    unitPriceBefore: (known && fact?.unitPriceBefore) || null,
  };
}
export type LineChange = NonNullable<ReturnType<typeof lineChange>>;

/**
 * The order's total with VAT and its shipping fee (only an old supplement's SHIPPING_FEE line; none since
 * 18/12), before → after. Once applied, the BE's
 * `orderTotalBefore` is the amended order's, so the amendment recorded on the base quote (`applied`)
 * gives both totals instead.
 */
export function supplementTotals(
  quote: Pick<Quote, "accepted" | "proposed" | "fees" | "supplement">,
  applied: OrderAmendment | null,
) {
  const shipping = quote.fees.find((fee) => fee.kind === "SHIPPING_FEE")?.amount ?? null;
  return {
    totalBefore: applied?.totalBefore ?? quote.supplement?.orderTotalBefore ?? null,
    totalAfter: applied?.totalAfter ?? shownTotals(quote)?.total ?? null,
    shippingBefore: quote.supplement?.shippingFeeBefore ?? null,
    shippingAfter: shipping,
  };
}

export type SupplementTotals = ReturnType<typeof supplementTotals>;

/** "Thêm" or "Bớt", and how much, against the order before; null while either total is unknown or nothing moved. */
export function totalsDifference({ totalBefore, totalAfter }: SupplementTotals) {
  if (totalBefore === null || totalAfter === null || totalBefore === totalAfter) return null;
  return {
    word: totalAfter > totalBefore ? "Thêm" : "Bớt",
    amount: Math.abs(totalAfter - totalBefore),
  };
}

/** "Thêm 49.140.000 ₫, tổng đơn 125.280.000 ₫": what the supplement does to its order. */
export function totalsWords(totals: SupplementTotals): string | null {
  const difference = totalsDifference(totals);
  return difference && totals.totalAfter !== null
    ? `${difference.word} ${formatMoney(difference.amount)}, tổng đơn ${formatMoney(totals.totalAfter)}`
    : null;
}

/** The amendment the base quote records for `supplementId`, once applied. */
export const amendmentOf = (
  base: Pick<Quote, "supplement"> | undefined,
  supplementId: string,
): OrderAmendment | null =>
  base?.supplement?.amendments.find((one) => one.supplementQuoteId === supplementId) ?? null;
