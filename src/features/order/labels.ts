import type { SemanticTone } from "@/lib/domain/types";

import type {
  CancellationReasonCode,
  CancellationRequestStatus,
  DeliveryState,
  HoldReason,
  ProductionState,
} from "./types";

// Customer-facing wording for the BE's enums. UNKNOWN (a value newer than this FE) always has a
// neutral line, never the raw code.

export const PRODUCTION_STATE_LABEL: Record<ProductionState, string> = {
  NOT_REQUIRED: "Hàng có sẵn, không cần sản xuất",
  NOT_STARTED: "Chưa bắt đầu sản xuất",
  IN_PROGRESS: "Đang sản xuất",
  DONE: "Đã sản xuất xong",
  CANCELLED: "Đã hủy sản xuất",
  UNKNOWN: "Đang cập nhật tiến độ",
};

export const PRODUCTION_STATE_TONE: Record<ProductionState, SemanticTone> = {
  NOT_REQUIRED: "neutral",
  NOT_STARTED: "neutral",
  IN_PROGRESS: "info",
  DONE: "positive",
  CANCELLED: "muted",
  UNKNOWN: "neutral",
};

export const DELIVERY_STATE_LABEL: Record<DeliveryState, string> = {
  NOT_SHIPPED: "Chưa giao",
  IN_TRANSIT: "Đang trên đường giao",
  PARTIALLY_DELIVERED: "Đã giao một phần",
  DELIVERY_FAILED: "Chưa giao được",
  DELIVERED: "Đã giao",
  RETURNED: "Đã trả lại",
  // WF-05 F-2: never "Đã trả lại" for an order whose customer kept a delivered part. The rest may also
  // be a shipment lost on the way (BE-35 for a partly fulfilled order), so not "về kho" either.
  PARTIALLY_RETURNED: "Quý khách giữ một phần",
  UNKNOWN: "Đang cập nhật",
};

/**
 * What happens to the money paid on an order waiting for its credit limit (WF-02 Q-10): a credit
 * hold comes before CONFIRMED, so nothing is in production yet and a refusal refunds all of it.
 */
export const CREDIT_HOLD_REFUND =
  "Nếu hạn mức không được duyệt, hợp đồng bị hủy bỏ và Quý khách được hoàn lại toàn bộ số tiền đã trả.";

/** D58 §2.K: đơn giữ vì hàng giao chưa thành công — khách trao đổi với Sale, không thao tác trong hệ thống. */
export const DELIVERY_DECISION_HOLD =
  "Lần giao hàng chưa thành công. Vui lòng nhắn cho chúng tôi để chọn giao lại hoặc hủy phần chưa giao.";

/** Why an ON_HOLD order waits (BE holdReasonPublic): the only things a customer is told. */
export const HOLD_REASON_LABEL: Record<HoldReason, string> = {
  AWAITING_CREDIT_APPROVAL: `Đơn đang chờ duyệt hạn mức công nợ. ${CREDIT_HOLD_REFUND}`,
  AWAITING_DELIVERY_DECISION: DELIVERY_DECISION_HOLD,
  UNDER_REVIEW: "Đơn đang được chúng tôi xem xét.",
  UNKNOWN: "Đơn đang được chúng tôi xem xét.",
};

export const CANCELLATION_REASON_LABEL: Record<CancellationReasonCode, string> = {
  CUSTOMER_REQUEST: "Theo yêu cầu của Quý khách",
  PAYMENT_NOT_RECEIVED: "Chưa nhận được thanh toán đúng hạn",
  PAYMENT_FAILED: "Thanh toán không thành công",
  OUT_OF_STOCK: "Không đủ hàng để giao",
  SUSPECTED_FRAUD: "Hủy sau khi rà soát đơn hàng",
  CREDIT_REJECTED: "Đơn công nợ không được duyệt",
  DUPLICATE_ORDER: "Đơn đặt trùng",
  PRODUCTION_ISSUE: "Sự cố trong sản xuất",
  OTHER: "Lý do khác",
  UNKNOWN: "Đơn đã bị hủy",
};

/** What a customer picks when cancelling or asking for cancellation. */
export const CUSTOMER_REASON_OPTIONS = [
  { value: "CUSTOMER_REQUEST", label: "Tôi không cần đơn này nữa" },
  { value: "DUPLICATE_ORDER", label: "Tôi đặt trùng đơn" },
  { value: "OTHER", label: "Lý do khác" },
] as const;

/**
 * Why the customer is asking Sales rather than cancelling: a released order has work in progress.
 * An ON_HOLD order is said to be short of production or the warehouse only on a credit hold, which
 * comes before CONFIRMED (WF-02 LC-4). Any other hold (payment, a trip, a short pick, a review) can
 * fall anywhere from CONFIRMED to PACKED, and the BE does not say where, so it gets a neutral
 * sentence. `holdReason` is the BE's holdReasonPublic.
 */
/** Signed or awaiting its contract, nothing released yet (BE OrderStatus, kltn-docs 17 §4.8). */
const BEFORE_RELEASE = new Set(["DRAFT", "PENDING_CONTRACT", "PENDING_PAYMENT", "CONFIRMED"]);

export function requestReason(
  status: string,
  holdReason: HoldReason | null | undefined,
): { help: string; dialog: string } {
  if (status === "ON_HOLD" && holdReason === "AWAITING_CREDIT_APPROVAL") {
    return {
      help: `Đơn đang chờ duyệt hạn mức công nợ, chưa chuyển cho sản xuất hoặc kho. ${CREDIT_HOLD_REFUND} Quý khách có thể gửi yêu cầu hủy, hoặc nhắn cho chúng tôi.`,
      dialog: `Đơn đang chờ duyệt hạn mức công nợ và chưa được chuyển cho sản xuất hoặc kho. ${CREDIT_HOLD_REFUND} Yêu cầu hủy của Quý khách sẽ được xem xét; đơn giữ nguyên cho đến khi có quyết định.`,
    };
  }
  if (status === "ON_HOLD" && holdReason === "AWAITING_DELIVERY_DECISION") {
    return {
      help: `${DELIVERY_DECISION_HOLD} Quý khách cũng có thể gửi yêu cầu hủy để chúng tôi xem xét.`,
      dialog: `${DELIVERY_DECISION_HOLD} Yêu cầu hủy của Quý khách được xem xét theo điều khoản hợp đồng; phần đã giao giữ nguyên.`,
    };
  }
  if (status === "ON_HOLD") {
    return {
      help: "Đơn đang được chúng tôi xem xét. Quý khách có thể gửi yêu cầu hủy, hoặc nhắn cho chúng tôi.",
      dialog:
        "Đơn đang được chúng tôi xem xét. Yêu cầu hủy của Quý khách được xem xét theo điều khoản hợp đồng; đơn giữ nguyên cho đến khi có quyết định.",
    };
  }
  if (BEFORE_RELEASE.has(status)) {
    return {
      help: "Đơn chưa chuyển cho kho. Quý khách có thể gửi yêu cầu hủy; chúng tôi xem xét theo hợp đồng.",
      dialog:
        "Đơn chưa được chuyển cho kho. Yêu cầu hủy của Quý khách được xem xét theo điều khoản hợp đồng; tiền đã thanh toán (nếu có) được hoàn theo hợp đồng. Đơn giữ nguyên cho đến khi có quyết định.",
    };
  }
  return {
    help: "Đơn đã chuyển cho sản xuất hoặc kho nên việc hủy cần được xem xét. Quý khách có thể gửi yêu cầu hủy hoặc nhắn cho chúng tôi.",
    dialog:
      "Đơn đã được chuyển cho sản xuất hoặc kho nên Quý khách không thể tự hủy. Yêu cầu sẽ được xem xét; việc hủy có thể phát sinh chi phí cho phần việc đã làm. Đơn giữ nguyên cho đến khi có quyết định.",
  };
}

/**
 * A cancellation request's state in the customer's wording, with a tone for its badge and what it
 * means for the order. `note` is fixed text, not the BE's `decisionNote`: for EXPIRED that is
 * English system text, and for the others Sales' own answer is shown beside it.
 */
export const CANCELLATION_REQUEST_META: Record<
  CancellationRequestStatus,
  { label: string; tone: SemanticTone; note: string }
> = {
  PENDING: {
    label: "Đang chờ xem xét",
    tone: "info",
    note: "Chúng tôi đang xem xét. Đơn giữ nguyên trạng thái cho đến khi có quyết định.",
  },
  APPROVED: {
    label: "Đã chấp nhận",
    tone: "positive",
    note: "Yêu cầu hủy của Quý khách đã được chấp nhận.",
  },
  REJECTED: {
    label: "Không được chấp nhận",
    tone: "warning",
    note: "Yêu cầu hủy không được chấp nhận nên đơn vẫn được xử lý bình thường.",
  },
  EXPIRED: {
    label: "Đã đóng",
    tone: "muted",
    note: "Đơn đã sang bước khác trước khi yêu cầu được duyệt.",
  },
  UNKNOWN: {
    label: "Đang cập nhật",
    tone: "muted",
    note: "Cần biết tình trạng yêu cầu hủy này, Quý khách nhắn cho chúng tôi.",
  },
};
