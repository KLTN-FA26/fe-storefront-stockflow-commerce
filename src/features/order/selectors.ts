import { ORDER_INVOICES_LABELS } from "@/constants/order-invoices";
import { goodsOfDeal } from "@/lib/domain/goods-count";
import { goodsName } from "@/lib/domain/goods-name";
import { formatNumber } from "@/lib/format";
import { isPayable, type Installment, type OrderInstallments } from "@/lib/installments";

import type {
  Order,
  OrderCard,
  OrderLine,
  OrderTimelineEntry,
  OrderVehicle,
  VehicleMilestone,
} from "./types";

/**
 * What a list row says the order holds: "<first item>" or "<first item> và N mặt hàng khác"
 * (BE `firstItemName`, already named as the customer knows it: design, else "product (variant)", else
 * the SKU code; UI/UX 27/11 sf-06); the line count alone when the BE sends none.
 * A "mặt hàng"/"sản phẩm" is an order line (one SKU), as on the detail.
 */
export const orderItemsSummary = (order: Pick<OrderCard, "firstItemName" | "lineCount">): string =>
  goodsOfDeal(order.firstItemName, order.lineCount) ?? `${formatNumber(order.lineCount)} mặt hàng`;

/** The name a line leads with (UX round 3, K8): shared with quotes, `lib/domain/goods-name`. */
export const orderLineName = goodsName;

type PrintedLine = Pick<OrderLine, "production" | "designName" | "print">;

/**
 * A line made to the customer's design. Where the BE names that design it is printed, though the state beside it be
 * NOT_REQUIRED: CustomerOrdersService#production looks for a design on the order line, and one ordered by its SKU has
 * the design on the SKU.
 */
export const isPrinted = ({ production, designName, print }: PrintedLine): boolean =>
  Boolean(designName || print) || production?.state !== "NOT_REQUIRED";

/** Stock goods alone: no line of the order is printed. */
export const printsNothing = ({ lines }: Pick<Order, "lines">): boolean =>
  lines.length > 0 && !lines.some(isPrinted);

/**
 * The timeline as the customer reads it: one step per status group. The BE history has a row per
 * internal status, and several of them are one step to the customer (READY_TO_FULFILL then
 * IN_FULFILMENT are both "Đang chuẩn bị hàng"), so consecutive rows of the same group collapse
 * into the first, the moment the group was entered. Order is the BE's (oldest first).
 */
export function customerTimeline(entries: readonly OrderTimelineEntry[] | null | undefined) {
  const steps: OrderTimelineEntry[] = [];
  for (const entry of entries ?? []) {
    const last = steps.at(-1);
    // UNKNOWN groups are never merged: they are not known to mean the same thing.
    if (last && last.statusGroup === entry.statusGroup && entry.statusGroup !== "UNKNOWN") {
      // The cancellation step keeps its reason code even if it repeats an earlier group.
      if (entry.reasonCode && !last.reasonCode)
        steps[steps.length - 1] = { ...last, reasonCode: entry.reasonCode };
      continue;
    }
    steps.push(entry);
  }
  return steps;
}

/**
 * Đã có lần giao thành công: hóa đơn của nó đang được phát hành (docs 21 §4.1–4.2). Gồm cả đơn giữ
 * một phần hàng, phần còn lại về kho (`PARTIALLY_RETURNED`, WF-05 BE-35).
 */
const DELIVERED_STATES: ReadonlySet<string> = new Set([
  "DELIVERED",
  "PARTIALLY_DELIVERED",
  "PARTIALLY_RETURNED",
]);

const RECEIVED_SHIPMENTS: ReadonlySet<string> = new Set(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS"]);

/** Goods of the order are with the customer, all of a delivery or most of it: an invoice is due for them. */
export const hasBeenDelivered = ({
  deliveryState,
  shipments,
}: Pick<Order, "deliveryState" | "shipments">): boolean =>
  DELIVERED_STATES.has(deliveryState ?? "") ||
  (shipments ?? []).some(({ status }) => RECEIVED_SHIPMENTS.has(status));

/**
 * What the invoices card says while it lists no invoice (owner 04/12: a short label, no notes):
 * "Đang phát hành" once a delivery succeeded (its VAT invoice is issued that day, kltn-docs 21
 * §4.1–4.2), else "Chưa có hóa đơn".
 */
export const invoiceEmptyLabel = (order: Pick<Order, "deliveryState" | "shipments">): string =>
  hasBeenDelivered(order) ? ORDER_INVOICES_LABELS.issuing : ORDER_INVOICES_LABELS.none;

export interface PaymentSummary {
  /** The sums shown, in order: Tổng theo hợp đồng / Đã thanh toán / Còn phải thanh toán, or fewer. */
  rows: readonly ("total" | "paid" | "outstanding")[];
  /** What was not paid of it is called off. */
  cancelled: boolean;
}

/**
 * Which sums the payment card shows. The BE counts the installments not cancelled: of a CANCELLED order their total is
 * that of no contract any more, and would stand against the order's own on the slip beside it. So only what the
 * customer paid is shown, and what they still owe, which is a cancellation fee. No sum repeats the one installment
 * under it that is all of it.
 */
export function paymentSummary(
  order: Pick<Order, "status">,
  plan: Pick<OrderInstallments, "outstanding" | "paid" | "installments">,
): PaymentSummary {
  const live = plan.installments.filter(({ status }) => status !== "CANCELLED");
  if (order.status !== "CANCELLED") {
    const whole = live.length === 1 && plan.paid <= 0;
    return { rows: whole ? [] : ["total", "paid", "outstanding"], cancelled: false };
  }
  const said = plan.installments.some(({ paidAmount }) => paidAmount === plan.paid);
  return {
    rows: [
      ...(plan.paid > 0 && !said ? (["paid"] as const) : []),
      ...(plan.outstanding > 0 ? (["outstanding"] as const) : []),
    ],
    cancelled: true,
  };
}

/** An installment that can be paid now: owing, and due or overdue (a NOT_DUE one may wait). */
const isDueNow = (installment: Installment) =>
  isPayable(installment) &&
  (installment.overdue || installment.status === "DUE" || installment.status === "PARTIALLY_PAID");

/**
 * The installment the customer should pay next (SF-UX-29): the earliest due-now one, overdue first,
 * then by its number. Null when nothing is due now.
 */
export function nextPayable(
  plan: Pick<OrderInstallments, "installments"> | undefined,
): Installment | null {
  const due = (plan?.installments ?? []).filter(isDueNow);
  due.sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.seq - b.seq);
  return due[0] ?? null;
}

/** A journey milestone the customer may see: everything but the trip's own RETURNED (kltn-docs 17 BR-27). */
export type CustomerVehicleMilestone = VehicleMilestone & {
  milestone: Exclude<VehicleMilestone["milestone"], "RETURNED">;
};

/** The vehicle's milestones in the BE's order (oldest first), without RETURNED ("Về kho" is not the customer's business). */
export function customerMilestones(
  vehicle: Pick<OrderVehicle, "milestones">,
): CustomerVehicleMilestone[] {
  return (vehicle.milestones ?? []).filter(
    (m): m is CustomerVehicleMilestone => m.milestone !== "RETURNED",
  );
}
