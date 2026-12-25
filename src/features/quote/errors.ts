import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { ApiError } from "@/lib/api/error";
import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";
import { QUOTE_CARTONS_FIXED_MESSAGE } from "@/lib/domain/quote-acceptance";

/**
 * The BE words its quote refusals in Vietnamese and names the facts (the line, the MOQ, the date),
 * so a 4xx shows its `message` (plan §1.2, describeBeRefusal). Only the codes below get the FE's
 * own words: the ones whose text is not about the quote's content.
 */
const QUOTE_MESSAGE_BY_CODE: Record<string, string> = {
  QUOTE_BEING_REVISED: L.beingRevised,
  NOT_FOUND: "Không tìm thấy báo giá, hoặc báo giá không thuộc tài khoản của Quý khách.",
  CUSTOMER_NOT_FOUND: "Tài khoản chưa được liên kết với hồ sơ khách hàng.",
  OPTIMISTIC_LOCK: "Dữ liệu vừa thay đổi, đã tải lại. Hãy xem lại báo giá rồi thử lại.",
  // The PDF's 503: describeBeRefusal never shows the BE's own text for a 5xx.
  SELLER_PROFILE_UNAVAILABLE: "Chưa tạo được tệp PDF lúc này. Vui lòng thử lại sau.",
  // VC-16: the acceptance named other cartons than the offer; the answer is the same on every quote.
  QUOTE_ACCEPTANCE_CARTONS_FIXED: QUOTE_CARTONS_FIXED_MESSAGE,
};

export function describeQuoteError(error: unknown): string {
  return describeBeRefusal(error, QUOTE_MESSAGE_BY_CODE);
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

/**
 * The answer was refused because the quote moved on (INVALID_QUOTE_TRANSITION: Sale is revising it, or it was
 * withdrawn; OPTIMISTIC_LOCK: someone changed it): the mutation says it in a toast and re-reads the quote, so a form
 * shows nothing more for it (one message, not two).
 */
export const isToastedQuoteError = (error: unknown): boolean =>
  hasErrorCode(error, "QUOTE_BEING_REVISED") ||
  hasErrorCode(error, "INVALID_QUOTE_TRANSITION") ||
  hasErrorCode(error, "OPTIMISTIC_LOCK");

/** What a form shows inline of a refusal: nothing for one already said in a toast. */
export const inlineQuoteError = (error: unknown): string | undefined =>
  error && !isToastedQuoteError(error) ? describeQuoteError(error) : undefined;

/** The quote is missing or someone else's: the BE answers 404 NOT_FOUND for both. */
export const isQuoteNotFound = (error: unknown): error is ApiError =>
  hasErrorCode(error, "NOT_FOUND");
