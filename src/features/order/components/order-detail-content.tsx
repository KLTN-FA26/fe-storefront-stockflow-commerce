"use client";

import { Tabs } from "radix-ui";
import { useRef } from "react";

import { STORE_ROUTES } from "@/constants";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { DocketTabs } from "@/components/storefront/desk/docket";
import { cn } from "@/lib/cn";
import { bringIntoView } from "@/lib/bring-into-view";
import type { DealStepId } from "@/lib/domain/deal-steps";
import { canChoosePayable } from "@/lib/refunds/payables";
import { returnEligibility } from "@/lib/returns";

import { useMyDeliverySchedule } from "../contract-queries";
import { deliveriesOf } from "../deliveries";
import { deliveryName, openDelivery } from "../delivery-words";
import { orderNextStep } from "../next-step";
import { claimsOf, returnToSend } from "../order-claims";
import { orderStanding } from "../order-standing";
import { openingSheet, orderSheets } from "../order-steps";
import { refundWords } from "../refund-words";
import { nextPayable } from "../selectors";
import { mayHaveShortfallCards, useMyShortfallCards } from "../shortfall-queries";

import { OrderActionBanner } from "./order-action-banner";
import { OrderAmendmentCard } from "./order-amendment-card";
import { OrderCancellationCard } from "./order-cancellation-card";
import { deliveredAtOf } from "./order-completion-hint";
import { OrderContractCard } from "./order-contract-card";
import { OrderCover } from "./order-cover";
import { OrderDetailCancellation } from "./order-detail-cancellation";
import { OrderHelpCard } from "./order-help-card";
import { OrderInvoicesCard } from "./order-invoices-card";
import { OrderPaymentCard } from "./order-payment-card";
import { payableAnchor } from "./order-payables";
import { OrderProduction } from "./order-production-card";
import { OrderQuoteCard } from "./order-quote-card";
import { OrderRefundCard } from "./order-refund-card";
import { OrderShippingSheet } from "./order-shipping-sheet";
import { OrderSlip } from "./order-slip";
import { OrderStaleNotice } from "./order-states";
import { OrderTimelineCard } from "./order-timeline-card";
import { useOrderDetailScreen } from "./use-order-detail-screen";

import type { Order } from "../types";

const paper = "space-y-8 focus-visible:rounded-[var(--r-sm)] focus-visible:outline-offset-8";

/**
 * One order as the folder of its papers: the cover with its goods, then the quote, the contract, the payments, the
 * printing, the delivery and the invoices as the sheets of one pocket, in the order the work goes. The sheet the order
 * stands at is the one that lies open; the slip with the goods and the total stays beside each of them.
 */
export function OrderDetailContent({
  state,
  order,
}: {
  state: ReturnType<typeof useOrderDetailScreen>;
  order: Order;
}) {
  const { setDialog, opened, setOpened, tab, setTab, isFetching, error, refetch } = state;
  const {
    installments,
    contract,
    refund,
    returns,
    cancel,
    known,
    mayCancel,
    mayReturn,
    returnWindow,
  } = state;
  const returnHref =
    mayReturn &&
    returnEligibility(
      { status: order.status, shipments: order.shipments, deliveredAt: deliveredAtOf(order) },
      returnWindow.days,
    ).kind !== "closed"
      ? STORE_ROUTES.account.orders.newReturn(order.orderId)
      : null;
  const invoices = state.canReadInvoices ? state.invoices.data : undefined;
  const schedule = useMyDeliverySchedule(order.orderId, Boolean(contract.data));
  const shortfallCards = useMyShortfallCards(order.orderId, mayHaveShortfallCards(order));
  const deliveries = deliveriesOf(order, [], shortfallCards.data);
  const unsettled = openDelivery(deliveries);
  const sheets = orderSheets(order, {
    contract: contract.data,
    installments: installments.data,
    invoices,
    delivery: deliveryName(deliveries[0]),
    open: unsettled,
    refund: refund.data,
  });
  const step = orderNextStep(order, contract.data, {
    payable: nextPayable(installments.data),
    delivery: unsettled?.ask,
    sendBack: returnToSend(returns ?? [], order),
    payableId: refund.data?.payables?.find((one) => canChoosePayable(one) && !one.choice)
      ?.payableId,
  });
  const open: DealStepId = tab === "overview" || tab === "history" ? openingSheet(order) : tab;
  const papers = useRef<HTMLDivElement>(null);
  // The cover's button leads to a sheet that may lie open already: the page then moves down to it.
  const openSheet = (id: DealStepId) => {
    void setTab(id);
    bringIntoView(papers.current);
  };
  // To one thing on the payments' sheet, which is drawn first where another one lies open.
  const showPayment = (id: string) => {
    void setTab("payments");
    requestAnimationFrame(() => {
      const row = document.getElementById(id);
      bringIntoView(row);
      row?.focus({ preventScroll: true });
    });
  };
  const pay = (installmentId: string) => {
    setOpened((current) => new Set([...(current ?? []), installmentId]));
    showPayment(`installment-${installmentId}`);
  };

  return (
    <div data-full="">
      <OrderCover
        order={order}
        standing={orderStanding(order, {
          contract: contract.data,
          step,
          delivery: unsettled,
          money: refundWords(refund.data)?.says,
        })}
        returnHref={returnHref}
        writes={step?.kind === "answer" || step?.kind === "extend"}
        next={
          step ? (
            <OrderActionBanner
              step={step}
              orderId={order.orderId}
              onContract={() => openSheet("contract")}
              onShipping={() => openSheet("shipping")}
              onPay={pay}
              onChoose={(payableId) => showPayment(payableAnchor(payableId))}
            />
          ) : null
        }
      />
      <Tabs.Root value={open} onValueChange={(value) => void setTab(value as DealStepId)}>
        <DocketTabs ref={papers} sheets={sheets} />
        <div
          className={cn(
            deskColumn,
            "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
          )}
        >
          <div className="min-w-0 space-y-8">
            {error ? (
              <OrderStaleNotice
                error={error}
                onRetry={() => void refetch()}
                retrying={isFetching}
              />
            ) : null}
            <Tabs.Content value="quote" className={paper}>
              <OrderQuoteCard order={order} />
            </Tabs.Content>
            <Tabs.Content value="contract" className={paper}>
              <OrderContractCard
                quoteNumber={order.sourceQuoteNumber}
                orderId={order.orderId}
                orderStatus={order.status}
                openSupplement={order.openSupplement ?? null}
              />
              <OrderAmendmentCard
                amendments={order.amendments}
                contract={contract.data}
                currency={order.currency}
              />
            </Tabs.Content>
            <Tabs.Content value="payments" className={paper}>
              {refund.data ? <OrderRefundCard order={order} leads /> : null}
              <OrderPaymentCard
                order={order}
                opened={opened}
                onOpenedChange={setOpened}
                invoiceHref={invoices?.[0] ? "?tab=invoices" : undefined}
                plan={contract.data?.status === "SENT" ? contract.data.paymentPlan : undefined}
              />
              {/* P8 (15 §5.2): phần thanh toán của đơn gồm cả thông tin hoàn và lựa chọn hoàn / khoản trừ. */}
              {refund.data ? null : <OrderRefundCard order={order} />}
            </Tabs.Content>
            <Tabs.Content value="production" className={paper}>
              <OrderProduction order={order} />
            </Tabs.Content>
            <Tabs.Content value="shipping" className={paper}>
              <OrderShippingSheet
                order={order}
                contract={contract.data}
                schedule={schedule.data}
                installments={installments.data?.installments}
                cards={shortfallCards.data}
                claims={mayReturn ? claimsOf(order, returns ?? [], returnWindow.days) : undefined}
              />
            </Tabs.Content>
            <Tabs.Content value="invoices" className={paper}>
              <OrderInvoicesCard order={order} buyer={contract.data?.buyer} />
            </Tabs.Content>
          </div>
          <aside className="min-w-0 space-y-8 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
            <OrderSlip order={order} withGoods={open !== "quote"} />
            {order.cancellationRequest && order.cancellationRequest.status !== "PENDING" ? (
              <OrderCancellationCard
                request={order.cancellationRequest}
                leftAt={deliveries.at(-1)?.leftAt}
              />
            ) : null}
            <OrderHelpCard
              order={order}
              onCancel={(mode) => {
                cancel.reset();
                setDialog(mode);
              }}
              mayCancel={mayCancel}
              returnable={returnHref !== null}
              requestPending={
                order.cancellationRequest
                  ? order.cancellationRequest.status === "PENDING"
                  : known.data !== undefined
              }
              windowDays={returnWindow.days}
            />
            <OrderTimelineCard order={order} open={tab === "history"} />
          </aside>
        </div>
      </Tabs.Root>
      <OrderDetailCancellation state={state} order={order} />
    </div>
  );
}
