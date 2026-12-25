/** What the cover of an order says of it: the thing that waits for its customer, else how the work goes. Pure. */

import { contractStanding } from "./contract-signing-rules";
import { HOLD_REASON_LABEL } from "./labels";
import { ORDER_DISPLAY_META, displayGroup, goodsBackHint } from "./lifecycle";
import { payStanding, type OrderNextStep } from "./next-step";
import { sendBackText } from "./order-claims";

import type { Contract } from "./contract-schemas";
import type { OpenDelivery } from "./delivery-words";
import type { Order } from "./types";

export interface OrderStanding {
  state: string;
  /** Its sentences, one a line. */
  says: readonly string[];
}

/** Delivered to the end, but not all of it: some cartons were refused, or taken off the order. */
const shortOfAll = ({ shipments }: Pick<Order, "shipments">) =>
  (shipments ?? []).some(({ status }) => status !== "DELIVERED");

function ownWords(order: Order): string {
  if (order.holdReasonPublic) return HOLD_REASON_LABEL[order.holdReasonPublic];
  const group = displayGroup(order);
  if (group === "DELIVERED" && shortOfAll(order)) return "Các lần giao của đơn đã xong.";
  return goodsBackHint(order) ?? ORDER_DISPLAY_META[group].hint;
}

export function orderStanding(
  order: Order,
  {
    contract,
    step,
    delivery,
    money,
  }: {
    contract: Contract | null | undefined;
    step: OrderNextStep | null;
    delivery: OpenDelivery | null;
    /** What becomes of the money paid, once the order ended short of what was ordered. */
    money?: string | undefined;
  },
): OrderStanding {
  const { label } = ORDER_DISPLAY_META[displayGroup(order)];
  const signing = contractStanding(order, contract);
  if (signing) return { state: signing.state ?? label, says: [signing.says] };
  if (step?.kind === "pay") {
    const pay = payStanding(order, step.installment);
    // Of an order that only waits for the money, its own words would say so again.
    const rest =
      delivery?.says ?? (order.statusGroup === "AWAITING_PAYMENT" ? [] : [ownWords(order)]);
    return {
      state: pay.state ?? label,
      says: [...(pay.says ? [pay.says] : []), ...rest],
    };
  }
  if (step?.kind === "sendBack")
    return { state: "Chờ gửi hàng về", says: [sendBackText(step.request)] };
  if (delivery) return { state: delivery.state, says: delivery.says };
  return { state: label, says: [money ? `${ownWords(order)} ${money}` : ownWords(order)] };
}
