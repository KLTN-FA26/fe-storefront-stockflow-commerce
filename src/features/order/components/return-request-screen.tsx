"use client";

import { useCallback, useRef, useState } from "react";
import { notFound, useRouter } from "next/navigation";

import { STORE_ROUTES } from "@/constants";
import { toast } from "@/components/shared/Toast";
import { PageNotice } from "@/components/storefront/page-notice";
import { useHasPermission } from "@/lib/auth/my-permissions";
import {
  describeReturnError,
  isReturnEligibilityChange,
  returnEligibility,
  useEvidenceUploads,
  useMyOrderReturns,
  useOpenMyReturn,
  type CustomerReturn,
  type EvidenceRunSummary,
  type ReturnEligibility,
} from "@/lib/returns";

import { useReturnWindowDays } from "../contract-queries";
import { describeError, isNotFound } from "../errors";
import { useOrder } from "../queries";
import {
  RETURN_CREATE_PERMISSION,
  amountOf,
  lineName,
  lineSaid,
  returnClaims,
  returnableLines,
  type ReturnFormValues,
} from "../return-form";
import { isValidOrderId } from "../schemas";
import { deliveredAtOf } from "./order-completion-hint";
import { OrderTaskHalted } from "./order-task-cover";
import { OrderTaskSkeleton } from "./order-task-skeleton";
import { ReturnClosed } from "./return-closed";
import { ReturnRequestForm } from "./return-request-form";
import { ReturnSubmissionProgress } from "./return-submission-progress";

/**
 * The delivery the form starts on: "" names none (the order's only delivery, or the order as a
 * whole); several deliveries start on the only one the BE still takes a return for, else on none.
 */
function defaultDelivery(eligibility: ReturnEligibility): string | undefined {
  if (eligibility.kind !== "open") return undefined;
  if (!eligibility.needsChoice) return eligibility.shipments[0]?.shipmentId ?? "";
  const returnable = eligibility.shipments.filter((shipment) => shipment.returnable);
  return returnable.length === 1 ? (returnable[0]?.shipmentId ?? undefined) : undefined;
}

/** Where a claim for goods to go back is opened, for an order that was delivered (17 §4.10; BR-RMA-001, BR-RMA-002). */
export function ReturnRequestScreen({ orderId: raw }: { orderId: string }) {
  const orderId = raw.toLowerCase();
  const valid = isValidOrderId(orderId);
  const router = useRouter();
  // One id for the whole form: sent again after a network error it gets the return already opened (BE idempotent).
  const [requestId] = useState(() => crypto.randomUUID());
  const order = useOrder(orderId);
  const returns = useMyOrderReturns(orderId, valid);
  const mayCreate = useHasPermission(RETURN_CREATE_PERMISSION);
  const open = useOpenMyReturn();
  const uploads = useEvidenceUploads();
  // The return once opened: from then on only its photos are sent, never the return again.
  const [created, setCreated] = useState<CustomerReturn | null>(null);
  // Guards a second submit while the first is still on its way (double click, Enter twice).
  const submitting = useRef(false);
  const returnWindow = useReturnWindowDays(orderId);
  const orderLines = order.data?.lines;
  const orderShipments = order.data?.shipments;
  const linesOf = useCallback(
    (shipmentId: string | undefined) => {
      // Undefined: several deliveries and none chosen yet - every open return still counts.
      if (shipmentId === undefined) return returnableLines(orderLines ?? [], returns.data ?? []);
      // "" names the order's only delivery: the one the BE made up when none was recorded.
      const shipment = orderShipments?.find(
        (s) => s.status === "DELIVERED" && (s.shipmentId ?? "") === shipmentId,
      );
      return returnableLines(orderLines ?? [], returns.data ?? [], {
        shipmentId: shipmentId || null,
        lines: shipment?.lines,
      });
    },
    [orderLines, orderShipments, returns.data],
  );

  /** Every photo attached: the return's page. Otherwise this page stays to retry the failed ones. */
  const settle = (opened: CustomerReturn, summary: EvidenceRunSummary) => {
    if (summary.remaining > 0) return;
    toast.success(
      `Đã gửi yêu cầu ${opened.rmaNumber}`,
      "Chúng tôi sẽ xem ảnh và trả lời Quý khách.",
    );
    router.push(STORE_ROUTES.account.returns.detail(opened.id));
  };

  const retryPhotos = async (key?: string) => {
    if (!created) return;
    settle(created, await uploads.retry(created.id, key));
  };

  if (!valid) notFound();
  // Once opened, the return's photos are this page's only business: a refetch of the order (or its
  // error) after the return changed it must not take the upload progress away.
  if (created) {
    const known = new Map(returnableLines(orderLines ?? [], []).map((line) => [line.lineId, line]));
    return (
      <ReturnSubmissionProgress
        request={created}
        goods={created.lines.map(({ id, orderLineId, sku, requestedQuantity }) => {
          const line = known.get(orderLineId);
          return {
            key: id,
            said: line ? lineSaid(line) : [sku],
            src: line?.previewUrl,
            name: line ? lineName(line) : sku,
            amount: amountOf(line ?? { unitsPerCarton: null }, requestedQuantity),
          };
        })}
        items={uploads.items}
        busy={uploads.busy}
        onRetry={(key) => void retryPhotos(key)}
        onDiscard={uploads.discard}
      />
    );
  }
  if (isNotFound(order.error)) notFound();
  if (
    order.isPending ||
    (returns.isPending && returns.fetchStatus !== "idle") ||
    returnWindow.isPending
  ) {
    return <OrderTaskSkeleton label="Đang tải đơn hàng" />;
  }
  if (!order.data || returns.error) {
    return (
      <OrderTaskHalted
        orderId={orderId}
        orderNumber={order.data?.orderNumber}
        title="Yêu cầu trả hàng"
      >
        <PageNotice
          title="Chưa tải được đơn hàng"
          onRetry={() => void Promise.all([order.refetch(), returns.refetch()])}
          retrying={order.isFetching || returns.isFetching}
        >
          {order.error ? describeError(order.error) : describeReturnError(returns.error)}
        </PageNotice>
      </OrderTaskHalted>
    );
  }
  const current = order.data;
  const eligibility = returnEligibility(
    { status: current.status, shipments: current.shipments, deliveredAt: deliveredAtOf(current) },
    returnWindow.days,
  );

  const submit = async (values: ReturnFormValues) => {
    if (submitting.current || created) return;
    submitting.current = true;
    try {
      // The form counts cartons on a line ordered in cartons; the BE counts pieces.
      const chosen = returnClaims(linesOf(values.shipmentId), values.quantities);
      // The same requestId on every attempt: a timeout whose return was in fact opened is answered
      // with that return (BE idempotent), never a second one.
      const opened = await open
        .mutateAsync({
          orderId: current.orderId,
          requestId,
          reasonCode: values.reasonCode,
          description: values.description || undefined,
          lines: chosen,
          shipmentId: values.shipmentId || undefined,
        })
        .catch(() => null);
      if (!opened) return;
      setCreated(opened);
      window.scrollTo({ top: 0 });
      settle(opened, await uploads.start(opened.id, values.photos));
    } finally {
      submitting.current = false;
    }
  };

  if (!mayCreate || eligibility.kind !== "open") {
    const why = eligibility.kind === "closed" ? eligibility.reason : "DELIVERY_UNKNOWN";
    return (
      <ReturnClosed
        order={current}
        why={mayCreate ? why : "NOT_ALLOWED"}
        windowDays={returnWindow.days}
        linesOf={linesOf}
      />
    );
  }

  return (
    <ReturnRequestForm
      order={current}
      eligibility={eligibility}
      windowDays={returnWindow.days}
      linesOf={linesOf}
      defaultShipmentId={defaultDelivery(eligibility)}
      pending={open.isPending || uploads.busy}
      paused={open.isPaused}
      error={
        open.error
          ? isReturnEligibilityChange(open.error)
            ? `${describeReturnError(open.error)} Thông tin đơn đã được tải lại, Quý khách kiểm tra số lượng còn trả được.`
            : describeReturnError(open.error)
          : undefined
      }
      onSubmit={(values) => void submit(values)}
    />
  );
}
