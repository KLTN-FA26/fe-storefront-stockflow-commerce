"use client";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { toast } from "@/components/shared/Toast";
import { MergeAskStatus, MergeWithdrawal } from "@/components/storefront/merge-ask";

import { describeMergeWithdrawalError } from "../quote-request-errors";
import { useWithdrawMergeAsk } from "../quote-request-mutations";
import type { ProjectQuoteRequest } from "../types";

/**
 * A request that is a merge ask (flow audit §4.1), on the project page: that it waits for us, by its quote
 * with "Rút yêu cầu gộp" while it waits; merged, declined (with our reason) or withdrawn after.
 * Nothing for an ordinary request.
 */
export function ProjectMergeAsk({
  projectId,
  request,
  offered,
}: {
  projectId: string;
  request: ProjectQuoteRequest;
  /** The customer may change the project's requests (design-quote-requests:CREATE). */
  offered: boolean;
}) {
  const withdraw = useWithdrawMergeAsk(projectId);
  const merge = request.merge;
  if (!merge) return null;
  const waiting = merge.state === "PENDING" && request.status === "OPEN";
  return (
    <div className="grid gap-2">
      <MergeAskStatus merge={merge} />
      {merge.state === "DECLINED" && request.status === "OPEN" ? (
        <p className="text-ink-secondary text-note">{M.declinedNowRequest}</p>
      ) : null}
      {waiting && offered ? (
        <div>
          <MergeWithdrawal
            quoteNumber={merge.quoteNumber}
            pending={withdraw.isPending}
            error={withdraw.error ? describeMergeWithdrawalError(withdraw.error) : null}
            onWithdraw={(mode, done) =>
              withdraw.mutate(
                { requestId: request.id, mode },
                {
                  onSuccess: () => {
                    toast.success(M.withdrawnToast);
                    done();
                  },
                },
              )
            }
          />
        </div>
      ) : null}
    </div>
  );
}
