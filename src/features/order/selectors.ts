import { ORDER_INVOICES_LABELS } from "@/constants/order-invoices";
import { goodsName } from "@/lib/domain/goods-name";
import { formatNumber } from "@/lib/format";
import { isPayable, type Installment, type OrderInstallments } from "@/lib/installments";

import type { Order, OrderCard, OrderTimelineEntry, OrderVehicle, VehicleMilestone } from "./types";

/**
 * What a list row says the order holds: "<first item>" or "<first item> và N sản phẩm khác"
 * (BE `firstItemName`, already named as the customer knows it: design, else "product (variant)", else
 * the SKU code; UI/UX 27/11 sf-06); the line count alone when the BE sends none.
 * A "mặt hàng"/"sản phẩm" is an order line (one SKU), as on the detail.
 */
export function orderItemsSummary(order: Pick<OrderCard, "firstItemName" | "lineCount">): string {
  const first = order.firstItemName?.trim();
  if (!first) return `${formatNumber(order.lineCount)} mặt hàng`;
  const others = order.lineCount - 1;
  return others > 0 ? `${first} và ${formatNumber(others)} sản phẩm khác` : first;
}

/** The name a line leads with (UX round 3, K8): shared with quotes, `lib/domain/goods-name`. */
export const orderLineName = goodsName;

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
 * Đã có lần giao thành công: hoá đơn của nó đang được phát hành (docs 21 §4.1–4.2). Gồm cả đơn giữ
 * một phần hàng, phần còn lại về kho (`PARTIALLY_RETURNED`, WF-05 BE-35).
 */
const DELIVERED_STATES: ReadonlySet<string> = new Set([
  "DELIVERED",
  "PARTIALLY_DELIVERED",
  "PARTIALLY_RETURNED",
]);

/**
 * What the invoices card says while it lists no invoice (owner 04/12: a short label, no notes):
 * "Đang phát hành" once a delivery succeeded (its VAT invoice is issued that day, kltn-docs 21
 * §4.1–4.2), else "Chưa có hoá đơn".
 */
export function invoiceEmptyLabel(order: Pick<Order, "deliveryState" | "shipments">): string {
  const delivered =
    DELIVERED_STATES.has(order.deliveryState ?? "") ||
    (order.shipments ?? []).some((shipment) => shipment.status === "DELIVERED");
  return delivered ? ORDER_INVOICES_LABELS.issuing : ORDER_INVOICES_LABELS.none;
}

export interface PaymentSummary {
  /** The sums shown, in order: Tổng theo hợp đồng / Đã thanh toán / Còn phải thanh toán, or fewer. */
  rows: readonly ("total" | "paid" | "outstanding")[];
  /** A cancelled order whose installments are all cancelled: what was paid is what the refund is about. */
  cancelledAndSettled: boolean;
}

/**
 * Which sums the payment card shows. When the order is CANCELLED and every installment is cancelled
 * (the BE then sends no `paymentStatus`) the contract total and the amount still due are both 0 and
 * mean nothing: only what the customer paid is shown, beside the refund. A cancellation fee still
 * owed keeps "Còn phải thanh toán" (`outstanding > 0`, or an order whose payment status is known).
 */
export function paymentSummary(
  order: Pick<Order, "status">,
  plan: Pick<OrderInstallments, "paymentStatus" | "outstanding" | "paid">,
): PaymentSummary {
  const allCancelled = order.status === "CANCELLED" && plan.paymentStatus == null;
  if (!allCancelled) return { rows: ["total", "paid", "outstanding"], cancelledAndSettled: false };
  return {
    rows: [
      ...(plan.paid > 0 ? (["paid"] as const) : []),
      ...(plan.outstanding > 0 ? (["outstanding"] as const) : []),
    ],
    cancelledAndSettled: true,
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

/**
 * Whether the contract's first installment is paid, for the stepper (SF-UX-30); null while no
 * installment is known (no contract signed yet, or not loaded). A cancelled one does not count.
 */
export function firstInstallmentPaid(
  plan: Pick<OrderInstallments, "installments"> | undefined,
): boolean | null {
  const first = [...(plan?.installments ?? [])]
    .filter((installment) => installment.status !== "CANCELLED")
    .sort((a, b) => a.seq - b.seq)[0];
  return first ? first.status === "PAID" : null;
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

/**
 * Whether "Đã tới nơi" must name its shipment: only when the order travels as several shipments (on one vehicle or across
 * several) — with a single shipment the code would only add noise.
 */
export function orderHasSeveralShipments(vehicles: readonly OrderVehicle[]): boolean {
  const codes = new Set<string>();
  for (const vehicle of vehicles) {
    for (const shipment of vehicle.shipments ?? []) codes.add(shipment.shipmentCode);
    for (const m of vehicle.milestones ?? []) if (m.shipmentCode) codes.add(m.shipmentCode);
  }
  return codes.size > 1;
}
