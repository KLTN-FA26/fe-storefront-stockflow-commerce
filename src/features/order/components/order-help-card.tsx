import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";
import { RETURN_WINDOW_DAYS } from "@/lib/domain/return-window";

import { allowedCancellation, isCancellationRequestable, isOrderTerminal } from "../lifecycle";
import { DELIVERY_DECISION_HOLD, requestReason } from "../labels";
import { ORDER_STATUS_UNKNOWN } from "../schemas";
import type { Order } from "../types";

interface OrderHelpCardProps {
  order: Order;
  /** Opens the cancellation dialog in the mode the order's status calls for. */
  onCancel: (mode: "cancel" | "request") => void;
  /** The account still holds sales-orders:UPDATE (an admin can take it away from CUSTOMER). */
  mayCancel: boolean;
  /** A cancellation request this browser knows is waiting for Sales to decide. */
  requestPending: boolean;
  /** The order takes a return now (17 §4.10). The button is on the cover, the last day at each delivery. */
  returnable?: boolean | undefined;
  /** The contract's complaint period in days, else the BE default (SF-UX-34). */
  windowDays?: number | undefined;
}

type CancelMode = "cancel" | "request" | null;

/**
 * What cancelling this order looks like, the permission aside: the BE's allowedActions decide; a
 * request already waiting makes the BE answer requestCancellation=false, yet the order is still one
 * a request was made for, so it stays "request" (the card then shows the request as waiting).
 */
function cancellationOf(order: Order, requestPending: boolean): CancelMode {
  const fromBe = allowedCancellation(order.status, order.allowedActions);
  if (fromBe) return fromBe;
  return requestPending && isCancellationRequestable(order.status) ? "request" : null;
}

/**
 * "… trong 10 ngày kể từ ngày giao": the contract's own period, not a fixed seven days (SF-UX-34). It runs for each
 * delivery on its own, so the day is said there and not here.
 */
export const returnWindowText = (days: number): string =>
  `Hàng nhận được bị lỗi, hỏng hoặc giao sai? Gửi yêu cầu trả hàng kèm ảnh trong ${days} ngày kể từ ngày giao.`;

function helpText(
  order: Order,
  mode: CancelMode,
  possible: CancelMode,
  mayCancel: boolean,
  returnDays: number | null,
) {
  // D58 §2.K: đơn giữ vì hàng giao chưa thành công — việc của khách là trả lời Sale, nói điều đó trước
  if (order.holdReasonPublic === "AWAITING_DELIVERY_DECISION" && mode !== "request") {
    return DELIVERY_DECISION_HOLD;
  }
  if (returnDays !== null) return returnWindowText(returnDays);
  if (mode === "cancel") {
    return "Quý khách có thể hủy đơn khi đơn chưa chuyển cho kho hoặc sản xuất. Cần đổi thông tin, hãy nhắn cho chúng tôi.";
  }
  if (mode === "request") return requestReason(order.status, order.holdReasonPublic).help;
  if (possible !== null) {
    return mayCancel
      ? "Cần hỏi về đơn này, Quý khách nhắn cho chúng tôi qua chat."
      : "Tài khoản này không tự hủy được đơn. Vui lòng nhắn cho chúng tôi.";
  }
  if (order.status === ORDER_STATUS_UNKNOWN) {
    return "Cần hủy hoặc thay đổi đơn này, Quý khách nhắn cho chúng tôi.";
  }
  if (isOrderTerminal(order.status)) {
    return "Cần hỏi về đơn này, Quý khách nhắn cho chúng tôi qua chat.";
  }
  const gone = order.status === "DELIVERED" ? "Đơn đã giao" : "Đơn đã được đóng gói hoặc giao đi";
  return `${gone} nên không thể hủy. Nếu cần trả hàng, Quý khách nhắn cho chúng tôi.`;
}

/**
 * What one may still ask of the order, cancelling a quiet action under it; the chat about it stands on the cover. The BE's
 * allowedActions decide what it will do — cancel at once or record a request Sales decide (since the
 * 4B rescope always a request: the order runs under a signed contract) — and the button says which.
 */
export function OrderHelpCard({
  order,
  onCancel,
  mayCancel,
  requestPending,
  returnable = false,
  windowDays = RETURN_WINDOW_DAYS,
}: OrderHelpCardProps) {
  const possible = cancellationOf(order, requestPending);
  const mode = mayCancel ? possible : null;
  // The closed request above it has just said why the order cannot be cancelled, and nothing else is left to ask here.
  if (
    order.cancellationRequest?.status === "EXPIRED" &&
    possible === null &&
    !returnable &&
    !order.holdReasonPublic &&
    !isOrderTerminal(order.status)
  ) {
    return null;
  }

  return (
    <section aria-labelledby="order-help-heading" className="desk-block text-note space-y-3">
      <h2 id="order-help-heading" className="text-support font-semibold">
        Cần hỗ trợ?
      </h2>
      <p className="text-pretty">
        {helpText(order, mode, possible, mayCancel, returnable ? windowDays : null)}
      </p>
      {requestPending && mode === "request" ? (
        <Notice title="Đã gửi yêu cầu hủy">
          Chúng tôi đang xem xét và sẽ liên hệ với Quý khách. Đơn giữ nguyên trạng thái cho đến khi
          có quyết định.
        </Notice>
      ) : null}
      {mode && !(requestPending && mode === "request") ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => onCancel(mode)}
          aria-label={`${mode === "cancel" ? "Hủy đơn hàng" : "Gửi yêu cầu hủy đơn hàng"} ${order.orderNumber}`}
        >
          {mode === "cancel" ? "Hủy đơn hàng" : "Gửi yêu cầu hủy"}
        </Button>
      ) : null}
    </section>
  );
}
