"use client";

import { STORE_ROUTES } from "@/constants";
import { DealRow } from "@/components/storefront/desk/deal-row";
import { useSeen } from "@/hooks/use-seen";
import { daysUntil, formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { useOrderFace, type DeliveryAsk } from "@/lib/orders/face";

import { DELIVERY_STATE_LABEL } from "../labels";
import { ORDER_DISPLAY_META, displayGroup } from "../lifecycle";
import { cardPlace } from "../order-steps";
import { orderItemsSummary } from "../selectors";

import type { OrderCard } from "../types";
import type { ReactNode } from "react";

/** Signed by the customer, not yet by the company: the one stretch of an order its state does not tell. */
const awaitsCompany = (order: OrderCard) => order.contractStatus === "CUSTOMER_SIGNED";

function waitsOnCustomer(order: OrderCard): boolean {
  const group = displayGroup(order);
  return group === "AWAITING_PAYMENT" || (group === "AWAITING_CONTRACT" && !awaitsCompany(order));
}

/**
 * The next payment: by when, or how long its day has passed. A sum that is all of the order stands beside it already.
 * One that is due without a day is paid before delivery (15 BR-08): until then the goods stay in the warehouse, while
 * the state beside it says that they are being prepared.
 */
function dueText(order: OrderCard, now: Date): ReactNode {
  const { nextDueDate, nextDueAmount, currency, total } = order;
  if (!nextDueDate && !nextDueAmount) return null;
  const amount =
    nextDueAmount == null || nextDueAmount === total ? null : formatMoney(nextDueAmount, currency);
  const next = `Đợt tới${amount ? ` ${amount},` : ""}`;
  if (!nextDueDate) {
    // Goods that were let go before they were paid for wait for nothing any more.
    if (displayGroup(order) !== "PREPARING") return `${next} đã đến hạn`;
    return (
      <strong className="text-warning-ink font-semibold">
        Cần trả {amount ? `${amount} ` : ""}để giao hàng
      </strong>
    );
  }
  const left = daysUntil(nextDueDate, now);
  if (left >= 0) return `${next} hạn ${formatDate(nextDueDate)}`;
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

/** One order of the list. Its picture comes from the order itself, once the row is near the window. */
export function OrderRow({ order, now = new Date() }: { order: OrderCard; now?: Date }) {
  const [ref, seen] = useSeen<HTMLElement>();
  const face = useOrderFace(order.orderId, seen);
  const ask = face.data?.delivery;
  // A delivery that is not settled speaks before the order, which goods brought back leave "on its way" (BE: SHIPPED).
  const open =
    face.data?.unsettled ??
    (order.deliveryState === "DELIVERY_FAILED" ? DELIVERY_STATE_LABEL.DELIVERY_FAILED : null);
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
      place={cardPlace(order, Boolean(open))}
      state={open ?? ORDER_DISPLAY_META[displayGroup(order)].label}
      waiting={Boolean(ask) || waitsOnCustomer(order)}
      note={noteOf(order, ask, now)}
      amount={formatMoney(order.total, order.currency)}
      settled={paid ? `Đã trả ${order.installmentsPaid}/${order.installmentsTotal} đợt` : null}
    />
  );
}
