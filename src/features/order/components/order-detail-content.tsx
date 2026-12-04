"use client";

import { STORE_ROUTES } from "@/constants";

import { returnEligibility } from "@/lib/returns";

import { contractWaitingText } from "../contract-signing-rules";
import { displayGroup, isOrderTerminal, orderProgress } from "../lifecycle";
import { TRACKED_GROUPS, hasGoodsOnTheRoad } from "../order-tracking-rules";
import { firstInstallmentPaid, nextPayable } from "../selectors";

import { OrderAmendmentCard } from "./order-amendment-card";
import { OrderCancellationCard } from "./order-cancellation-card";
import { OrderCompletionHint, deliveredAtOf } from "./order-completion-hint";
import { OrderContractCard } from "./order-contract-card";
import { OrderDetailCancellation } from "./order-detail-cancellation";
import { OrderDetailHeader } from "./order-detail-header";
import { OrderDeliveryCard, OrderLinesCard, OrderTotalCard } from "./order-detail-sections";
import { OrderHelpCard } from "./order-help-card";
import { installmentRowId } from "./order-installment-row";
import { OrderInvoicesCard } from "./order-invoices-card";
import { OrderNextStep } from "./order-next-step";
import { OrderPaymentCard } from "./order-payment-card";
import { OrderRefundCard } from "./order-refund-card";
import { OrderReturnsCard } from "./order-returns-card";
import { OrderStaleNotice } from "./order-states";
import { OrderStatusHero } from "./order-status-hero";
import { OrderTimelineCard } from "./order-timeline-card";
import { OrderVehiclesCard } from "./order-vehicles-card";
import { useOrderDetailScreen } from "./use-order-detail-screen";

import type { Order } from "../types";

export function OrderDetailContent({
  state,
  order,
}: {
  state: ReturnType<typeof useOrderDetailScreen>;
  order: Order;
}) {
  const {
    setDialog,
    opened,
    setOpened,
    desktop,
    isFetching,
    error,
    refetch,
    installments,
    contract,
    cancel,
    known,
    mayCancel,
    mayReturn,
    returnWindow,
  } = state;
  const group = displayGroup(order);
  const returnHref =
    mayReturn &&
    returnEligibility(
      { status: order.status, shipments: order.shipments, deliveredAt: deliveredAtOf(order) },
      returnWindow.days,
    ).kind !== "closed"
      ? STORE_ROUTES.account.orders.newReturn(order.orderId)
      : null;
  const payable = nextPayable(installments.data);
  const paymentFirst = !desktop && payable !== null && !isOrderTerminal(order.status);
  const payment = <OrderPaymentCard order={order} opened={opened} onOpenedChange={setOpened} />;
  const pay = (installmentId: string) => {
    setOpened((current) => new Set([...(current ?? []), installmentId]));
    requestAnimationFrame(() => {
      const row = document.getElementById(installmentRowId(installmentId));
      row?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      row?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="space-y-5">
      <OrderDetailHeader order={order} returnHref={returnHref} />

      {error ? (
        <OrderStaleNotice error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <OrderStatusHero
            waitingHint={contractWaitingText(contract.data, order.sourceQuoteNumber)}
            group={group}
            holdReason={order.holdReasonPublic}
            progress={orderProgress(group, firstInstallmentPaid(installments.data))}
            action={
              <OrderNextStep group={group} contract={contract.data} payable={payable} onPay={pay} />
            }
          />
          {TRACKED_GROUPS.has(group) || hasGoodsOnTheRoad(order) ? (
            <OrderVehiclesCard orderId={order.orderId} />
          ) : null}
          {paymentFirst ? payment : null}
          <OrderCompletionHint order={order} windowDays={returnWindow.days} />
          <OrderLinesCard order={order} />
          <OrderAmendmentCard
            amendments={order.amendments}
            contract={contract.data}
            currency={order.currency}
          />
          <OrderContractCard
            quoteNumber={order.sourceQuoteNumber}
            orderId={order.orderId}
            orderStatus={order.status}
            openSupplement={order.openSupplement ?? null}
          />
          <OrderTimelineCard order={order} />
        </div>
        {/*
          The column flows with the page, so both tops stay aligned; only the total sticks. On desktop the
          account column is the scroller and sticky offsets start inside its lg:py-8, so -top-8 docks the
          total at the column's top edge with no strip of scrolling cards above it.
        */}
        <div className="space-y-5 lg:self-stretch">
          <div className="lg:sticky lg:-top-8 lg:z-10 lg:rounded-[var(--r-lg)] lg:shadow-[var(--sh-sm)]">
            <OrderTotalCard order={order} />
          </div>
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
            returnHref={returnHref}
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

      <OrderDetailCancellation state={state} order={order} />
    </div>
  );
}
