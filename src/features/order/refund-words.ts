import { formatMoney } from "@/lib/format/money";
import type { OrderRefund } from "@/lib/refunds";

import { displayGroup } from "./lifecycle";

import type { Order } from "./types";

type Refund = Pick<OrderRefund, "currency" | "refundable" | "refunded" | "remaining" | "credited">;

/** An order that ended short of what was ordered: the money paid for the rest is the customer's to have back. */
export const endedShort = (order: Pick<Order, "status" | "statusGroup">) =>
  (["CANCELLED", "RETURNED", "PARTIALLY_RETURNED"] as const).some(
    (group) => group === displayGroup(order),
  );

/**
 * What becomes of the money of an order that ended short: a few words on the payments' sheet and a sentence on the
 * cover, as it is what the customer comes back to look for; `open` while some is still to go back. Null when nothing
 * is owed.
 */
export function refundWords(
  refund: Refund | null | undefined,
): { fact: string; says: string; open: boolean } | null {
  if (!refund || refund.refundable <= 0) return null;
  const money = (amount: number) => formatMoney(amount, refund.currency);
  if (refund.remaining > 0) {
    const sum = money(refund.remaining);
    return {
      fact: `Chờ hoàn ${sum}`,
      says: `Chúng tôi còn phải hoàn Quý khách ${sum}.`,
      open: true,
    };
  }
  if (refund.refunded > 0) {
    const sum = money(refund.refunded);
    return { fact: `Đã hoàn ${sum}`, says: `Quý khách đã được hoàn ${sum}.`, open: false };
  }
  return {
    fact: "Đã giữ làm khoản trừ",
    says: `Quý khách đã giữ ${money(refund.credited ?? 0)} làm khoản trừ cho đơn khác.`,
    open: false,
  };
}
