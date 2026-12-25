import type { CreditRequest, CreditRequestStatus } from "./schemas";

/**
 * Credit request lifecycle (kltn-docs 15 §4.3 steps 9–11a; BE `CreditRequestStatus`): the customer files → SUBMITTED;
 * Sales' opinion → PENDING_APPROVAL; the accountant → APPROVED / REJECTED; whoever filed it may withdraw while open.
 * UI-only — the BE re-checks (CREDIT_REQUEST_NOT_FILER, CREDIT_REQUEST_INVALID_TRANSITION).
 */
export const CREDIT_REQUEST_TRANSITIONS = {
  SUBMITTED: ["PENDING_APPROVAL", "WITHDRAWN"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "WITHDRAWN"],
  APPROVED: [],
  REJECTED: [],
  WITHDRAWN: [],
  UNKNOWN: [],
} as const satisfies Record<CreditRequestStatus, readonly CreditRequestStatus[]>;

/** Where a request stands, as the customer reads it: who looks at it in our office is not theirs to follow. */
export const CREDIT_REQUEST_STATUS_LABELS: Record<CreditRequestStatus, string> = {
  SUBMITTED: "Đang xem xét",
  PENDING_APPROVAL: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Không được duyệt",
  WITHDRAWN: "Đã rút",
  UNKNOWN: "Đang cập nhật",
};

export type CreditRequestAction = "withdraw" | "attach";

export function isOpen(status: CreditRequestStatus): boolean {
  return status === "SUBMITTED" || status === "PENDING_APPROVAL";
}

/** A request Sales filed for the customer is Sales' to withdraw (BE CREDIT_REQUEST_NOT_FILER). */
export function allowedCreditRequestActions(
  request: Pick<CreditRequest, "status" | "source">,
): CreditRequestAction[] {
  if (!isOpen(request.status)) return [];
  return request.source === "PORTAL" ? ["withdraw", "attach"] : ["attach"];
}
