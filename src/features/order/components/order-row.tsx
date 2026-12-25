"use client";

import { STORE_ROUTES } from "@/constants";
import { DealRow } from "@/components/storefront/desk/deal-row";
import { useSeen } from "@/hooks/use-seen";
import { daysUntil, formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { deliveryAskState, useOrderFace, type DeliveryAsk } from "@/lib/orders/face";

import { ORDER_DISPLAY_META, displayGroup } from "../lifecycle";
import { cardSteps } from "../order-steps";
import { orderItemsSummary } from "../selectors";

import type { OrderCard } from "../types";
import type { ReactNode } from "react";

/** Signed by the customer, not yet by the company: the one stretch of an order its state does not tell. */
const awaitsCompany = (order: OrderCard) => order.contractStatus === "CUSTOMER_SIGNED";

function waitsOnCustomer(order: OrderCard): boolean {
  const group = displayGroup(order);
  return group === "AWAITING_PAYMENT" || (group === "AWAITING_CONTRACT" && !awaitsCompany(order));
}

/** The next payment: by when, or how long its day has passed. A sum that is all of the order stands beside it already. */
function dueText({ nextDueDate, nextDueAmount, currency, total }: OrderCard, now: Date): ReactNode {
  if (!nextDueDate) return null;
  const amount =
    nextDueAmount == null || nextDueAmount === total ? null : formatMoney(nextDueAmount, currency);
  const left = daysUntil(nextDueDate, now);
  if (left >= 0) return `Đợt tới${amount ? ` ${amount},` : ""} hạn ${formatDate(nextDueDate)}`;
  return (
    <strong className="text-danger-ink font-semibold">
      {amount ? `${amount} quá hạn` : "Quá hạn"} {formatNumber(-left)} ngày
    </strong>
  );
}

function noteOf(order: OrderCard, ask: DeliveryAsk | null | undefined, now: Date): ReactNode {
  if (ask) return ask.by ? `Trả lời chậm nhất ${formatDate(ask.by)}` : "Chờ Quý khách trả lời";
  return dueText(order, now) ?? (awaitsCompany(order) ? "Quý khách đã ký, chờ công ty ký" : null);
}

/** What the order says of itself. Goods brought back leave it "on its way" (BE: SHIPPED), so its delivery speaks first. */
function stateOf(order: OrderCard, ask: DeliveryAsk | null | undefined): string {
  if (ask) return deliveryAskState(ask);
  return order.deliveryState === "DELIVERY_FAILED"
    ? deliveryAskState({ failed: true, missing: 0 })
    : ORDER_DISPLAY_META[displayGroup(order)].label;
}

/** One order of the list. Its picture comes from the order itself, once the row is near the window. */
export function OrderRow({ order, now = new Date() }: { order: OrderCard; now?: Date }) {
  const [ref, seen] = useSeen<HTMLElement>();
  const face = useOrderFace(order.orderId, seen);
  const ask = face.data?.delivery;
  const paid = order.installmentsPaid != null && (order.installmentsTotal ?? 0) > 0;
  return (
    <DealRow
      ref={ref}
      href={STORE_ROUTES.account.orders.detail(order.orderId)}
      label={`Xem đơn ${order.orderNumber}`}
      picture={{
        said: [order.firstItemName, ...(face.data?.said ?? [])],
        src: face.data?.src,
        pending: face.isPending,
      }}
      title={orderItemsSummary(order)}
      meta={
        <>
          {order.orderNumber} · {formatDate(order.placedAt)}
        </>
      }
      steps={displayGroup(order) === "CANCELLED" ? undefined : cardSteps(order)}
      state={stateOf(order, ask)}
      waiting={Boolean(ask) || waitsOnCustomer(order)}
      note={noteOf(order, ask, now)}
      amount={formatMoney(order.total, order.currency)}
      settled={paid ? `Đã trả ${order.installmentsPaid}/${order.installmentsTotal} đợt` : null}
    />
  );
}
