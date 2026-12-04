import { z } from "zod";

import {
  NOT_MERGEABLE_FALLBACK,
  NOT_MERGEABLE_REASON_LABELS,
  QUOTE_MERGE_LABELS as L,
} from "@/constants/quote-merge";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// A customer's ask to merge designs into a live quote (flow audit 2026-12-03 §4.1, BE
// DesignProjectQuoteRequestResponse.Merge). Shared by the project page, the quote page and the chat
// card (features must not import each other), so the three read one shape and say one sentence.

/** BE MergeAsk.State: PENDING waits for Sales; the other three are decided. */
export const MERGE_ASK_STATES = ["PENDING", "ABSORBED", "DECLINED", "WITHDRAWN"] as const;
export const mergeAskStateSchema = tolerantEnum(MERGE_ASK_STATES);

/** How the customer takes a waiting ask back (§4.5). */
export const MERGE_WITHDRAWAL_MODES = ["CLOSE", "SEPARATE"] as const;
export const mergeWithdrawalModeSchema = z.enum(MERGE_WITHDRAWAL_MODES);
export type MergeWithdrawalMode = z.infer<typeof mergeWithdrawalModeSchema>;

/**
 * The merge block of a request; absent on an ordinary request. A quote's number reaches the customer
 * only once that quote was sent (the BE nulls it otherwise), so every number is `.nullish()`.
 */
export const quoteMergeAskDtoSchema = z.object({
  quoteId: beId(),
  quoteNumber: z.string().nullish(),
  state: mergeAskStateSchema,
  mergedIntoQuoteId: beId().nullish(),
  mergedIntoQuoteNumber: z.string().nullish(),
  declineReason: z.string().nullish(),
  decidedAt: z.string().nullish(),
  onExisting: z.record(z.string(), z.string()).nullish(),
});
export type QuoteMergeAsk = z.infer<typeof quoteMergeAskDtoSchema>;

/** The bare request the quote page and the chat card read: its id, status, project and merge. */
export const mergeAskRequestDtoSchema = z.object({
  id: beId(),
  projectId: beId(),
  status: z.string(),
  closeReason: z.string().nullish(),
  lines: z.array(z.object({ designId: beId(), designName: z.string() })).catch([]),
  merge: quoteMergeAskDtoSchema.nullish(),
});
export type MergeAskRequest = z.infer<typeof mergeAskRequestDtoSchema>;

export const isPendingMergeAsk = (request: { merge?: QuoteMergeAsk | null | undefined }) =>
  request.merge?.state === "PENDING";

/** The waiting merge ask that names `quoteId`, if any (at most one per quote, BE uk_..._merge_pending). */
export const pendingMergeAskOn = <T extends { merge?: QuoteMergeAsk | null | undefined }>(
  requests: readonly T[] | undefined,
  quoteId: string,
): T | null =>
  requests?.find((request) => isPendingMergeAsk(request) && request.merge?.quoteId === quoteId) ??
  null;

/** What became of a merge ask, in one line; null for an ordinary request. */
export function mergeAskSummary(
  merge:
    | {
        state: string;
        quoteNumber?: string | null | undefined;
        mergedIntoQuoteNumber?: string | null | undefined;
        intoQuoteNumber?: string | null | undefined;
        declineReason?: string | null | undefined;
      }
    | null
    | undefined,
): { state: QuoteMergeAsk["state"]; text: string; reason: string | null } | null {
  if (!merge) return null;
  switch (merge.state) {
    case "PENDING":
      return { state: merge.state, text: L.waiting(merge.quoteNumber), reason: null };
    case "ABSORBED":
      return {
        state: merge.state,
        text: L.merged(merge.intoQuoteNumber ?? merge.mergedIntoQuoteNumber ?? merge.quoteNumber),
        reason: null,
      };
    case "DECLINED":
      return { state: merge.state, text: L.declined, reason: merge.declineReason ?? null };
    case "WITHDRAWN":
      return { state: merge.state, text: L.withdrawn, reason: null };
    default:
      return null;
  }
}

/** Why a quote takes no merge now, in the customer's words (BE MergeTargets reasons). */
export const notMergeableText = (reason: string | null | undefined) =>
  (reason && NOT_MERGEABLE_REASON_LABELS[reason]) || NOT_MERGEABLE_FALLBACK;
