import { deliveryAddressLine, hasDeliveryAddress } from "@/lib/domain/quote-delivery-address";
import { quoteBreakdownFees } from "@/lib/domain/quote-fees";
import { tierFor } from "@/lib/domain/quote-pricing";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { Quote, QuoteFee, QuoteLine, QuoteTransition } from "./types";

// The MOQ and tier helpers live in `lib/domain/quote-pricing`; the quote screens import them from here.
export { moqOf, tierFor } from "@/lib/domain/quote-pricing";

/** What a line shows read only: the accepted figures once accepted, the proposed ones before. */
export function shownLine(line: QuoteLine) {
  const accepted = line.acceptedCartons != null;
  const cartons = accepted ? line.acceptedCartons : line.cartons;
  return {
    cartons: cartons ?? null,
    units: accepted ? (line.acceptedUnits ?? line.units) : line.units,
    unitPrice: accepted ? line.acceptedUnitPrice : line.proposedUnitPrice,
    lineTotal: accepted ? line.acceptedLineTotal : line.proposedLineTotal,
    tax: accepted ? line.acceptedTax : line.proposedTax,
    tier: cartons == null ? null : tierFor(line.tiers, cartons),
  };
}

/** The totals the BE answered: the accepted ones once accepted, the proposed ones before. */
export const shownTotals = (quote: Pick<Quote, "accepted" | "proposed">) =>
  quote.accepted ?? quote.proposed ?? null;

/** One history row as the customer reads it; `revision` is null when the revision was never theirs. */
export type CustomerHistoryEntry = Omit<QuoteTransition, "revision"> & { revision: number | null };

/**
 * The history a customer reads. The BE now filters the rows that enter DRAFT itself (BE-9), so the
 * DRAFT filter here is defensive and harmless. The revision-null branch is still needed: a CANCELLED
 * row out of DRAFT past the revision the customer was shown (a draft Sale dropped) must not read
 * "bản sửa 2" next to "Bản sửa Số 1".
 */
export function customerHistory(
  history: readonly QuoteTransition[],
  revision: number,
): CustomerHistoryEntry[] {
  return history
    .filter((entry) => entry.toStatus !== "DRAFT")
    .map((entry) =>
      entry.fromStatus === "DRAFT" && entry.revision > revision
        ? { ...entry, revision: null }
        : entry,
    );
}

/**
 * The delivery plan the quote was sent with (E-SF4, QF): "Dự kiến giao 2 đợt · Giao tại Bình Dương",
 * each part only when its field is set; null when neither is. A quote with a delivery address (VC-7)
 * shows the address itself, so the province is not said twice.
 */
export function deliveryPlanText(
  quote: Pick<Quote, "plannedDeliveryBatches" | "deliveryProvinceName" | "deliveryAddress">,
): string | null {
  const province = hasDeliveryAddress(quote.deliveryAddress)
    ? null
    : quote.deliveryProvinceName?.trim();
  const parts = [
    quote.plannedDeliveryBatches != null
      ? `Dự kiến giao ${formatNumber(quote.plannedDeliveryBatches)} đợt`
      : null,
    province ? `Giao tại ${province}` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * The delivery address the offer was priced for, in one line (VC-8): "Nguyễn Hoài Nam · 0908111222 ·
 * 12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh", a part the snapshot lacks left out; null on a
 * quote sent without one.
 */
export function deliveryAddressText(quote: Pick<Quote, "deliveryAddress">): string | null {
  const address = quote.deliveryAddress;
  if (!address || !hasDeliveryAddress(address)) return null;
  return [address.recipientName?.trim(), address.phone?.trim(), deliveryAddressLine(address)]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The fee lines as the money breakdown names them: the shipping fee is one of them (VC-1), and a carton
 * surcharge says "đơn giá/thùng × số thùng · lý do" (pricing plan 2026-12-03 §4).
 */
export const breakdownFees = (fees: readonly QuoteFee[]) =>
  quoteBreakdownFees(fees, (amount) => formatMoney(amount), formatNumber);
