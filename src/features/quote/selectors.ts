import { goodsSummary } from "@/lib/domain/goods-count";
import { hasDeliveryAddress, type QuoteDeliveryAddress } from "@/lib/domain/quote-delivery-address";
import { quoteBreakdownFees } from "@/lib/domain/quote-fees";
import { quoteStatusMetaOf } from "@/lib/domain/status-map";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { formatPhone } from "@/lib/format/phone";

import { effectiveStatus } from "./lifecycle";

import type { Quote, QuoteFee, QuoteLine, QuoteRow, QuoteTransition } from "./types";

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
  };
}

/** "2 mặt hàng · 90 thùng": what the quote prices, in the figures it shows. */
export const goodsOfQuote = ({ lines }: Pick<Quote, "lines">): string =>
  goodsSummary(
    lines.map((line) => {
      const { cartons, units } = shownLine(line);
      return { cartons, pieces: units };
    }),
  );

/** The totals the BE answered: the accepted ones once accepted, the proposed ones before. */
export const shownTotals = (quote: Pick<Quote, "accepted" | "proposed">) =>
  quote.accepted ?? quote.proposed ?? null;

/** What a page of something else says of quotes, by their ids: where each stands, and until when it waits for an answer. */
export const quoteStatesOf = (
  quotes: readonly Pick<QuoteRow, "id" | "status" | "validUntil" | "kind">[],
  now?: Date,
): ReadonlyMap<string, { label: string; waits: boolean; until: string | null }> =>
  new Map(
    quotes.map((quote) => {
      const status = effectiveStatus(quote, now);
      const waits = status === "SENT";
      return [
        quote.id,
        {
          label: quoteStatusMetaOf(status, quote.kind).label,
          waits,
          until: waits ? formatDate(quote.validUntil) : null,
        },
      ];
    }),
  );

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

/** Who takes the goods in, and the number to call: "Nguyễn Hoài Nam · 0908 111 222". */
export function recipientOf({ recipientName, phone }: QuoteDeliveryAddress): string {
  const number = phone?.trim();
  return [recipientName?.trim(), number && formatPhone(number)].filter(Boolean).join(" · ");
}

/**
 * The fee lines as the money breakdown names them (VC-1): a carton surcharge says "đơn giá/thùng × số thùng ·
 * lý do" (pricing plan 2026-12-03 §4).
 */
export const breakdownFees = (fees: readonly QuoteFee[]) =>
  quoteBreakdownFees(fees, (amount) => formatMoney(amount), formatNumber);
