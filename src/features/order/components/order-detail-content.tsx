"use client";

import { STORE_ROUTES } from "@/constants";
import { DocumentChain } from "@/components/storefront/document-chain";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { CONTRACT_STATUS, statusMetaOf } from "@/lib/domain/status-map";
import { invoiceNumberText } from "@/lib/einvoices";

import { returnEligibility } from "@/lib/returns";

import { contractWaitingText } from "../contract-signing-rules";
import { displayGroup, orderProgress } from "../lifecycle";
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
import { OrderInvoicesCard } from "./order-invoices-card";
import { OrderActionBanner } from "./order-action-banner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ContractDeliverySchedule } from "./order-contract-schedule";
import { useMyDeliverySchedule } from "../contract-queries";
import { batchExceptionsOf } from "../batch-exceptions";
import { useMyShortfallCards } from "../shortfall-queries";
import { OrderPaymentCard } from "./order-payment-card";
import { OrderRefundCard } from "./order-refund-card";
import { OrderReturnsCard } from "./order-returns-card";
import { OrderShortfallCards, mayHaveShortfallCards } from "./order-shortfall-cards";
import { OrderStaleNotice } from "./order-states";
import { OrderProgressOverview } from "./order-progress-overview";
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
    tab,
    setTab,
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
  const firstInvoice = state.canReadInvoices ? state.invoices.data?.[0] : undefined;
  const schedule = useMyDeliverySchedule(order.orderId, Boolean(contract.data));
  const shortfallCards = useMyShortfallCards(order.orderId, mayHaveShortfallCards(order));
  const exceptions = batchExceptionsOf(order.deliveryFailures ?? [], shortfallCards.data ?? []);
  const payment = (
    <OrderPaymentCard
      order={order}
      opened={opened}
      onOpenedChange={setOpened}
      invoiceHref={firstInvoice ? "?tab=invoices" : undefined}
    />
  );
  const pay = (installmentId: string) => {
    void setTab("payments");
    setOpened((current) => new Set([...(current ?? []), installmentId]));
    requestAnimationFrame(() => {
      const row = document.getElementById("installment-" + installmentId);
      row?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      row?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="space-y-5">
      <DocumentChain
        steps={[
          // An order with no source quote (none since the rescope; old rows only) starts the chain itself,
          // rather than opening it on an empty "Báo giá" step.
          ...(order.sourceQuoteNumber
            ? [
                {
                  label: "Báo giá",
                  detail: order.sourceQuoteNumber,
                  code: true,
                  href: order.sourceQuoteId
                    ? STORE_ROUTES.account.quotes.detail(order.sourceQuoteId)
                    : undefined,
                },
              ]
            : []),
          { label: "Đơn hàng", detail: order.orderNumber, code: true, current: true },
          {
            label: "Hợp đồng",
            detail: contract.data ? contract.data.contractNumber : undefined,
            code: true,
            status: contract.data ? (
              <ToneBadge
                size="sm"
                {...statusMetaOf(CONTRACT_STATUS, contract.data.status, "Đang cập nhật")}
              />
            ) : undefined,
            href: contract.data ? "?tab=contract" : STORE_ROUTES.account.contracts,
            state: !contract.data
              ? "todo"
              : ["SIGNED", "COMPLETED", "LIQUIDATED"].includes(contract.data.status)
                ? "done"
                : "active",
          },
          {
            label: "Thanh toán",
            detail: installments.data?.installments.length
              ? `Đã trả ${installments.data.installments.filter((item) => item.status === "PAID").length}/${installments.data.installments.length} đợt`
              : undefined,
            href: "?tab=payments",
            state: !installments.data?.installments.length
              ? "todo"
              : installments.data.installments.every((item) => item.status === "PAID")
                ? "done"
                : "active",
          },
          {
            label: "Hóa đơn",
            detail: firstInvoice ? invoiceNumberText(firstInvoice) : undefined,
            code: true,
            href: firstInvoice ? "?tab=invoices" : STORE_ROUTES.account.invoices,
          },
        ]}
      />
      <OrderDetailHeader order={order} returnHref={returnHref} />
      <OrderActionBanner
        order={order}
        contract={contract.data}
        payable={payable}
        onContract={() => void setTab("contract")}
        onShipping={() => void setTab("shipping")}
        onPay={pay}
      />

      {error ? (
        <OrderStaleNotice error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <Tabs
          value={tab}
          onValueChange={(value) => void setTab(value as typeof tab)}
          className="min-w-0 space-y-4"
        >
          <div className="overflow-x-auto overflow-y-hidden">
            <TabsList
              aria-label="Chi tiết đơn hàng"
              className="justify-start group-data-horizontal/tabs:h-auto"
            >
              {(
                [
                  ["overview", "Tổng quan"],
                  ["contract", "Hợp đồng"],
                  ["payments", "Thanh toán"],
                  ["shipping", "Giao hàng"],
                  ["invoices", "Hóa đơn"],
                  ["history", "Lịch sử"],
                ] as const
              ).map(([value, label]) => (
                <TabsTrigger key={value} value={value} className="min-h-11 px-3">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value="overview" className="space-y-5">
            <OrderProgressOverview
              orderId={order.orderId}
              waitingHint={contractWaitingText(contract.data, order.sourceQuoteNumber)}
              group={group}
              holdReason={order.holdReasonPublic}
              progress={orderProgress(group, firstInstallmentPaid(installments.data))}
            />
            {TRACKED_GROUPS.has(group) || hasGoodsOnTheRoad(order) ? (
              <OrderVehiclesCard orderId={order.orderId} />
            ) : null}
            <OrderShortfallCards order={order} />
            <OrderCompletionHint order={order} windowDays={returnWindow.days} />
            <OrderLinesCard order={order} />
            <OrderAmendmentCard
              amendments={order.amendments}
              contract={contract.data}
              currency={order.currency}
            />
            <OrderRefundCard order={order} />
            <OrderReturnsCard order={order} />
            {order.cancellationRequest && order.cancellationRequest.status !== "PENDING" ? (
              <OrderCancellationCard request={order.cancellationRequest} />
            ) : null}
          </TabsContent>
          <TabsContent value="contract">
            <OrderContractCard
              quoteNumber={order.sourceQuoteNumber}
              orderId={order.orderId}
              orderStatus={order.status}
              openSupplement={order.openSupplement ?? null}
            />
          </TabsContent>
          <TabsContent value="payments" className="space-y-5">
            {payment}
            {/* P8 (15 §5.2): phần thanh toán của đơn gồm cả thông tin hoàn và lựa chọn hoàn / khoản trừ. */}
            <OrderRefundCard order={order} />
          </TabsContent>
          <TabsContent value="shipping" className="space-y-5">
            <OrderDeliveryCard order={order} contractNumber={contract.data?.contractNumber} />
            <OrderShortfallCards order={order} />
            {contract.data ? (
              <ContractDeliverySchedule
                batches={contract.data.deliverySchedule}
                effective={schedule.data ?? undefined}
                installments={installments.data?.installments}
                exceptions={exceptions}
              />
            ) : null}
            {TRACKED_GROUPS.has(group) || hasGoodsOnTheRoad(order) ? (
              <OrderVehiclesCard orderId={order.orderId} />
            ) : null}
          </TabsContent>
          <TabsContent value="invoices">
            <OrderInvoicesCard order={order} />
          </TabsContent>
          <TabsContent value="history">
            <OrderTimelineCard order={order} />
          </TabsContent>
        </Tabs>
        {/*
          The column flows with the page, so both tops stay aligned; only the total sticks. On desktop the
          account column is the scroller and sticky offsets start inside its lg:py-8, so -top-8 docks the
          total at the column's top edge with no strip of scrolling cards above it.
        */}
        <div className="space-y-5 lg:self-stretch">
          <div className="lg:sticky lg:-top-8 lg:z-10 lg:rounded-[var(--r-lg)] lg:shadow-[var(--sh-sm)]">
            <OrderTotalCard order={order} />
          </div>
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
            deliveredAt={deliveredAtOf(order)}
          />
        </div>
      </div>

      <OrderDetailCancellation state={state} order={order} />
    </div>
  );
}
