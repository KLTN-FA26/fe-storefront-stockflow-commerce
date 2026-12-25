/**
 * The customer's order progress by delivery batch (BE OrderProgressService.CustomerProgress) for the
 * mock, worked out from the order's status group: the mock records no picks or vehicles, so the order
 * is one batch (`seq` 0, no `batchId`) whose current stage follows the group, each stage reached on
 * the day the order's own history says. Jackson's non_null: no null fields. Off the happy path
 * (cancelled, returned) the BE still answers; the page does not ask.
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

/** What the order goes on to once a stage is over: the day it reached that is the day the stage was done. */
const OVER: Record<Stage["key"], string> = {
  CONTRACT: "PENDING_PAYMENT",
  PAYMENT: "CONFIRMED",
  PREPARING: "SHIPPED",
  SHIPPING: "DELIVERED",
  DELIVERED: "DELIVERED",
};
/** Days after the order when each stage should be over, as the contracts of the mock promise. */
const EXPECTED: Record<Stage["key"], number> = {
  CONTRACT: 2,
  PAYMENT: 7,
  PREPARING: 13,
  SHIPPING: 14,
  DELIVERED: 14,
};

const DAY = 86_400_000;
const day = (from: number, days: number) => new Date(from + days * DAY).toISOString().slice(0, 10);

export function mockOrderProgress(
  order: {
    orderId: string;
    orderNumber?: string;
    statusGroup?: string;
    placedAt?: string;
    history?: readonly { status: string; occurredAt: string }[];
  },
  now = Date.now(),
) {
  const current = CURRENT[order.statusGroup ?? ""] ?? 0;
  const placed = Date.parse(order.placedAt ?? "") || Date.now();
  // No trial order is late: what an old one still waits for lies ahead of today, in the order it comes.
  const expected = (key: Stage["key"]) => {
    const ahead = 5 + EXPECTED[key] - EXPECTED[KEYS[current] ?? "DELIVERED"];
    return [day(placed, EXPECTED[key]), day(now, ahead)].sort().at(-1) as string;
  };
  const overAt = (key: Stage["key"] | undefined) =>
    order.history?.find(({ status }) => key && status === OVER[key])?.occurredAt ??
    new Date(placed).toISOString();
  const stages: Stage[] = KEYS.map((key, index) => {
    if (index < current) {
      return {
        key,
        state: "DONE",
        at: overAt(key),
        yourTurn: false,
      };
    }
    const state = index === current ? "CURRENT" : "TODO";
    return {
      key,
      state,
      // As the BE: a current stage carries the day it began (`at`), beside its expected day.
      ...(state === "CURRENT" ? { at: overAt(KEYS[index - 1]) } : {}),
      // The days run from the signed contract: an order still to be signed promises none.
      ...(current > 0 ? { expectedAt: expected(key) } : {}),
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
