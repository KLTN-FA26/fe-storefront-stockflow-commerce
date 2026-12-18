/**
 * The customer's order progress by delivery batch (BE OrderProgressService.CustomerProgress) for the
 * mock, worked out from the order's status group: the mock records no picks or vehicles, so the order
 * is one batch (`seq` 0, no `batchId`) whose current stage follows the group, reached days counted
 * from when it was placed. Jackson's non_null: no null fields. Off the happy path (cancelled,
 * returned) the BE still answers; the page does not ask.
 */

type Stage = {
  key: "CONTRACT" | "PAYMENT" | "PREPARING" | "SHIPPING" | "DELIVERED";
  state: "DONE" | "CURRENT" | "TODO";
  at?: string;
  expectedAt?: string;
  yourTurn: boolean;
};

const KEYS: readonly Stage["key"][] = ["CONTRACT", "PAYMENT", "PREPARING", "SHIPPING", "DELIVERED"];

/** Index of the current stage per status group; past the last one once delivered or after. */
const CURRENT: Record<string, number> = {
  AWAITING_CONTRACT: 0,
  CONTRACT_UPDATING: 0,
  AWAITING_PAYMENT: 1,
  UNDER_REVIEW: 1,
  CONFIRMED: 2,
  AWAITING_STOCK: 2,
  IN_PRODUCTION: 2,
  PREPARING: 2,
  SHIPPING: 3,
  DELIVERED: 5,
  RETURN_REQUESTED: 5,
  COMPLETED: 5,
  CLOSED: 5,
};

const DAY = 86_400_000;
const day = (from: number, days: number) => new Date(from + days * DAY).toISOString().slice(0, 10);

export function mockOrderProgress(order: {
  orderId: string;
  orderNumber?: string;
  statusGroup?: string;
  placedAt?: string;
}) {
  const current = CURRENT[order.statusGroup ?? ""] ?? 0;
  const placed = Date.parse(order.placedAt ?? "") || Date.now();
  const stages: Stage[] = KEYS.map((key, index) => {
    if (index < current) {
      return {
        key,
        state: "DONE",
        at: new Date(placed + index * 2 * DAY).toISOString(),
        yourTurn: false,
      };
    }
    const state = index === current ? "CURRENT" : "TODO";
    return {
      key,
      state,
      // As the BE: a current stage carries the day it began (`at`), beside its expected day.
      ...(state === "CURRENT" ? { at: new Date(placed + index * 2 * DAY).toISOString() } : {}),
      expectedAt: day(placed, index * 3 + 2),
      // Signing and paying wait for the customer.
      yourTurn: state === "CURRENT" && (key === "CONTRACT" || key === "PAYMENT"),
    };
  });
  return {
    orderId: order.orderId,
    ...(order.orderNumber ? { orderNumber: order.orderNumber } : {}),
    batches: [{ seq: 0, late: false, stages }],
  };
}
