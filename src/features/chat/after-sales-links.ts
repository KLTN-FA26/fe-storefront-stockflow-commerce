/**
 * D11.6 (CHAT-HOP-DONG): a thread about an order links to the order page's "Cần hỗ trợ?" section, where the
 * cancellation and return dialogs live (17: "trên cổng hoặc qua chat"); the request then comes back as a card.
 */

import { STORE_ROUTES } from "@/constants";

import type { ChatContext } from "./types";

/** The order page's "Cần hỗ trợ?" section (sf-orders' OrderHelpCard). */
export const ORDER_HELP_ANCHOR = "order-help-heading";

/** The orders a conversation is about, each with its help-section link; a DRAFT order is not the customer's to see. */
export function afterSalesLinksOf(
  contexts: readonly Pick<ChatContext, "kind" | "refId" | "label" | "status">[],
): Array<{ orderId: string; label: string | null; href: string }> {
  return contexts
    .filter((context) => context.kind === "ORDER" && context.status !== "DRAFT")
    .map((context) => ({
      orderId: context.refId,
      label: context.label ?? null,
      href: `${STORE_ROUTES.account.orders.detail(context.refId)}#${ORDER_HELP_ANCHOR}`,
    }));
}
