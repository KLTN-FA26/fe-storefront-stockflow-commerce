import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/components/shared/Toast";
import type { ApiError } from "@/lib/api/error";
import { myPermissionKeys } from "@/lib/auth/my-permissions";
import { MERGE_ASKS_QUERY_ROOT, ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";
import { withdrawMergeAsk } from "@/lib/api/quote-merge-asks";
import type { MergeWithdrawalMode } from "@/lib/domain/quote-merge-ask";

import { acceptQuote, requestQuoteChanges } from "./api";
import { describeQuoteError } from "./errors";
import { quoteKeys } from "./queries";
import { isSupplement } from "./supplement";
import type { Quote, QuoteAcceptanceInput, QuoteChangeRequestInput } from "./types";

/**
 * What an answer to a quote re-reads, success or not: the quote and the list. A refusal for a
 * stale view — OPTIMISTIC_LOCK (someone changed it), QUOTE_EXPIRED, INVALID_QUOTE_TRANSITION —
 * means the cached quote is already out of date. OPTIMISTIC_LOCK and INVALID_QUOTE_TRANSITION are said in a toast and the
 * quote re-read; the answer is never sent again on its own (plan §1.4). A 403 re-reads the permissions.
 * Other refusals are shown inline by the caller.
 *
 * `changesOrder`: accepting a supplementary quote (QT-…-BSn) applies it to its order and contract in
 * the same BE transaction, so every order query (detail, contract, delivery schedule, list) is read
 * again — or the order page shows the old lines, totals and "cannot sign yet" strip until stale.
 */
function useQuoteAnswer<Input extends { quoteId: string }>(
  mutationFn: (input: Input) => Promise<Quote>,
  success: string,
  changesOrder = false,
) {
  const queryClient = useQueryClient();
  return useMutation<Quote, ApiError, Input>({
    mutationFn,
    onSuccess: (quote, { quoteId }) => {
      queryClient.setQueryData(quoteKeys.detail(quoteId), quote);
      toast.success(success);
    },
    onError: (error) => {
      if (error.code === "OPTIMISTIC_LOCK") toast.warning("Dữ liệu vừa thay đổi, đã tải lại");
      // beingRevised / withdrawn: the re-read below replaces the form, so the BE's sentence is said here.
      if (error.code === "INVALID_QUOTE_TRANSITION" || error.code === "QUOTE_BEING_REVISED")
        toast.info(describeQuoteError(error));
    },
    onSettled: (quote, error, { quoteId }) => {
      // A refusal returns no quote: the one on screen says whether it was a supplement.
      const answered = quote ?? queryClient.getQueryData<Quote>(quoteKeys.detail(quoteId));
      const orderChanged = changesOrder && answered !== undefined && isSupplement(answered);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: quoteKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: quoteKeys.detail(quoteId) }),
        orderChanged ? queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_ROOT }) : undefined,
        error?.status === 403
          ? queryClient.invalidateQueries({ queryKey: myPermissionKeys.all })
          : undefined,
      ]);
    },
  });
}

/** POST /quotes/{id}/acceptance. */
export const useAcceptQuote = () =>
  useQuoteAnswer<QuoteAcceptanceInput>(acceptQuote, "Đã chấp nhận báo giá", true);

/** POST /quotes/{id}/change-request. */
export const useRequestQuoteChanges = () =>
  useQuoteAnswer<QuoteChangeRequestInput>(requestQuoteChanges, "Đã gửi yêu cầu sửa báo giá");

/**
 * "Rút yêu cầu gộp" from the quote page (flow audit §4.5). Settled either way, the merge asks and
 * the quote are read again: a refusal means Sales decided meanwhile.
 */
export function useWithdrawQuoteMergeAsk(quoteId: string) {
  const queryClient = useQueryClient();
  return useMutation<unknown, ApiError, { requestId: string; mode: MergeWithdrawalMode }>({
    mutationFn: ({ requestId, mode }) => withdrawMergeAsk(requestId, mode),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: MERGE_ASKS_QUERY_ROOT }),
        queryClient.invalidateQueries({ queryKey: quoteKeys.detail(quoteId) }),
      ]),
  });
}
