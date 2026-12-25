import { formatDate } from "@/lib/format/date";

import {
  OWNER_CHANGE_REQUEST_REASON_LABELS,
  OWNER_CHANGE_REQUEST_STATUS_LABELS,
} from "../lifecycle";

import type { OwnerChangeRequest } from "../schemas";

/** Where the latest request for another person stands: waiting, done, or refused with the reason given. */
export function ChangeRequestStatus({ request }: { request: OwnerChangeRequest }) {
  const reason =
    request.reason && request.reason !== "UNKNOWN"
      ? OWNER_CHANGE_REQUEST_REASON_LABELS[request.reason]
      : null;
  const answer = request.status === "REJECTED" ? request.decisionNote?.trim() : null;
  return (
    <div
      role="status"
      aria-label="Yêu cầu đổi người hỗ trợ gần nhất"
      className="border-border-default text-note mt-5 border-t pt-4 text-pretty"
    >
      <p className="font-semibold">
        Yêu cầu đổi người: {OWNER_CHANGE_REQUEST_STATUS_LABELS[request.status]}
      </p>
      <p className="text-ink-secondary">
        {request.createdAt ? `Gửi ngày ${formatDate(request.createdAt)}. ` : null}
        {reason ? `Lý do: ${reason}.` : null}
      </p>
      {request.status === "PENDING" ? (
        <p className="text-ink-secondary">
          Quản lý kinh doanh xem xét và báo kết quả cho Quý khách.
        </p>
      ) : null}
      {answer ? <p className="break-words">Phản hồi: {answer}</p> : null}
    </div>
  );
}
