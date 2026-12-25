import { vnDayOf } from "@/lib/format/date";

import type { MockOrder } from "./orders";

type Choice = "REFUND" | "CREDIT";

const DAY = 86_400_000;
const idOf = (prefix: string, orderId: string) => `${prefix}${orderId.slice(8)}`;

/** Why the company owes the customer money on an order, as the BE labels it; null when it owes none. */
const owedFor = (order: MockOrder) => {
  if (order.paidAmount <= 0) return null;
  if (order.status === "CANCELLED") return "ORDER_CANCELLED";
  return order.status === "RETURNED" ? "GOODS_RETURNED" : null;
};

/** The goods of a returned order came back long ago: its money went out two days after. */
const refundsOf = (order: MockOrder) =>
  owedFor(order) === "GOODS_RETURNED"
    ? [
        {
          refundRecordId: idOf("8d5f1b20", order.orderId),
          amount: order.paidAmount,
          currency: order.currency,
          refundedOn: vnDayOf(new Date(Date.parse(order.history.at(-1)!.occurredAt) + 2 * DAY)),
          reference: `FT${order.orderNumber.slice(5, 11)}${order.orderNumber.slice(-6)}`,
        },
      ]
    : [];

/** What the order's payable, its choice and the credit kept from it come to (BE `OrderPayables`). */
function standing(order: MockOrder) {
  const sourceLabel = owedFor(order);
  const refundable = sourceLabel ? order.paidAmount : 0;
  const refunded = refundsOf(order).reduce((sum, { amount }) => sum + amount, 0);
  const { choice, chosenAt } =
    order.refundChoice ?? (refunded > 0 ? { choice: "REFUND", chosenAt: order.placedAt } : {});
  const kept = choice === "CREDIT";
  const credited = kept ? refundable - refunded : 0;
  const credit = {
    creditId: idOf("7c4e0a10", order.orderId),
    code: `KT-${order.orderNumber.slice(3)}`,
  };
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    currency: order.currency,
    refundable,
    refunded,
    credited,
    remaining: refundable - refunded - credited,
    payables: sourceLabel
      ? [
          {
            payableId: idOf("6b3d9f00", order.orderId),
            orderId: order.orderId,
            sourceKind: "SETTLEMENT",
            sourceLabel,
            amount: refundable,
            ...(choice ? { choice, choiceSource: "CUSTOMER", chosenAt } : {}),
            ...(kept
              ? { creditId: credit.creditId, creditCode: credit.code, creditedAmount: credited }
              : {}),
            cancelled: false,
            canChooseCredit: !kept && refundable > refunded,
            version: choice ? 1 : 0,
          },
        ]
      : [],
    credits: kept
      ? [
          {
            ...credit,
            amount: credited,
            usedAmount: 0,
            refundedAmount: 0,
            remaining: credited,
            status: "OPEN",
          },
        ]
      : [],
  };
}

/** GET /refunds/me/orders/{orderId}: what an order cancelled or sent back after it was paid gives back (15 §4.5). */
export const mockOrderRefund = (order: MockOrder) => {
  const figures = standing(order);
  return {
    ...figures,
    refundStatus:
      figures.remaining > 0 ? "PENDING" : figures.refunded > 0 ? "REFUNDED" : ("NONE" as const),
    records: refundsOf(order),
  };
};

/** GET /customer-credits/me and its summary: what the customer kept from their orders instead of a refund. */
export function mockCustomerCredits(orders: readonly MockOrder[]) {
  const items = orders.flatMap((order) => {
    const { credits, currency, payables } = standing(order);
    return credits.map((credit) => ({
      ...credit,
      sourceOrderId: order.orderId,
      sourceOrderNumber: order.orderNumber,
      sourceKind: payables[0]?.sourceKind,
      sourceLabel: null,
      currency,
      createdAt: order.refundChoice?.chosenAt ?? order.placedAt,
    }));
  });
  return {
    items,
    totals: {
      currency: "VND",
      openCount: items.length,
      remaining: items.reduce((sum, { remaining }) => sum + remaining, 0),
    },
  };
}

/** POST /orders/me/{orderId}/payables/{payableId}/choice; null when that sum is not one of the order's. */
export function chooseMockPayable(
  order: MockOrder,
  payableId: string,
  choice: Choice,
  chosenAt: string,
) {
  const payable = standing(order).payables[0];
  if (payable?.payableId !== payableId || !payable.canChooseCredit) return null;
  order.refundChoice = { choice, chosenAt };
  return standing(order);
}
