import { contextKindLabel } from "./labels";
import { contextHref } from "./selectors";
import { shownContexts } from "./thread-facts";

import type { OrderDisplayGroupKey } from "@/lib/domain/status-map";
import type { ChatContext } from "./types";

/**
 * An order's own status (what the conversation detail's context carries, BE ContextResolver) read as the customer's
 * order pages show it (BE CustomerOrdersService#statusGroup). Statuses whose group depends on facts the context does
 * not carry (whether goods were kept, whether a closed order was refunded) are left out rather than guessed.
 */
const ORDER_GROUP: Readonly<Record<string, OrderDisplayGroupKey>> = {
  DRAFT: "CONTRACT_UPDATING",
  PENDING_CONTRACT: "AWAITING_CONTRACT",
  PENDING_PAYMENT: "AWAITING_PAYMENT",
  ON_HOLD: "UNDER_REVIEW",
  CONFIRMED: "CONFIRMED",
  AWAITING_STOCK: "AWAITING_STOCK",
  IN_PRODUCTION: "IN_PRODUCTION",
  READY_TO_FULFILL: "PREPARING",
  PICKING: "PREPARING",
  PACKED: "PREPARING",
  SHIPPED: "SHIPPING",
  DELIVERY_FAILED: "SHIPPING",
  DELIVERED: "DELIVERED",
  COMPLETED: "COMPLETED",
  RETURN_REQUESTED: "RETURN_REQUESTED",
  CANCELLED: "CANCELLED",
};

/** The group the customer's order pages would show an order's own status under; UNKNOWN for one newer than this FE. */
export const orderGroupOf = (status: string): OrderDisplayGroupKey =>
  ORDER_GROUP[status] ?? "UNKNOWN";

export interface ContextRow {
  id: string;
  kind: string;
  /** Its number or name; the kind again when the BE sent no label. */
  name: string;
  href: string | null;
}

const attachedTime = (context: ChatContext) =>
  context.attachedAt ? Date.parse(context.attachedAt) || 0 : 0;

/**
 * The contexts the customer is shown, the most recently attached first (a context without a time last, in the BE's
 * order), each with its link.
 */
export function contextRowsOf(
  contexts: readonly ChatContext[],
  contractOrders: Readonly<Record<string, string>>,
): ContextRow[] {
  return shownContexts(contexts)
    .map((context, index) => ({ context, index }))
    .sort((a, b) => attachedTime(b.context) - attachedTime(a.context) || a.index - b.index)
    .map(({ context }) => {
      const kind = contextKindLabel(context.kind);
      return {
        id: context.id,
        kind,
        name: context.label ?? kind,
        href: contextHref(context, contractOrders[context.refId]),
      };
    });
}
