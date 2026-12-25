/**
 * What an order asks of its customer next, or leads them to while its goods are on their way: the one solid button of its
 * cover, and the words of the cover that name it. Pure.
 */

import { daysUntil, formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { installmentShortName, type Installment } from "@/lib/installments";

import { signatureAsked, supplementBeforeSigning } from "./contract-signing-rules";
import { displayGroup, isOrderTerminal, type OrderDisplayGroup } from "./lifecycle";
import { openingSheet } from "./order-steps";
import { hasGoodsOnTheRoad } from "./order-tracking-rules";

import type { Contract } from "./contract-schemas";
import type { OpenDelivery } from "./delivery-words";
import type { ReturnToSend } from "./order-claims";
import type { Order } from "./types";

/** The goods came, or a last word on them did: nothing is left to follow. */
const ARRIVED: ReadonlySet<OrderDisplayGroup> = new Set<OrderDisplayGroup>([
  "DELIVERED",
  "RETURN_REQUESTED",
  "COMPLETED",
  "CLOSED",
  "RETURNED",
  "PARTIALLY_RETURNED",
  "CANCELLED",
]);

export type OrderNextStep =
  | { kind: "supplement"; quoteId: string }
  | { kind: "sign" }
  | { kind: "extend" }
  | { kind: "pay"; installment: Installment }
  | { kind: "answer"; delivery: number; day: string | null }
  | { kind: "sendBack"; request: ReturnToSend }
  | { kind: "choose"; payableId: string }
  | { kind: "follow" };

/** What waits for the customer beside the contract, as it has been read so far. */
export interface OrderAsks {
  payable: Installment | null;
  /** A delivery that waits for the customer's word. */
  delivery?: OpenDelivery["ask"] | undefined;
  /** An approved return whose goods are still with the customer. */
  sendBack?: ReturnToSend | null | undefined;
  /** An amount we owe the customer, who has not said how they want it. */
  payableId?: string | null | undefined;
}

/** Money that is late goes first, then what has the nearest day; what has none comes last. */
function firstAsk({ payable, delivery, sendBack }: OrderAsks): OrderNextStep | null {
  const asks: { by: string; step: OrderNextStep }[] = [];
  if (payable) {
    asks.push({
      by: payable.overdue ? "" : (payable.dueDate ?? "9"),
      step: { kind: "pay", installment: payable },
    });
  }
  if (delivery) {
    asks.push({
      by: delivery.by ?? "9",
      step: { kind: "answer", delivery: delivery.delivery, day: delivery.day },
    });
  }
  if (sendBack)
    asks.push({ by: sendBack.by ?? "9", step: { kind: "sendBack", request: sendBack } });
  return asks.sort((a, b) => (a.by < b.by ? -1 : a.by > b.by ? 1 : 0))[0]?.step ?? null;
}

export function orderNextStep(
  order: Pick<Order, "status" | "statusGroup" | "openSupplement" | "deliveryState">,
  contract: Contract | null | undefined,
  asks: OrderAsks,
  now = new Date(),
): OrderNextStep | null {
  if (isOrderTerminal(order.status)) {
    return (
      firstAsk({ payable: asks.payable, sendBack: asks.sendBack }) ??
      (asks.payableId ? { kind: "choose", payableId: asks.payableId } : null)
    );
  }
  const supplement = supplementBeforeSigning(order, contract);
  if (supplement) return { kind: "supplement", quoteId: supplement.quoteId };
  const signature = signatureAsked(order, contract, now);
  if (signature) return { kind: signature };
  const ask = firstAsk(asks);
  if (ask) return ask;
  const group = displayGroup(order);
  // Where the delivery sheet lies open already, a button to it would lead nowhere.
  return hasGoodsOnTheRoad(order) && !ARRIVED.has(group) && openingSheet(order) !== "shipping"
    ? { kind: "follow" }
    : null;
}

const lowered = (text: string) => text.charAt(0).toLocaleLowerCase("vi") + text.slice(1);

/** "Hạn 14/10/2026, đã quá 72 ngày." */
function dueText({ dueDate, overdue }: Installment, now: Date): string | null {
  if (!dueDate) return null;
  const late = overdue ? -daysUntil(dueDate, now) : 0;
  return `Hạn ${formatDate(dueDate)}${late > 0 ? `, đã quá ${late} ngày` : ""}.`;
}

/** What the cover says of a payment that is due: what waits for it, and until when. */
export function payStanding(
  order: Pick<Order, "status" | "statusGroup">,
  installment: Installment,
  now = new Date(),
): { state?: string; says: string | null } {
  const name = installmentShortName(installment);
  const waits = displayGroup(order) === "AWAITING_PAYMENT";
  const due = dueText(installment, now);
  return {
    ...(installment.overdue
      ? { state: `${name} quá hạn thanh toán` }
      : waits
        ? {}
        : { state: `${name} đến hạn thanh toán` }),
    says:
      [waits ? `Đơn được làm tiếp sau khi Quý khách trả ${lowered(name)}.` : null, due]
        .filter(Boolean)
        .join(" ") || null,
  };
}

/** "Thanh toán đợt 1: 28.620.000 ₫"; a fee item goes by its name, never "đợt 21" (WF-02 FE-7). Its day is in the cover's sentence. */
export const payLabel = (installment: Installment): string =>
  `Thanh toán ${lowered(installmentShortName(installment))}: ${formatMoney(installment.outstanding, installment.currency)}`;
