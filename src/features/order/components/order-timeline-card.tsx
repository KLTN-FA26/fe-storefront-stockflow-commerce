import { HistoryFold } from "@/components/storefront/desk/history-fold";
import { formatDateTime } from "@/lib/format/date";

import { CANCELLATION_REASON_LABEL } from "../labels";
import { ORDER_STATUS_GROUP_META } from "../lifecycle";
import { customerTimeline } from "../selectors";

import type { Order } from "../types";

interface Moment {
  at: string;
  label: string;
  reason?: string | undefined;
}

/** A request to cancel that nobody had to answer, as two more moments of the order. */
function closedRequest({ cancellationRequest: request }: Order): Moment[] {
  if (request?.status !== "EXPIRED") return [];
  const reason =
    request.note?.trim() ||
    (request.reasonCode && request.reasonCode !== "UNKNOWN"
      ? CANCELLATION_REASON_LABEL[request.reasonCode]
      : undefined);
  return [
    { at: request.requestedAt, label: "Quý khách gửi yêu cầu hủy đơn", reason },
    ...(request.decidedAt ? [{ at: request.decidedAt, label: "Yêu cầu hủy đơn đã đóng" }] : []),
  ];
}

/** The order's history in the customer's wording: one step per status group. */
export function OrderTimelineCard({ order, open = false }: { order: Order; open?: boolean }) {
  const steps: Moment[] = customerTimeline(order.timeline).map((step) => ({
    at: step.occurredAt,
    label: ORDER_STATUS_GROUP_META[step.statusGroup].label,
    reason: step.reasonCode ? CANCELLATION_REASON_LABEL[step.reasonCode] : undefined,
  }));
  const asked = closedRequest(order);
  const moments =
    asked.length > 0
      ? [...steps, ...asked].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      : steps;
  return (
    <HistoryFold
      title="Lịch sử đơn hàng"
      open={open}
      items={moments.map(({ at, label, reason }, index) => ({
        id: `${at}-${index}`,
        label,
        time: formatDateTime(at),
        ...(reason ? { description: `Lý do: ${reason}` } : {}),
      }))}
    />
  );
}
