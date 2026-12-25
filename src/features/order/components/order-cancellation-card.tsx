import { ToneBadge } from "@/components/storefront/tone-badge";
import { formatDate, formatDateTime } from "@/lib/format/date";

import { CANCELLATION_REASON_LABEL, CANCELLATION_REQUEST_META } from "../labels";
import type { CancellationRequest } from "../types";

/**
 * The customer's cancellation request once it is no longer waiting: decided by Sales (accepted or
 * not) or closed by the system because the order moved on (EXPIRED). A waiting request is shown
 * by the help card, where the customer asked for it.
 */
export function OrderCancellationCard({
  request,
  leftAt,
}: {
  request: CancellationRequest;
  /** When the first goods of the order left the warehouse. */
  leftAt?: string | null | undefined;
}) {
  const meta = CANCELLATION_REQUEST_META[request.status];
  if (request.status === "EXPIRED") {
    // Its times and its reason are in the order's history: nothing about it is open.
    const left =
      leftAt && Date.parse(leftAt) <= Date.parse(request.decidedAt ?? leftAt) ? leftAt : null;
    return (
      <section
        aria-labelledby="order-cancellation-heading"
        className="desk-block text-note space-y-2"
      >
        <h2 id="order-cancellation-heading" className="text-support font-semibold">
          Yêu cầu hủy đơn đã đóng
        </h2>
        <p className="text-pretty tabular-nums">
          {left
            ? `Hàng đã rời kho ngày ${formatDate(left)} trước khi yêu cầu được duyệt.`
            : meta.note}
        </p>
      </section>
    );
  }
  const answer = request.decisionNote?.trim();
  const reason =
    request.reasonCode && request.reasonCode !== "UNKNOWN"
      ? CANCELLATION_REASON_LABEL[request.reasonCode]
      : null;

  return (
    <section
      aria-labelledby="order-cancellation-heading"
      className="desk-block text-note space-y-2"
    >
      <h2
        id="order-cancellation-heading"
        className="text-support flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold"
      >
        Yêu cầu hủy đơn <ToneBadge size="sm" label={meta.label} tone={meta.tone} />
      </h2>
      <p className="text-pretty">{meta.note}</p>
      <dl className="text-ink-secondary space-y-1">
        <div>
          Gửi lúc <dd className="inline tabular-nums">{formatDateTime(request.requestedAt)}</dd>
        </div>
        {request.decidedAt ? (
          <div>
            Trả lời lúc <dd className="inline tabular-nums">{formatDateTime(request.decidedAt)}</dd>
          </div>
        ) : null}
        {request.note ? (
          <div>
            Lý do Quý khách nêu: <dd className="text-ink-primary inline">{request.note}</dd>
          </div>
        ) : reason ? (
          <div>
            Lý do: <dd className="text-ink-primary inline">{reason}</dd>
          </div>
        ) : null}
        {answer ? (
          <div>
            Chúng tôi trả lời: <dd className="text-ink-primary inline">{answer}</dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
