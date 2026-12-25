import { QUOTE_REQUEST_LABELS } from "@/constants/quote-request";
import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/quote-supplement";
import { hasUnsellableLine } from "@/lib/domain/quote-purchasability";
import { ORDER_STATUS, QUOTE_STATUS, type OrderDisplayGroupKey } from "@/lib/domain/status-map";
import type { SemanticTone } from "@/lib/domain/types";
import { daysLeftText, formatDate, formatDateTime } from "@/lib/format/date";

import { isSupplement } from "./supplement";

import type { Quote, QuoteLine, QuoteRow, QuoteStatus, QuoteStatusFilter } from "./types";

// Quote lifecycle as the customer meets it (kltn-docs 14 §5.1): Sales draft, the customer answers
// a SENT quote within its validity, Sales take it from there. A customer never sees a DRAFT.

/**
 * The status as of `now`: a SENT quote past its validity is EXPIRED (14 §4.1 step 4 "được coi là hết
 * hiệu lực ngay khi qua hạn"; BE Quote.statusAt). The BE already reports it so on every read; this
 * covers a page left open across the deadline.
 */
export function effectiveStatus(
  quote: Pick<Quote, "status" | "validUntil">,
  now: Date = new Date(),
): QuoteStatus {
  if (quote.status === "SENT" && now.getTime() >= Date.parse(quote.validUntil)) return "EXPIRED";
  return quote.status;
}

export interface QuoteActions {
  /**
   * POST /acceptance: only a SENT, valid, non-legacy quote, only the customer (sales-quotes:APPROVE),
   * and only while every line may still be bought (01 BR-04; the BE refuses SKU_NOT_SELLABLE).
   */
  accept: boolean;
  /** POST /change-request: same window as accepting, open even when a line can no longer be bought. */
  requestChanges: boolean;
}

const NONE: QuoteActions = { accept: false, requestChanges: false };

/**
 * What the customer may do with the quote now. UI gating only — the BE checks the status, the
 * validity, the version and each SKU again (INVALID_QUOTE_TRANSITION, QUOTE_EXPIRED,
 * OPTIMISTIC_LOCK, SKU_NOT_SELLABLE). EXPIRED, CANCELLED, CONVERTED, CHANGES_REQUESTED and ACCEPTED
 * are read only. A line whose product was stopped (WF-02 FE-1) blocks accepting only: asking Sale
 * to revise the quote is how the customer gets out of it.
 */
export function allowedQuoteActions(
  quote: Pick<Quote, "status" | "validUntil" | "legacy" | "revising"> & {
    lines: readonly Pick<QuoteLine, "purchasability">[];
  },
  { canAnswer, now = new Date() }: { canAnswer: boolean; now?: Date },
): QuoteActions {
  if (!canAnswer || quote.revising || quote.legacy || effectiveStatus(quote, now) !== "SENT")
    return NONE;
  return { accept: !hasUnsellableLine(quote.lines), requestChanges: true };
}

/** What happens next for each status, under its badge. */
const QUOTE_STATUS_HINT: Record<QuoteStatus, string> = {
  DRAFT: "Chúng tôi đang soạn báo giá.",
  SENT: "Báo giá đang chờ Quý khách chấp nhận hoặc yêu cầu sửa trước khi hết hiệu lực.",
  CHANGES_REQUESTED: "Quý khách đã yêu cầu sửa. Chúng tôi sẽ gửi bản mới.",
  ACCEPTED: "Quý khách đã chấp nhận báo giá. Chúng tôi sẽ lập đơn và gửi hợp đồng để ký.",
  EXPIRED: "Báo giá đã hết hiệu lực. Quý khách nhắn cho chúng tôi để nhận báo giá mới.",
  CANCELLED: "Báo giá này đã bị hủy.",
  CONVERTED: "Đơn hàng đã được tạo từ báo giá này.",
  UNKNOWN: "Cần biết tình trạng báo giá này, Quý khách nhắn cho chúng tôi.",
};

/**
 * Customer-facing label and tone (the shared status map, so the chat card says the same), and the
 * hint for each status.
 */
export const QUOTE_STATUS_META: Record<
  QuoteStatus,
  { label: string; tone: SemanticTone; hint: string }
> = Object.fromEntries(
  (Object.keys(QUOTE_STATUS_HINT) as QuoteStatus[]).map((status) => [
    status,
    { ...QUOTE_STATUS[status], hint: QUOTE_STATUS_HINT[status] },
  ]),
) as Record<QuoteStatus, { label: string; tone: SemanticTone; hint: string }>;

/** The statuses the list can be filtered by, in the order a customer meets them. */
export const QUOTE_STATUS_FILTERS: readonly QuoteStatusFilter[] = [
  "SENT",
  "CHANGES_REQUESTED",
  "ACCEPTED",
  "CONVERTED",
  "EXPIRED",
  "CANCELLED",
];

export const isQuoteStatusFilter = (value: string | null | undefined): value is QuoteStatusFilter =>
  value != null && (QUOTE_STATUS_FILTERS as readonly string[]).includes(value);

/**
 * The order's own status (BE QuoteResponse.Order#status) as the customer reads it: the label of
 * its status group (lib/domain ORDER_STATUS), so the quote and the order page agree. A status this
 * FE does not know reads "Đang xử lý".
 */
const ORDER_GROUP_OF_STATUS: Readonly<Record<string, OrderDisplayGroupKey>> = {
  PENDING_CONTRACT: "AWAITING_CONTRACT",
  PENDING_PAYMENT: "AWAITING_PAYMENT",
  ON_HOLD: "UNDER_REVIEW",
  CONFIRMED: "CONFIRMED",
  AWAITING_STOCK: "AWAITING_STOCK",
  IN_PRODUCTION: "IN_PRODUCTION",
  READY_TO_FULFILL: "PREPARING",
  PICKING: "PREPARING",
  PACKED: "PREPARING",
  PARTIALLY_FULFILLED: "PREPARING",
  IN_FULFILMENT: "PREPARING",
  SHIPPED: "SHIPPING",
  DELIVERY_FAILED: "SHIPPING",
  DELIVERED: "DELIVERED",
  RETURN_REQUESTED: "RETURN_REQUESTED",
  RETURNED: "RETURNED",
  REFUNDED: "RETURNED",
  PARTIALLY_REFUNDED: "PARTIALLY_RETURNED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  CLOSED: "CLOSED",
};

export const convertedOrderStatusLabel = (status: string): string =>
  ORDER_STATUS[ORDER_GROUP_OF_STATUS[status] ?? "UNKNOWN"].label;

/** "Chờ ký hợp đồng" → "Đơn chờ ký hợp đồng": where the order made from a quote stands. */
function orderStands(status: string): string {
  // The BE leaves an order SHIPPED when its goods were brought back too: it may be at the door, or waiting for an answer.
  if (status === "SHIPPED") return "Đơn đang ở bước giao hàng";
  const label = convertedOrderStatusLabel(status);
  return `Đơn ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

/** No order shown yet: the BE hides a DRAFT order, whose contract Sales are still drawing up. */
const CONTRACT_BEING_DRAWN = "Chúng tôi đang lập hợp đồng";

/**
 * The hint under a quote's status on its page. A CONVERTED quote's order only reaches the customer
 * once the contract is sent (BE QuoteService.view hides a DRAFT order), so no `convertedOrder` means
 * Sale is still drawing the contract up; with it, the order's real status (UI/UX 27/11, sf-05).
 */
export function quoteStatusHint(
  status: QuoteStatus,
  quote?: Pick<Quote, "convertedOrder" | "revising" | "revisionCause">,
): string {
  if (quote?.revising && quote.revisionCause === "SALES_WITHDRAWN")
    return QUOTE_REQUEST_LABELS.beingRevised;
  if (status === "CONVERTED") {
    const order = quote?.convertedOrder;
    return order
      ? `${orderStands(order.status)}.`
      : `${CONTRACT_BEING_DRAWN}. Quý khách sẽ nhận hợp đồng để ký ở trang đơn hàng và trong chat.`;
  }
  return QUOTE_STATUS_META[status].hint;
}

/**
 * The hint on a list row, in a few words. The row names the order only once its contract was sent
 * (`convertedOrderNumber`, BE QuoteRowResponse); its status comes with BE PR #497.
 */
export function quoteListHint(
  status: QuoteStatus,
  row?: Pick<QuoteRow, "convertedOrderNumber" | "convertedOrderStatus" | "kind" | "validUntil">,
): string {
  if (status === "EXPIRED" && row) return `Hết hạn ngày ${formatDate(row.validUntil)}`;
  // QuoteRowResponse has no revising/revisionCause; do not attribute a Sales withdrawal to the customer.
  if (status === "CHANGES_REQUESTED") return "Chúng tôi gửi lại bản mới khi sửa xong";
  if (status !== "CONVERTED") return QUOTE_STATUS_META[status].hint;
  // A supplementary quote amended an order that already existed: its state says so, the row's link names the order.
  if (row?.kind === "SUPPLEMENT") return "";
  if (!row?.convertedOrderNumber) return CONTRACT_BEING_DRAWN;
  // The row's own link names the order (UI/UX 27/11, sf-04): here only where it stands, once the BE says so.
  return row.convertedOrderStatus ? orderStands(row.convertedOrderStatus) : "Theo dõi ở trang đơn";
}

/**
 * The hint under a supplementary quote's status (flow audit §6.4, §6.5): while it waits the contract
 * cannot be signed; accepted, it amends the order and the contract is drawn up again.
 */
export function supplementStatusHint(status: QuoteStatus, orderNumber: string | null): string {
  if (status === "SENT") return QUOTE_SUPPLEMENT_LABELS.sentHint;
  if (status === "ACCEPTED") return QUOTE_SUPPLEMENT_LABELS.acceptedHint;
  if (status === "CONVERTED") return QUOTE_SUPPLEMENT_LABELS.appliedHint(orderNumber);
  return QUOTE_STATUS_META[status].hint;
}

/** What the cover of a quote says under its state: how long the price holds while it waits, else what happens next. */
export function quoteSays(status: QuoteStatus, quote: Quote, now: Date = new Date()): string {
  if (status === "SENT" && !quote.revising) {
    const left = daysLeftText(quote.validUntil, now);
    return `Hiệu lực đến ${formatDateTime(quote.validUntil)}${left ? ` (${left})` : ""}.`;
  }
  if (status === "EXPIRED") {
    return `Báo giá hết hạn ngày ${formatDate(quote.validUntil)}. Quý khách nhắn cho chúng tôi để nhận báo giá mới.`;
  }
  return isSupplement(quote)
    ? supplementStatusHint(status, quote.supplement?.amendsOrderNumber ?? null)
    : quoteStatusHint(status, quote);
}
