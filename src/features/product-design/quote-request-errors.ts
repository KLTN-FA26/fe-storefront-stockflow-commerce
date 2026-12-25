import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { notMergeableText } from "@/lib/domain/quote-merge-ask";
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
  QUOTE_REQUEST_ADDRESS_INVALID: L.addressInvalid,
  QUOTE_REQUEST_DESIGN_ALREADY_ASKED: L.alreadyAsked,
  // A closed project asks over its approved designs only; the dialog unchecks the others it names.
  DESIGN_PROJECT_ARCHIVED: "Dự án đã đóng nên chỉ yêu cầu báo giá được cho bản đã duyệt.",
  DESIGN_QUOTE_REQUEST_CLOSED: "Yêu cầu báo giá này đã đóng. Trang đã tải lại yêu cầu mới nhất.",
  QUOTE_REQUEST_ALREADY_QUOTED:
    "Chúng tôi đã lập báo giá cho yêu cầu này nên không sửa được nữa. Khi nhận báo giá, Quý khách có thể yêu cầu sửa.",
  // Flow audit §4.3–§4.5: the merge refusals; TARGET_INVALID is worded by its reason (below).
  QUOTE_MERGE_TARGET_CHANGED: M.targetChanged(null),
  QUOTE_MERGE_ASK_NOT_PENDING: M.notPending,
  QUOTE_LEGACY_NO_MERGE: notMergeableText("LEGACY"),
  QUOTE_MERGE_CONVERT_FIRST: notMergeableText("ACCEPTED_CONVERT_FIRST"),
};

export function describeQuoteRequestError(error: unknown): string {
  if (hasErrorCode(error, "QUOTE_MERGE_TARGET_INVALID")) return mergeRefusalMessage(error);
  return describeBeRefusal(error, QUOTE_MESSAGE_BY_CODE);
}

/** 409 QUOTE_MERGE_TARGET_INVALID names why in `details.reason` (BE MergeTargets). */
export function mergeRefusalMessage(error: unknown): string {
  const reason =
    error instanceof ApiError && typeof error.details?.reason === "string"
      ? error.details.reason
      : null;
  if (error instanceof ApiError && error.code === "QUOTE_LEGACY_NO_MERGE")
    return notMergeableText("LEGACY");
  return notMergeableText(reason);
}

/** "Rút yêu cầu gộp" refused: decided already, or SEPARATE while the address has a request open. */
export function describeMergeWithdrawalError(error: unknown): string {
  if (
    hasErrorCode(error, "QUOTE_REQUEST_DESIGN_ALREADY_ASKED") &&
    error instanceof ApiError &&
    error.details?.reason === "SAME_ADDRESS_HAS_ONE_REQUEST"
  )
    return M.separateTaken;
  return describeQuoteRequestError(error);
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
export type QuoteFieldErrors = {
  cartons?: string;
  desiredDeliveryDate?: string;
  /** Kế hoạch 2 §C: the list of dates (`desiredDeliveryDates`), and each date by its index. */
  deliveryDatesList?: string;
  deliveryDates?: ReadonlyMap<number, string>;
  /** HOP-DONG-API 18/12 §10: `desiredBatchCount`. */
  desiredBatchCount?: string;
  deliveryAddressId?: string;
  whenAlreadyAsked?: string | undefined;
};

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
    ...(fields.deliveryAddressId ? { deliveryAddressId: fields.deliveryAddressId } : {}),
    ...(fields.whenAlreadyAsked.get(0) ? { whenAlreadyAsked: fields.whenAlreadyAsked.get(0) } : {}),
    ...(fields.desiredDeliveryDate ? { desiredDeliveryDate: fields.desiredDeliveryDate } : {}),
    ...(fields.deliveryDatesList ? { deliveryDatesList: fields.deliveryDatesList } : {}),
    ...(fields.deliveryDates.size ? { deliveryDates: fields.deliveryDates } : {}),
    ...(fields.desiredBatchCount ? { desiredBatchCount: fields.desiredBatchCount } : {}),
  };
  return found.cartons ||
    found.desiredDeliveryDate ||
    found.desiredBatchCount ||
    found.deliveryDatesList ||
    found.deliveryDates ||
    found.deliveryAddressId ||
    found.whenAlreadyAsked
    ? found
    : null;
}

/** The field errors of a refused project request, `lines[i]` being the i-th line SENT. */
export type ProjectQuoteFieldErrors = {
  desiredDeliveryDate?: string;
  /** `desiredDeliveryDates` itself (too many, a duplicate) and each of its dates by index. */
  deliveryDatesList?: string;
  deliveryDates: ReadonlyMap<number, string>;
  desiredBatchCount?: string;
  /** By index in the request's `lines`. */
  cartons: ReadonlyMap<number, string>;
  deliveryAddressId?: string;
  whenAlreadyAsked: ReadonlyMap<number, string>;
};

const LINE_CARTONS = /^lines\[(\d+)\]\.cartons$/;

export function projectQuoteFieldErrorsOf(error: unknown): ProjectQuoteFieldErrors | null {
  if (!(error instanceof ApiError)) return null;
  let desiredDeliveryDate: string | undefined;
  let deliveryDatesList: string | undefined;
  let desiredBatchCount: string | undefined;
  const deliveryDates = new Map<number, string>();
  const cartons = new Map<number, string>();
  const whenAlreadyAsked = new Map<number, string>();
  let deliveryAddressId: string | undefined;
  for (const { field, message } of error.fieldErrorDetails) {
    const name = field.replace(/^quoteRequest\./, "");
    if (name === "desiredDeliveryDate") desiredDeliveryDate = message;
    if (name === "desiredDeliveryDates") deliveryDatesList = message;
    if (name === "desiredBatchCount") desiredBatchCount = message;
    const date = /^desiredDeliveryDates\[(\d+)\]$/.exec(name);
    if (date) deliveryDates.set(Number(date[1]), message);
    if (name === "deliveryAddressId") deliveryAddressId = message;
    const choice = /^lines\[(\d+)\]\.whenAlreadyAsked$/.exec(name);
    if (choice) whenAlreadyAsked.set(Number(choice[1]), message);
    const line = LINE_CARTONS.exec(name);
    if (line) cartons.set(Number(line[1]), message);
  }
  if (
    !desiredDeliveryDate &&
    !deliveryDatesList &&
    !desiredBatchCount &&
    deliveryDates.size === 0 &&
    !deliveryAddressId &&
    cartons.size === 0 &&
    whenAlreadyAsked.size === 0
  )
    return null;
  return {
    ...(desiredDeliveryDate ? { desiredDeliveryDate } : {}),
    ...(deliveryDatesList ? { deliveryDatesList } : {}),
    ...(desiredBatchCount ? { desiredBatchCount } : {}),
    deliveryDates,
    ...(deliveryAddressId ? { deliveryAddressId } : {}),
    cartons,
    whenAlreadyAsked,
  };
}

/** The date fields of a form a refusal names: the one date, the list, or a date of the list. */
export type DateFieldName =
  "desiredDeliveryDate" | "deliveryDates" | `deliveryDates.${number}` | "desiredBatchCount";

/**
 * Where a refusal's date errors go (kế hoạch 2 §C). With the list on, the BE's `desiredDeliveryDate`
 * is its first date, so it goes under the list's first row; the list is sent sorted, as the form
 * keeps it, so `desiredDeliveryDates[i]` is row i.
 */
export function dateRefusalsOf(
  found: Pick<
    QuoteFieldErrors,
    "desiredDeliveryDate" | "deliveryDatesList" | "deliveryDates" | "desiredBatchCount"
  >,
  multiple: boolean | undefined,
): Array<[DateFieldName, string]> {
  const out: Array<[DateFieldName, string]> = [];
  if (found.desiredDeliveryDate)
    out.push([multiple ? "deliveryDates.0" : "desiredDeliveryDate", found.desiredDeliveryDate]);
  if (found.deliveryDatesList) out.push(["deliveryDates", found.deliveryDatesList]);
  // With the list on, the count is the dates': a refusal of it reads under the list.
  if (found.desiredBatchCount)
    out.push([multiple ? "deliveryDates" : "desiredBatchCount", found.desiredBatchCount]);
  for (const [index, message] of found.deliveryDates ?? []) {
    out.push([`deliveryDates.${index}`, message]);
  }
  return out;
}
