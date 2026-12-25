/**
 * D11.6 (CHAT-HOP-DONG): what the customer may ask of an order besides talking about it (17: "trên cổng hoặc qua chat"),
 * offered only where the page it leads to can take it.
 */

import { STORE_ROUTES } from "@/constants";

import { isReturnOver } from "./settled";

import type { ChatMessage } from "./types";

/** The order page's "Cần hỗ trợ?" section, where the cancellation button is (sf-orders' OrderHelpCard). */
export const ORDER_HELP_ANCHOR = "order-help-heading";

/** Until packing the customer may ask to cancel; from then on it is a return (17 §4.8, `features/order` lifecycle). */
const BEFORE_PACKING = new Set([
  "PENDING_CONTRACT",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "AWAITING_STOCK",
  "IN_PRODUCTION",
  "READY_TO_FULFILL",
  "PICKING",
  "ON_HOLD",
]);

export interface AfterSalesLink {
  label: string;
  /** What it is looked up by, in small print. */
  number?: string | null | undefined;
  href: string;
}

/**
 * The one way on: the return already asked for, a return of what was delivered, a cancellation of what is not packed
 * yet. In every other state there is nothing to ask, so nothing is offered.
 */
export function afterSalesLinkOf(
  order: { id: string; status?: string | null | undefined } | null | undefined,
  timeline: readonly ChatMessage[],
): AfterSalesLink | null {
  if (!order) return null;
  const views = [...timeline].reverse().flatMap(({ card }) => (card ? [card.view] : []));
  for (const view of views) {
    if (view.type !== "RETURN_REQUEST" || view.payload.orderId !== order.id) continue;
    if (isReturnOver(view.payload.status)) continue;
    return {
      label: "Xem yêu cầu trả hàng",
      number: view.payload.rmaNumber,
      href: STORE_ROUTES.account.returns.detail(view.payload.returnRequestId),
    };
  }
  const status = order.status ?? "";
  if (status === "DELIVERED") {
    return { label: "Yêu cầu trả hàng", href: STORE_ROUTES.account.orders.newReturn(order.id) };
  }
  const asked = views.some(
    (view) =>
      view.type === "CANCELLATION_REQUEST" &&
      view.payload.orderId === order.id &&
      view.payload.status === "PENDING",
  );
  return BEFORE_PACKING.has(status) && !asked
    ? {
        label: "Yêu cầu hủy đơn",
        href: `${STORE_ROUTES.account.orders.detail(order.id)}#${ORDER_HELP_ANCHOR}`,
      }
    : null;
}
