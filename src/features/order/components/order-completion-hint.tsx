"use client";

import { useMyOrderInstallments } from "@/lib/installments";

import type { Order } from "../types";

/** Thời điểm đơn chuyển `Delivered` theo timeline (BE không gửi `deliveredAt` cho khách). */
export function deliveredAtOf(order: Pick<Order, "timeline">): string | undefined {
  return [...(order.timeline ?? [])].reverse().find((entry) => entry.status === "DELIVERED")
    ?.occurredAt;
}

/**
 * What a delivered order still waits for from its customer (kltn-docs 17 §4.6 bước 21): the installments not paid in full.
 * Nothing owed is nothing to say; until when goods can be claimed for is said at each delivery.
 */
export function OrderCompletionHint({ order }: { order: Order }) {
  const delivered = order.status === "DELIVERED";
  const plan = useMyOrderInstallments(order.orderId, delivered);
  const owing = plan.data?.installments.filter(
    (installment) => installment.outstanding > 0 && installment.status !== "CANCELLED",
  );
  if (!delivered || !owing?.length) return null;
  return (
    <p role="status" className="text-support max-w-[44em] text-pretty">
      Còn {owing.length} đợt thanh toán chưa trả đủ, xem ở tờ Thanh toán.
    </p>
  );
}
