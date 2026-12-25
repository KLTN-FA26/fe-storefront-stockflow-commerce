import { BACKEND_FINAL_LABELS as FINAL } from "@/constants/backend-final-round";
import { ORDER_STATUS } from "@/lib/domain/status-map";
import type { SemanticTone } from "@/lib/domain/types";

import type { Order, OrderStatus, OrderStatusGroup } from "./types";

/**
 * Source: BE order.api.OrderStatus#customerMayCancelDirectly (main), which is false for every status
 * since the 4B rescope: an order runs under a signed contract, so the customer never cancels it on
 * their own and asks Sales instead (kltn-docs 17 §4.8). Used only when the BE sends no
 * `allowedActions` (an older BE); otherwise those decide (see allowedCancellation).
 */
const CANCELLABLE: ReadonlySet<OrderStatus> = new Set<OrderStatus>([]);

/**
 * The statuses OrderStatus#canTransitionTo(CANCELLED) allows: the customer may ask Sales to cancel.
 * From packing on it is a return, not a cancellation (17 §4.8). The BE re-checks (409).
 */
const CANCELLATION_REQUESTABLE: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "PENDING_CONTRACT",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "AWAITING_STOCK",
  "IN_PRODUCTION",
  "READY_TO_FULFILL",
  "PICKING",
  "ON_HOLD",
]);

/**
 * Where the order's journey has ended for the customer: nothing more will be shipped or charged on
 * its own (BE OrderStatus#isTerminal is CANCELLED and CLOSED; a completed, returned or refunded
 * order only waits to be closed, 17 §4.6 steps 21-22).
 */
const TERMINAL: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
]);

export const isOrderCancellable = (status: OrderStatus) => CANCELLABLE.has(status);
export const isCancellationRequestable = (status: OrderStatus) =>
  CANCELLATION_REQUESTABLE.has(status);
export const isOrderTerminal = (status: OrderStatus) => TERMINAL.has(status);

/**
 * What the customer may do about cancelling: the BE's `allowedActions` when it sends them (the
 * portal shows these buttons instead of keeping its own list of statuses, G3-2), else the status.
 */
export function allowedCancellation(
  status: OrderStatus,
  allowed: { cancel: boolean; requestCancellation: boolean } | null | undefined,
): "cancel" | "request" | null {
  if (allowed) return allowed.cancel ? "cancel" : allowed.requestCancellation ? "request" : null;
  if (isOrderCancellable(status)) return "cancel";
  return isCancellationRequestable(status) ? "request" : null;
}

/**
 * Customer-facing label, semantic tone (special > danger > positive > warning > info > muted >
 * neutral) and a one-line "what happens next" hint for each status group — the wording the BE
 * itself says the customer reads (CustomerOrderCardResponse#statusGroup).
 */
export const ORDER_STATUS_GROUP_META: Record<
  OrderStatusGroup,
  { label: string; tone: SemanticTone; hint: string }
> = {
  CONTRACT_UPDATING: { ...ORDER_STATUS.CONTRACT_UPDATING, hint: FINAL.contractUpdatingHint },
  AWAITING_CONTRACT: {
    ...ORDER_STATUS.AWAITING_CONTRACT,
    hint: "Hợp đồng mua bán đã được gửi. Đơn được xử lý khi hai bên ký hợp đồng.",
  },
  AWAITING_PAYMENT: {
    ...ORDER_STATUS.AWAITING_PAYMENT,
    hint: "Đơn được làm tiếp sau khi Quý khách thanh toán.",
  },
  UNDER_REVIEW: {
    ...ORDER_STATUS.UNDER_REVIEW,
    hint: "Đơn đang được kiểm tra. Chúng tôi sẽ liên hệ Quý khách nếu cần thêm thông tin.",
  },
  CONFIRMED: {
    ...ORDER_STATUS.CONFIRMED,
    hint: "Chúng tôi đã xác nhận đơn và sắp bắt đầu chuẩn bị hàng.",
  },
  AWAITING_STOCK: {
    ...ORDER_STATUS.AWAITING_STOCK,
    hint: "Hàng của đơn đang được sản xuất và sẽ nhập kho trước khi giao.",
  },
  IN_PRODUCTION: {
    ...ORDER_STATUS.IN_PRODUCTION,
    hint: "Hàng của đơn đang được sản xuất và sẽ nhập kho trước khi giao.",
  },
  PREPARING: {
    ...ORDER_STATUS.PREPARING,
    hint: "Kho đang lấy và đóng gói hàng của đơn.",
  },
  SHIPPING: {
    ...ORDER_STATUS.SHIPPING,
    hint: "Đơn đã rời kho và đang trên đường giao đến Quý khách.",
  },
  DELIVERED: {
    ...ORDER_STATUS.DELIVERED,
    hint: "Quý khách đã nhận đủ hàng.",
  },
  // Apart from RETURNED: the goods are still with the customer while the return is decided.
  RETURN_REQUESTED: {
    ...ORDER_STATUS.RETURN_REQUESTED,
    hint: "Yêu cầu trả hàng của đơn đang được xử lý. Quý khách theo dõi ở tờ Giao hàng.",
  },
  CANCELLED: { ...ORDER_STATUS.CANCELLED, hint: "Đơn đã bị hủy và sẽ không được giao." },
  // Kept nothing: every delivered unit came back, returned by the customer or brought back by the
  // carrier (WF-05 F-2). Closed or not, the outcome is the same to the customer.
  RETURNED: {
    ...ORDER_STATUS.RETURNED,
    hint: "Đơn không còn hàng nào để giao.",
  },
  // WF-05 F-2 (BE-35): part delivered and kept, the rest returned by the customer, brought back by
  // the carrier, or lost once the deliveries were over (a partly fulfilled order). Never "Đã trả hàng".
  PARTIALLY_RETURNED: {
    ...ORDER_STATUS.PARTIALLY_RETURNED,
    hint: "Quý khách đã nhận và giữ một phần hàng của đơn. Phần còn lại đã trả lại hoặc không giao nữa.",
  },
  // A group newer than this FE (see ORDER_STATUS_GROUP_UNKNOWN): neutral wording.
  UNKNOWN: {
    ...ORDER_STATUS.UNKNOWN,
    hint: "Đơn hàng đang được xử lý. Cần hỗ trợ, Quý khách nhắn cho chúng tôi.",
  },
};

/**
 * What the badge and the status hero show: the status group, except a COMPLETED order and a CLOSED
 * one that was completed first. The BE folds both into the DELIVERED group
 * (CustomerOrders.StatusGroup), so read alone the customer would never see that the order is done —
 * nor that nothing of it can be claimed any more (SF-02). A CLOSED order of the
 * refund branch keeps its group (RETURNED / PARTIALLY_RETURNED): that is what happened to its goods.
 */
export type OrderDisplayGroup = OrderStatusGroup | "COMPLETED" | "CLOSED";

export const ORDER_DISPLAY_META: Record<
  OrderDisplayGroup,
  { label: string; tone: SemanticTone; hint: string }
> = {
  ...ORDER_STATUS_GROUP_META,
  COMPLETED: {
    ...ORDER_STATUS.COMPLETED,
    hint: "Đơn đã hoàn tất: hết hạn trả hàng và các đợt thanh toán đã đủ.",
  },
  CLOSED: {
    ...ORDER_STATUS.CLOSED,
    hint: "Đơn đã hoàn tất và đã đóng: hết hạn trả hàng, không còn khoản nào phải thanh toán.",
  },
};

export function displayGroup(order: Pick<Order, "status" | "statusGroup">): OrderDisplayGroup {
  if (order.status === "COMPLETED") return "COMPLETED";
  if (order.status === "CLOSED" && order.statusGroup === "DELIVERED") return "CLOSED";
  return order.statusGroup;
}

const REACHED_THE_CUSTOMER: ReadonlySet<string> = new Set([
  "DELIVERED",
  "DELIVERED_WITH_EXCEPTIONS",
]);

/**
 * How an order that ended with all its goods back came to that. The BE has one group for both: goods the customer took
 * and sent back, and goods that never got to them. Its shipments tell the two apart.
 */
export function goodsBackHint(
  order: Pick<Order, "status" | "statusGroup" | "shipments">,
): string | null {
  const shipments = order.shipments ?? [];
  if (displayGroup(order) !== "RETURNED" || shipments.length === 0) return null;
  return shipments.some(({ status }) => REACHED_THE_CUSTOMER.has(status))
    ? "Quý khách đã trả lại toàn bộ hàng đã nhận."
    : "Hàng không tới được Quý khách nên đơn dừng tại đây.";
}
