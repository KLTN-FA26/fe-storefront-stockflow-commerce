import type { OrderDisplayGroupKey } from "./status-map";

/** BE CustomerOrdersService#statusGroup, for an order nothing of whose goods came back. */
const GROUP_OF_STATUS: Readonly<Record<string, OrderDisplayGroupKey>> = {
  // A first draft is not the customer's to see (17 §5.2): one they read is a contract being redrawn.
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
  CLOSED: "CLOSED",
  CANCELLED: "CANCELLED",
};

/**
 * The state an order reads on its own page, told by its status alone: all that a quote or a conversation carries of it.
 * UNKNOWN for a status newer than this FE. Whether goods came back, and some were kept, is in no status: `own`, the
 * group the order itself names, tells it wherever the order has been read.
 */
export function orderGroupOf(status: string, own?: string | null): OrderDisplayGroupKey {
  if (own === "RETURNED" || own === "PARTIALLY_RETURNED") return own;
  return GROUP_OF_STATUS[status] ?? "UNKNOWN";
}
