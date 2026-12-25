/**
 * Câu cho thẻ "Giao hàng chưa thành công" (P7 — 17 §4.15 bước 62, §5.7; ca cũ D58 §2.K). Không bao giờ có nhóm lỗi hay
 * ghi chú căn cứ của Sale (16 BR-07). Selector THUẦN: một lô hoàn về → dòng trạng thái + dòng phí. Phí chỉ
 * hiện khi BE trả (đã thu); null thì ẩn dòng, không hiện "0 đ". Ngày cuối khách trả lời = `decisionDueAt` − 1 ngày (BE trả
 * đầu ngày sau ngày cuối, giờ Việt Nam).
 */

import { formatDate, vnDayOf } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import type { CustomerDeliveryFailure } from "./delivery-failure-schemas";

const DAY_MS = 24 * 60 * 60 * 1000;

export const DELIVERY_FAILURE_CARD = {
  awaitingReply: (lastDay: string) =>
    `Hàng đã về kho. Quý khách trả lời chậm nhất ngày ${lastDay}: giao lại hay hủy phần chưa giao.`,
  inTransit: "Hàng đang trên đường về kho.",
  ownTrip: "Sẽ giao lại bằng chuyến riêng.",
  withBatch: (seq: number) => `Sẽ giao lại cùng đợt ${seq}.`,
  scheduled: "Sẽ giao lại.",
  redelivered: "Đã giao lại.",
  cancelled: "Phần chưa giao của đơn đã được hủy.",
  returned: "Hàng đã về kho; Quý khách không cần chọn gì.",
  // P7 (17 §4.15): thống nhất với khách rồi bên bán ghi quyết định; khách thấy cách giao lại, không thấy nhóm lỗi
  open: "Quý khách nhắn cho chúng tôi cách xử lý: giao lại, giao kèm đợt sau, giao tới địa chỉ mới, giữ hàng chờ nhận, hoặc dừng phần chưa giao.",
  replyBy: (day: string) => `Quý khách trả lời chậm nhất ngày ${day}.`,
  separate: "Sẽ giao lại bằng một chuyến riêng.",
  newAddress: "Sẽ giao lại tới địa chỉ mới theo phụ lục đổi địa chỉ.",
  holding:
    "Hàng đang được giữ ở kho chờ Quý khách nhận. Quý khách nhắn cho chúng tôi để hẹn ngày nhận.",
  terminated: "Phần chưa giao của đơn đã được chấm dứt theo thỏa thuận hai bên.",
  fee: (total: string, tax: string | null) =>
    tax === null
      ? `Phí giao lại ${total} (đã gồm thuế GTGT)`
      : `Phí giao lại ${total} (đã gồm thuế GTGT ${tax})`,
} as const;

const C = DELIVERY_FAILURE_CARD;

/** Ngày cuối khách được trả lời (`yyyy-MM-dd`), hoặc null khi chưa có / hỏng. */
export function lastDayToAnswer({
  replyDueOn,
  decisionDueAt,
}: Pick<CustomerDeliveryFailure, "replyDueOn" | "decisionDueAt">): string | null {
  if (replyDueOn) return replyDueOn;
  const due = Date.parse(decisionDueAt ?? "");
  return Number.isNaN(due) ? null : vnDayOf(new Date(due - DAY_MS));
}

/** Dòng trạng thái của một lô hoàn về; giá trị lạ → null. */
export function deliveryFailureStateText(failure: CustomerDeliveryFailure): string | null {
  switch (failure.state) {
    case "OPEN":
      return failure.replyDueOn ? `${C.open} ${C.replyBy(formatDate(failure.replyDueOn))}` : C.open;
    case "REDELIVERY":
      if (failure.decision === "REDELIVER_WITH_NEXT_BATCH" && failure.travelsWithBatchSeq != null) {
        return C.withBatch(failure.travelsWithBatchSeq);
      }
      if (failure.decision === "REDELIVER_NEW_ADDRESS") return C.newAddress;
      return failure.decision === "REDELIVER_SEPARATE" ? C.separate : C.scheduled;
    case "AWAITING_CUSTOMER":
      return C.holding;
    case "AWAITING_DECISION": {
      const lastDay = lastDayToAnswer(failure);
      return lastDay ? C.awaitingReply(formatDate(lastDay)) : C.inTransit;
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
      return failure.decision === "TERMINATE" ? C.terminated : C.cancelled;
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
