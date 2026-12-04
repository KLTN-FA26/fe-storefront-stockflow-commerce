"use client";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { describeBeRefusal } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { pendingMergeAskOn } from "@/lib/domain/quote-merge-ask";

import { cn } from "@/lib/utils";
import { toast } from "@/components/shared/Toast";
import { MergeAskStatus, MergeWithdrawal } from "@/components/storefront/merge-ask";

import { useWithdrawQuoteMergeAsk } from "../mutations";
import { useProjectMergeAsks } from "../queries";

import { QUOTE_CARD } from "./quote-lines";

import type { Quote } from "../types";

/** Words for the withdrawal refusals; the BE's own text otherwise. */
const WITHDRAWAL_MESSAGES: Record<string, string> = {
  QUOTE_MERGE_ASK_NOT_PENDING: M.notPending,
  QUOTE_REQUEST_DESIGN_ALREADY_ASKED: M.separateTaken,
};

/**
 * The customer's merge ask waiting on this quote (flow audit §4.4, §4.5): "Chờ Sale thêm vào QT-…",
 * the designs asked and "Rút yêu cầu gộp". Read from the project's requests (the customer's copy of
 * the quote has no `pendingMergeAsks`); nothing when none waits or the read fails.
 */
export function QuoteMergeAskNotice({
  quote,
}: {
  quote: Pick<Quote, "id" | "projectId" | "supplement">;
}) {
  const asks = useProjectMergeAsks(quote.projectId);
  const withdraw = useWithdrawQuoteMergeAsk(quote.id);
  const offered = useHasPermission(PERM.designQuoteRequest);
  const ask =
    pendingMergeAskOn(asks.data, quote.id) ??
    (quote.supplement?.baseQuoteId
      ? pendingMergeAskOn(asks.data, quote.supplement.baseQuoteId)
      : null);
  if (!ask?.merge) return null;
  return (
    <section className={cn(QUOTE_CARD, "space-y-3")} aria-labelledby="quote-merge-ask-heading">
      <h2
        id="quote-merge-ask-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        {M.onQuoteWaiting}
      </h2>
      <MergeAskStatus merge={ask.merge} />
      <p className="text-ink-secondary text-sm">{M.onQuoteWaitingHint(ask.lines.length)}</p>
      <ul className="text-ink-primary grid gap-1 text-sm">
        {ask.lines.map((line) => (
          <li key={line.designId}>{line.designName}</li>
        ))}
      </ul>
      {offered ? (
        <MergeWithdrawal
          quoteNumber={ask.merge.quoteNumber}
          pending={withdraw.isPending}
          error={withdraw.error ? describeBeRefusal(withdraw.error, WITHDRAWAL_MESSAGES) : null}
          onWithdraw={(mode, done) =>
            withdraw.mutate(
              { requestId: ask.id, mode },
              {
                onSuccess: () => {
                  toast.success(M.withdrawnToast);
                  done();
                },
              },
            )
          }
        />
      ) : null}
    </section>
  );
}
