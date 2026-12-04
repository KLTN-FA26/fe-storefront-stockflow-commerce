import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { ApiError } from "@/lib/api/error";

import { quoteConflictsDetailsSchema } from "./quote-options-schemas";
import { mergeRefusalMessage } from "./quote-request-errors";

export function quotePreparationRefusal(error: unknown, targetNumber?: string | null) {
  if (!(error instanceof ApiError)) return null;
  const parsed =
    error.code === "QUOTE_REQUEST_DESIGN_ALREADY_ASKED"
      ? quoteConflictsDetailsSchema.safeParse(error.details)
      : null;
  return {
    conflicts: parsed?.success ? parsed.data.conflicts : null,
    destination:
      error.code === "QUOTE_MERGE_TARGET_CHANGED"
        ? M.targetChanged(targetNumber)
        : error.code === "QUOTE_MERGE_TARGET_INVALID" || error.code === "QUOTE_LEGACY_NO_MERGE"
          ? mergeRefusalMessage(error)
          : null,
    invalidAddress:
      error.code === "QUOTE_REQUEST_ADDRESS_INVALID" ||
      error.fieldErrorDetails.some(({ field }) =>
        /^(quoteRequest\.)?deliveryAddressId$/.test(field),
      ),
  };
}
