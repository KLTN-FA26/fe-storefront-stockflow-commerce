/**
 * Câu cho thẻ "Giao hàng chưa thành công" (D58 §2.K). Selector THUẦN: một lô hoàn về → dòng trạng thái + dòng phí. Phí chỉ
 * hiện khi BE trả (đã thu); null thì ẩn dòng, không hiện "0 đ". Ngày cuối khách trả lời = `decisionDueAt` − 1 ngày (BE trả
 * đầu ngày sau ngày cuối, giờ Việt Nam).
 */

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import type { CustomerDeliveryFailure } from "./delivery-failure-schemas";

const DAY_MS = 24 * 60 * 60 * 1000;

export const DELIVERY_FAILURE_CARD = {
  title: "Giao hàng chưa thành công",
  lot: (index: number) => `Lô ${index}`,
  awaitingReply: (lastDay: string) =>
    `Hàng đã về kho. Vui lòng trả lời Sale trước hết ngày ${lastDay}: giao lại hay huỷ phần chưa giao.`,
  inTransit: "Hàng đang được hãng chở về kho.",
  ownTrip: "Sẽ giao lại bằng chuyến riêng.",
  withBatch: (seq: number) => `Sẽ giao lại cùng đợt ${seq}.`,
  scheduled: "Sẽ giao lại.",
  redelivered: "Đã giao lại.",
  cancelled: "Phần chưa giao của đơn đã được huỷ.",
  returned: "Hàng đã về kho; bạn không cần chọn gì.",
  fee: (total: string, tax: string | null) =>
    tax === null
      ? `Phí giao lại ${total} (đã gồm VAT)`
      : `Phí giao lại ${total} (đã gồm VAT ${tax})`,
} as const;

const C = DELIVERY_FAILURE_CARD;

/** Ngày cuối khách được trả lời ("dd/MM/yyyy"), hoặc null khi chưa có / hỏng. */
export function decisionLastDay(decisionDueAt: string | null | undefined): string | null {
  if (!decisionDueAt) return null;
  const due = Date.parse(decisionDueAt);
  return Number.isNaN(due) ? null : formatDate(new Date(due - DAY_MS).toISOString());
}

/** Dòng trạng thái của một lô hoàn về; giá trị lạ → null (chỉ còn tiêu đề "Giao hàng chưa thành công"). */
export function deliveryFailureStateText(failure: CustomerDeliveryFailure): string | null {
  switch (failure.state) {
    case "AWAITING_DECISION": {
      const lastDay = decisionLastDay(failure.decisionDueAt);
      return lastDay ? C.awaitingReply(lastDay) : C.inTransit;
    }
    case "REDELIVERY_SCHEDULED":
      if (failure.redeliveryMode === "OWN_TRIP") return C.ownTrip;
      if (failure.redeliveryMode === "WITH_NEXT_BATCH" && failure.travelsWithBatchSeq != null) {
        return C.withBatch(failure.travelsWithBatchSeq);
      }
      return C.scheduled;
    case "REDELIVERED":
      return C.redelivered;
    case "CANCELLED":
      return C.cancelled;
    case "RETURNED":
      return C.returned;
    default:
      return null;
  }
}

/** Dòng phí giao lại — chỉ khi BE trả tổng (phí đã thu); không thì null. */
export function deliveryFailureFeeText(
  failure: CustomerDeliveryFailure,
  currency: Parameters<typeof formatMoney>[1],
): string | null {
  if (failure.redeliveryFeeTotal == null) return null;
  const tax =
    failure.redeliveryFeeTax == null ? null : formatMoney(failure.redeliveryFeeTax, currency);
  return C.fee(formatMoney(failure.redeliveryFeeTotal, currency), tax);
}
