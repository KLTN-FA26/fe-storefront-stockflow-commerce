import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";

import { batchDesignIdsDetailsSchema } from "./project-dtos";

// What a refused quote request says and where (plan WF-02 §1.2, §4): the BE words its refusals of a
// quote request in Vietnamese (PR #365), so a 4xx shows its `message`; field errors go under their
// field; 401/403/429, 5xx and a broken network keep the common Vietnamese text.

/** 409 `CONFLICT` on an edit: the request changed since it was read (BE PR #560); the dialog re-reads it. */
export const QUOTE_REQUEST_CHANGED = "Yêu cầu vừa thay đổi, vui lòng xem lại.";

/**
 * Words for the codes whose BE text names an enum or would read wrong here, and for what the
 * screen does about them. `DESIGN_NOT_APPROVED` (a draft never submitted) and `CUSTOMER_NOT_ACTIVE`
 * keep the BE's message (it names the status); a 404 here is a design or project the customer no
 * longer has.
 */
const QUOTE_MESSAGE_BY_CODE: Record<string, string> = {
  NOT_FOUND: "Không tìm thấy thiết kế hoặc dự án này. Hãy tải lại trang.",
  CONFLICT: QUOTE_REQUEST_CHANGED,
  // A closed project asks over its approved designs only; the dialog unchecks the others it names.
  DESIGN_PROJECT_ARCHIVED: "Dự án đã đóng nên chỉ yêu cầu báo giá được cho bản đã duyệt.",
  DESIGN_QUOTE_REQUEST_CLOSED: "Yêu cầu báo giá này đã đóng. Trang đã tải lại yêu cầu mới nhất.",
  QUOTE_REQUEST_ALREADY_QUOTED:
    "Sale đã lập báo giá cho yêu cầu này nên không sửa được nữa. Khi nhận báo giá, bạn có thể yêu cầu sửa báo giá.",
};

export function describeQuoteRequestError(error: unknown): string {
  return describeBeRefusal(error, QUOTE_MESSAGE_BY_CODE);
}

/** 409 `CUSTOMER_NOT_ACTIVE`: the account cannot ask for a quote now; asking again cannot help. */
export const isCustomerInactive = (error: unknown) => hasErrorCode(error, "CUSTOMER_NOT_ACTIVE");

/** 409 `CONFLICT` on an edit of the open request: its `version` is stale; re-read and edit again. */
export const isQuoteRequestConflict = (error: unknown) => hasErrorCode(error, "CONFLICT");

/**
 * The request edited is no longer open: Sales quoted it (409 `QUOTE_REQUEST_ALREADY_QUOTED`) or it
 * was closed (409 `DESIGN_QUOTE_REQUEST_CLOSED`). Editing it again cannot work; the page re-reads.
 */
export const isQuoteRequestClosed = (error: unknown) =>
  hasErrorCode(error, "QUOTE_REQUEST_ALREADY_QUOTED") ||
  hasErrorCode(error, "DESIGN_QUOTE_REQUEST_CLOSED");

/**
 * The designs a refused request names (`details.designIds`): those not approved in a closed
 * project (409 `DESIGN_PROJECT_ARCHIVED`), or drafts never submitted (409 `DESIGN_NOT_APPROVED`).
 * The project dialog unchecks them. Empty for any other error, or when the BE named none.
 */
export function refusedQuoteDesignIdsOf(error: unknown): string[] {
  if (
    !hasErrorCode(error, "DESIGN_PROJECT_ARCHIVED") &&
    !hasErrorCode(error, "DESIGN_NOT_APPROVED")
  ) {
    return [];
  }
  const parsed = batchDesignIdsDetailsSchema.safeParse(error.details);
  return parsed.success ? (parsed.data.designIds ?? []) : [];
}

/** A failure a second try may get past: the network, or the server (5xx). */
export const isTransientFailure = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500);

/** The fields of a quote request a refusal can name. */
export type QuoteFieldErrors = { cartons?: string; desiredDeliveryDate?: string };

/**
 * The field errors of one design's ask (`quote-request-lines` with its one line), under the form's
 * names: `lines[0].cartons` is `cartons`. Null when the refusal names neither field.
 */
export function quoteFieldErrorsOf(error: unknown): QuoteFieldErrors | null {
  const fields = projectQuoteFieldErrorsOf(error);
  if (!fields) return null;
  const cartons = fields.cartons.get(0);
  const found: QuoteFieldErrors = {
    ...(cartons ? { cartons } : {}),
    ...(fields.desiredDeliveryDate ? { desiredDeliveryDate: fields.desiredDeliveryDate } : {}),
  };
  return found.cartons || found.desiredDeliveryDate ? found : null;
}

/** The field errors of a refused project request, `lines[i]` being the i-th line SENT. */
export type ProjectQuoteFieldErrors = {
  desiredDeliveryDate?: string;
  /** By index in the request's `lines`. */
  cartons: ReadonlyMap<number, string>;
};

const LINE_CARTONS = /^lines\[(\d+)\]\.cartons$/;

export function projectQuoteFieldErrorsOf(error: unknown): ProjectQuoteFieldErrors | null {
  if (!(error instanceof ApiError)) return null;
  let desiredDeliveryDate: string | undefined;
  const cartons = new Map<number, string>();
  for (const { field, message } of error.fieldErrorDetails) {
    if (field === "desiredDeliveryDate") desiredDeliveryDate = message;
    const line = LINE_CARTONS.exec(field);
    if (line) cartons.set(Number(line[1]), message);
  }
  if (!desiredDeliveryDate && cartons.size === 0) return null;
  return { ...(desiredDeliveryDate ? { desiredDeliveryDate } : {}), cartons };
}
