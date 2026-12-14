import { BACKEND_FINAL_LABELS as FINAL } from "@/constants/backend-final-round";
/**
 * The customer's words for the four after-sales cards (CHAT-HOP-DONG D11). The cancellation request reads as the
 * order page reads it (`features/order` CANCELLATION_REQUEST_META, copied: features do not import each other); the
 * return request reads the shared return table (`@/lib/returns`), so a card followed to its page shows the same
 * status in the same colour.
 */

import { statusMetaOf as meta, type StatusMeta } from "@/lib/domain/status-map";
import { RETURN_NOT_REFUNDED_META, RETURN_STATUS_META, RETURN_STATUSES } from "@/lib/returns";

/** D11.1, with the order page's note of what the state means for the order. */
const CANCELLATION_REQUEST: Record<string, StatusMeta & { note: string }> = {
  PENDING: {
    label: "Đang chờ xem xét",
    tone: "info",
    note: "Sale đang xem xét. Đơn giữ nguyên trạng thái cho đến khi có quyết định.",
  },
  APPROVED: {
    label: "Đã chấp nhận",
    tone: "positive",
    note: "Sale đã chấp nhận yêu cầu huỷ của bạn.",
  },
  REJECTED: {
    label: "Không được chấp nhận",
    tone: "warning",
    note: "Sale không chấp nhận yêu cầu huỷ nên đơn vẫn được xử lý bình thường.",
  },
  EXPIRED: {
    label: "Đã đóng",
    tone: "muted",
    note: "Đơn đã chuyển sang bước khác trước khi Sale kịp quyết định, nên yêu cầu huỷ đã được đóng.",
  },
};
export const cancellationRequestMeta = (status: string) =>
  CANCELLATION_REQUEST[status] ?? {
    label: "Đang cập nhật",
    tone: "neutral" as const,
    note: "Hãy hỏi Sale ngay trong cuộc trò chuyện nếu bạn cần biết tình trạng yêu cầu huỷ.",
  };
/** Sales' own answer is shown for a decision only: an expiry's note is system text. */
export const showsDecisionNote = (status: string) => status === "APPROVED" || status === "REJECTED";

/** D11.2: a resolved request with nothing refunded never reads "Đã hoàn tiền" (WF-05 Q-4, SF-01). */
export function returnRequestMeta(status: string, refundedAmount: number | null | undefined) {
  if (status === "RESOLVED" && !((refundedAmount ?? 0) > 0)) return RETURN_NOT_REFUNDED_META;
  const known = (RETURN_STATUSES as readonly string[]).includes(status);
  return known
    ? RETURN_STATUS_META[status as (typeof RETURN_STATUSES)[number]]
    : RETURN_STATUS_META.UNKNOWN;
}

/** D11.3: the failed delivery's case, as the customer follows it (P7 — 17 §5.7; no fault group, no basis note). */
const DELIVERY_FAILURE: Record<string, StatusMeta> = {
  OPEN: { label: "Chờ thống nhất cách xử lý", tone: "warning" },
  REDELIVERY: { label: "Sẽ giao lại", tone: "info" },
  AWAITING_CUSTOMER: { label: "Đang giữ hàng chờ bạn nhận", tone: "warning" },
  REDELIVERED: { label: "Đã giao lại", tone: "positive" },
  CANCELLED: { label: "Đã huỷ phần chưa giao", tone: "muted" },
};
export const deliveryFailureMeta = (status: string) =>
  meta(DELIVERY_FAILURE, status, "Đang cập nhật");

/** What the customer does next, per case status. */
export const DELIVERY_FAILURE_HELP: Record<string, string> = {
  OPEN: "Giao không thành công. Sale sẽ liên hệ bạn ngay tại đây để thống nhất cách xử lý: giao lại, giao kèm đợt sau, giao tới địa chỉ mới, giữ hàng chờ bạn nhận, hoặc chấm dứt phần chưa giao.",
  REDELIVERY: "Sale đã xếp lịch giao lại phần hàng này.",
  AWAITING_CUSTOMER: "Hàng được giữ ở kho chờ bạn nhận. Hãy hẹn ngày nhận với Sale ngay tại đây.",
  REDELIVERED: "Phần hàng giao không thành công đã được giao lại.",
  CANCELLED: "Phần hàng chưa giao đã được huỷ theo thoả thuận với Sale.",
};

export const deliveryFailureHelp = (payload: {
  status: string;
  awaitingReceipt?: boolean | null | undefined;
}) =>
  payload.status === "OPEN" && payload.awaitingReceipt
    ? FINAL.awaitingReceipt
    : DELIVERY_FAILURE_HELP[payload.status];
export const deliveryFailureDueText = FINAL.replyBefore;

/** How the goods go again: the P7 decision (17 §4.15 bước 64) or the older ALONE / WITH_BATCH mode. */
export function redeliveryText(
  mode: string | null | undefined,
  batchSeq: number | null | undefined,
) {
  if (mode === "ALONE" || mode === "REDELIVER_SEPARATE") return "Giao riêng một chuyến";
  if (mode === "WITH_BATCH" || mode === "REDELIVER_WITH_NEXT_BATCH") {
    return batchSeq ? `Giao cùng đợt ${batchSeq}` : "Giao cùng đợt sau";
  }
  if (mode === "REDELIVER_NEW_ADDRESS") return "Giao tới địa chỉ mới theo phụ lục";
  if (mode === "HOLD_FOR_CUSTOMER") return "Giữ hàng ở kho chờ bạn nhận";
  return null;
}

/** D11.4: one delivery batch's printing, in the order the stepper draws (17 BR-36: no producer, no cost). */
export const PRODUCTION_STAGES = [
  { stage: "ORDERED", label: "Đã đặt in" },
  { stage: "SAMPLE_PENDING", label: "Duyệt mẫu in" },
  { stage: "PRINTING", label: "Đang in" },
  { stage: "ARRIVED", label: "Hàng về kho" },
] as const;

const PRODUCTION_STAGE: Record<string, StatusMeta> = {
  ORDERED: { label: "Đã đặt in", tone: "info" },
  SAMPLE_PENDING: { label: "Chờ duyệt mẫu in", tone: "warning" },
  PRINTING: { label: "Đang in", tone: "special" },
  PARTLY_ARRIVED: { label: "Đã về một phần", tone: "info" },
  ARRIVED: { label: "Đã về đủ hàng", tone: "positive" },
  STOPPED: { label: "Đã dừng in", tone: "danger" },
};
export const productionStageMeta = (stage: string) =>
  meta(PRODUCTION_STAGE, stage, "Đang cập nhật");

/** The stepper's position: PARTLY_ARRIVED sits on "Hàng về kho" still in progress; -1 when unknown or stopped. */
export function productionStepOf(stage: string): { index: number; done: boolean } {
  if (stage === "PARTLY_ARRIVED") return { index: 3, done: false };
  const index = PRODUCTION_STAGES.findIndex((step) => step.stage === stage);
  return { index, done: stage === "ARRIVED" };
}
