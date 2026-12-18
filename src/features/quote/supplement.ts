import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";
import { goodsName } from "@/lib/domain/goods-name";
import type { OrderAmendment } from "@/lib/domain/quote-supplement";

import { shownLine, shownTotals } from "./selectors";
import type { Quote } from "./types";

// A supplementary quote read line by line (flow audit 2026-12-03 §6.1, §6.7): every line of the
// order after it with its change — kept, changed (before → after), added — and the lines it removes.

export type SupplementChange = "KEEP" | "CHANGE" | "ADD" | "REMOVE" | "UNKNOWN";

export interface SupplementRow {
  key: string;
  name: string;
  sku: string;
  change: SupplementChange;
  changeLabel: string;
  before: { cartons: number | null; unitPrice: number | null } | null;
  after: { cartons: number | null; unitPrice: number | null } | null;
  plateFeeRemoved: boolean;
}

export const isSupplement = (quote: Pick<Quote, "supplement">) =>
  quote.supplement?.kind === "SUPPLEMENT";

const changeLabel = (change: SupplementChange) => S.changeKinds[change] ?? S.unknownChange;

/** Every line of the supplement, then every order line it removes. */
export function supplementRows(
  quote: Pick<Quote, "lines" | "supplement" | "removals">,
): SupplementRow[] {
  const supplement = quote.supplement;
  if (!supplement) return [];
  const rows = quote.lines.map((line): SupplementRow => {
    const fact = line.amendment;
    const change: SupplementChange = fact?.role ?? "UNKNOWN";
    const shown = shownLine(line);
    const changed = change !== "ADD" && change !== "UNKNOWN";
    return {
      key: line.id,
      name: goodsName(line) ?? line.sku,
      sku: line.sku,
      change,
      changeLabel: changeLabel(change),
      before: changed
        ? { cartons: fact?.cartonsBefore ?? null, unitPrice: fact?.unitPriceBefore ?? null }
        : null,
      after: { cartons: shown.cartons, unitPrice: shown.unitPrice ?? null },
      plateFeeRemoved: false,
    };
  });
  const removed = quote.removals.map((removal): SupplementRow => ({
    key: removal.orderLineId,
    name: removal.sku,
    sku: removal.sku,
    change: "REMOVE",
    changeLabel: changeLabel("REMOVE"),
    before: { cartons: removal.cartonsBefore, unitPrice: removal.unitPriceBefore ?? null },
    after: null,
    plateFeeRemoved: removal.plateFeeRemoved,
  }));
  return [...rows, ...removed];
}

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

/** The amendment the base quote records for `supplementId`, once applied. */
export const amendmentOf = (
  base: Pick<Quote, "supplement"> | undefined,
  supplementId: string,
): OrderAmendment | null =>
  base?.supplement?.amendments.find((one) => one.supplementQuoteId === supplementId) ?? null;
