"use client";

import { notFound } from "next/navigation";

import { FLOW_TEXT } from "@/constants/order-order-detail-screen-text";

import { isNotFound } from "../errors";
import { isValidOrderId } from "../schemas";

import { OrderDetailContent } from "./order-detail-content";
import { OrderDetailSkeleton, OrderLoadError, OrderWaitingNotice } from "./order-states";
import { useOrderDetailScreen } from "./use-order-detail-screen";

export function OrderDetailScreen({ orderId: rawOrderId }: { orderId: string }) {
  const state = useOrderDetailScreen(rawOrderId);
  const { orderId, order, isPending, isPaused, isFetching, error, refetch } = state;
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
        title={FLOW_TEXT.orderDetailScreenText1}
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  return <OrderDetailContent state={state} order={order} />;
}
