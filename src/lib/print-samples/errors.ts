import { PRINT_SAMPLE_MESSAGE_BY_CODE } from "@/constants/print-samples";
import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";

/** The customer's words for a refusal of the sample endpoints: the FE's own for the codes it knows, else the BE's. */
export function describePrintSampleError(error: unknown): string {
  return describeBeRefusal(error, PRINT_SAMPLE_MESSAGE_BY_CODE);
}

/** The round is another customer's, does not exist, or the customer is not ACTIVE (13 BR-03, BR-13): all 404. */
export const isPrintSampleNotFound = (error: unknown): boolean =>
  hasErrorCode(error, "SAMPLE_ROUND_NOT_FOUND");

/** Refusals meaning the page shows an out-of-date round: it is read again, never sent again on its own. */
export const isStalePrintSampleError = (error: unknown): boolean =>
  ["SAMPLE_ROUND_ANSWERED", "SAMPLE_ROUND_LINE_NOT_FOUND", "PRODUCTION_ORDER_STATUS_INVALID"].some(
    (code) => hasErrorCode(error, code),
  );
