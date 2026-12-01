"use client";

import { useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { formatDateTime } from "@/lib/format/date";
import { useMyOrderInstallments } from "@/lib/installments";
import { returnEligibility } from "@/lib/returns";

import { useMyOrderContract, useReturnWindowDays } from "../contract-queries";
import { describeCancelError, isNotFound } from "../errors";
import { displayGroup, isOrderTerminal, orderProgress, type OrderDisplayGroup } from "../lifecycle";
import { useLivePayment } from "../live-payment";
import { useCancelMyOrder } from "../mutations";
import { useKnownCancellationRequest, useOrder, useShortageCard } from "../queries";
import { isValidOrderId } from "../schemas";
import { RETURN_CREATE_PERMISSION } from "../return-form";
import { firstInstallmentPaid, nextPayable } from "../selectors";
import { CancellationDialog } from "./cancellation-dialog";
import { OrderCancellationCard } from "./order-cancellation-card";
import { CopyOrderNumber } from "./copy-order-number";
import { OrderDeliveryCard, OrderLinesCard, OrderTotalCard } from "./order-detail-sections";
import { OrderHelpCard } from "./order-help-card";
import { OrderReorder } from "./order-reorder";
import { OrderCompletionHint, deliveredAtOf } from "./order-completion-hint";
import { OrderContractCard } from "./order-contract-card";
import { installmentRowId } from "./order-installment-row";
import { OrderInvoicesCard } from "./order-invoices-card";
import { OrderNextStep } from "./order-next-step";
import { OrderPaymentCard } from "./order-payment-card";
import { OrderRefundCard } from "./order-refund-card";
import { OrderReturnsCard } from "./order-returns-card";
import { OrderVehiclesCard } from "./order-vehicles-card";
import { OrderTimelineCard } from "./order-timeline-card";
import {
  OrderDetailSkeleton,
  OrderLoadError,
  OrderStaleNotice,
  OrderWaitingNotice,
} from "./order-states";
import { OrderShortageCard } from "./order-shortage-card";
import { OrderStatusHero } from "./order-status-hero";
import type { Order } from "../types";

/** From the Shipped step on the goods are on vehicles (17 §4.9): before it there is nothing to track, so nothing is asked. */
const TRACKED_GROUPS: ReadonlySet<OrderDisplayGroup> = new Set([
  "SHIPPING",
  "DELIVERED",
  "RETURN_REQUESTED",
  "COMPLETED",
  "RETURNED",
  "PARTIALLY_RETURNED",
  "CLOSED",
]);

/**
 * A delivery batch already handed over (17 BR-27, 09 §4.2 step 8): the BE reports the order as in transit even while
 * a multi-batch order is still "Đang chuẩn bị hàng", so the vehicle card shows then too. It hides itself when empty.
 */
function hasGoodsOnTheRoad(order: Pick<Order, "deliveryState">): boolean {
  return Boolean(order.deliveryState) && order.deliveryState !== "NOT_SHIPPED";
}

function BackToOrders() {
  return (
    <Link
      href={STORE_ROUTES.account.orders.list}
      className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
    >
      <ChevronLeft aria-hidden className="mr-1 size-4" />
      Đơn hàng của tôi
    </Link>
  );
}

export function OrderDetailScreen({ orderId: rawOrderId }: { orderId: string }) {
  // The BE serialises UUIDs lower-case; keying the query on the same spelling keeps the
  // post-cancel invalidation (keyed by order.orderId) hitting this query for a pasted upper-case URL.
  const orderId = rawOrderId.toLowerCase();
  const [dialog, setDialog] = useState<"cancel" | "request" | null>(null);
  // Installments whose transfer details are open; null = the payment card's default (due now).
  const [opened, setOpened] = useState<ReadonlySet<string> | null>(null);
  const desktop = useMediaQuery("(min-width: 64rem)");
  const { data: order, isPending, isPaused, isFetching, error, refetch } = useOrder(orderId);
  // Shared with the payment and contract cards (same query keys): one request each.
  const installments = useMyOrderInstallments(orderId, isValidOrderId(orderId));
  const contract = useMyOrderContract(orderId);
  // Shared with the shortage block (same query key): one request.
  const shortage = useShortageCard(orderId);
  const cancel = useCancelMyOrder();
  const known = useKnownCancellationRequest(orderId);
  const mayCancel = useHasPermission("sales-orders:UPDATE");
  const mayReturn = useHasPermission(RETURN_CREATE_PERMISSION);
  const returnWindow = useReturnWindowDays(orderId);
  // A transfer just made is recorded by the bank feed in seconds: while money is due, the page asks
  // again so the order moves on without a reload, and says when the money arrived.
  useLivePayment(
    orderId,
    isValidOrderId(orderId) &&
      (nextPayable(installments.data) !== null || order?.status === "PENDING_PAYMENT"),
    installments.data?.installments,
  );

  // Not a UUID: the BE would answer 400 UNSUPPORTED_PARAMETER, and to the customer it is simply an
  // order that does not exist. The query is disabled for it, so nothing is sent.
  if (!isValidOrderId(orderId)) notFound();
  // isPending, not isLoading: a paused fetch (offline, hidden tab) has neither data nor error yet.
  if (isPending) {
    return (
      <div className="space-y-6">
        {isPaused && <OrderWaitingNotice />}
        <OrderDetailSkeleton />
      </div>
    );
  }
  // Another customer's order or a missing one: the BE answers 404 NOT_FOUND for both.
  if (isNotFound(error)) notFound();
  if (!order) {
    return (
      <OrderLoadError
        title="Không tải được đơn hàng"
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  const group = displayGroup(order);
  const payable = nextPayable(installments.data);
  // On a phone the aside stacks under everything: while money is due, its card comes right after the
  // status hero instead (SF-UX-29). Moved in the DOM, not with CSS order, so the reading and focus
  // order match what is seen.
  const paymentFirst = !desktop && payable !== null && !isOrderTerminal(order.status);
  const payment = <OrderPaymentCard order={order} opened={opened} onOpenedChange={setOpened} />;
  const pay = (installmentId: string) => {
    setOpened((current) => new Set([...(current ?? []), installmentId]));
    // After the row has opened: bring it into view and give it focus for keyboard users.
    requestAnimationFrame(() => {
      const row = document.getElementById(installmentRowId(installmentId));
      row?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      row?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="space-y-5">
      <div className="border-border-default border-b pb-3.5">
        <BackToOrders />
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-ink-primary text-xl font-bold sm:text-2xl">
              Chi tiết đơn hàng
            </h1>
            {/* Two items, not one run of text: on a phone "Đặt lúc …" takes its own line, so no "·" is left starting a
                line; from sm up they share one line with the dot between them. */}
            <div className="text-ink-secondary mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm">
              <span className="inline-flex items-center gap-x-1">
                <span>
                  Mã đơn{" "}
                  <span className="text-ink-primary font-mono font-semibold tabular-nums">
                    {order.orderNumber}
                  </span>
                </span>
                <CopyOrderNumber orderNumber={order.orderNumber} />
              </span>
              <span className="basis-full sm:basis-auto">
                <span aria-hidden="true" className="hidden sm:inline">
                  ·{" "}
                </span>
                Đặt lúc {formatDateTime(order.placedAt)}
              </span>
            </div>
          </div>
          <OrderReorder order={order} />
        </div>
      </div>

      {error ? (
        <OrderStaleNotice error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <OrderStatusHero
            group={group}
            holdReason={order.holdReasonPublic}
            progress={orderProgress(group, firstInstallmentPaid(installments.data))}
            action={
              <OrderNextStep
                group={group}
                contract={contract.data}
                payable={payable}
                onPay={pay}
                shortage={shortage.data}
              />
            }
          />
          <OrderShortageCard orderId={order.orderId} />
          {/* Right under the step: who carries the goods, the waybill and plate (17 BR-27), without scrolling to the rail. */}
          {TRACKED_GROUPS.has(group) || hasGoodsOnTheRoad(order) ? (
            <OrderVehiclesCard orderId={order.orderId} />
          ) : null}
          {paymentFirst ? payment : null}
          <OrderCompletionHint order={order} windowDays={returnWindow.days} />
          <OrderLinesCard order={order} />
          <OrderContractCard orderId={order.orderId} orderStatus={order.status} />
          <OrderTimelineCard order={order} />
        </div>
        <div className="space-y-5 lg:sticky lg:top-[var(--sticky-top)] lg:-mx-1 lg:max-h-[calc(100dvh-var(--sticky-top)-1rem)] lg:self-start lg:overflow-y-auto lg:px-1">
          <OrderTotalCard order={order} />
          {paymentFirst ? null : payment}
          <OrderInvoicesCard order={order} />
          <OrderRefundCard order={order} />
          <OrderReturnsCard order={order} />
          <OrderDeliveryCard order={order} contractNumber={contract.data?.contractNumber} />
          {order.cancellationRequest && order.cancellationRequest.status !== "PENDING" ? (
            <OrderCancellationCard request={order.cancellationRequest} />
          ) : null}
          <OrderHelpCard
            order={order}
            onCancel={(mode) => {
              cancel.reset();
              setDialog(mode);
            }}
            mayCancel={mayCancel}
            returnHref={
              // Also when Sales must open it (several deliveries, no id): the page says so.
              mayReturn &&
              returnEligibility(
                {
                  status: order.status,
                  shipments: order.shipments,
                  deliveredAt: deliveredAtOf(order),
                },
                returnWindow.days,
              ).kind !== "closed"
                ? STORE_ROUTES.account.orders.newReturn(order.orderId)
                : null
            }
            requestPending={
              order.cancellationRequest
                ? order.cancellationRequest.status === "PENDING"
                : known.data !== undefined
            }
            windowDays={returnWindow.days}
            deliveredAt={deliveredAtOf(order)}
          />
        </div>
      </div>

      <CancellationDialog
        mode={dialog}
        orderStatus={order.status}
        holdReason={order.holdReasonPublic}
        onOpenChange={(open) => !open && setDialog(null)}
        pending={cancel.isPending}
        error={cancel.error ? describeCancelError(cancel.error) : undefined}
        onSubmit={(values) =>
          cancel.mutate(
            { orderId: order.orderId, reasonCode: values.reasonCode, note: values.note },
            {
              onSuccess: () => setDialog(null),
              // Already asked: the page now shows the request as waiting, so the dialog is done.
              onError: (error) => {
                if (error.code === "ORDER_CANCELLATION_REQUEST_PENDING") setDialog(null);
              },
            },
          )
        }
      />
    </div>
  );
}
