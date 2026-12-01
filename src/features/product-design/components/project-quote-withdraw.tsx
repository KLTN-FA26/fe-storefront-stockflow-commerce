"use client";

import { useState } from "react";

import { Alert, ConfirmDialog } from "@/components/shared";
import { Button } from "@/components/ui/button";

import {
  QUOTE_REQUEST_CHANGED,
  describeQuoteRequestError,
  isQuoteRequestClosed,
  isQuoteRequestConflict,
} from "../quote-request-errors";
import { useWithdrawProjectQuoteRequest } from "../quote-request-mutations";
import type { DesignProject, ProjectQuoteRequest } from "../types";
import { ACTION_BUTTON } from "./quote-request-parts";
import { QuoteRereadNotices } from "./quote-reread-notices";
import { useQuoteRequestReread } from "./use-quote-request-reread";

/**
 * "Rút yêu cầu báo giá" (BR-25.3): the customer closes the project's open request themselves, after
 * a confirmation (`lines: []` with the `requestId` and `version` last read). A request that moved
 * on (409 `CONFLICT`, quoted, closed) is read again and the customer told
 * (`useQuoteRequestReread`). `button` sits with the section's buttons, `notices` under them.
 */
export function useProjectQuoteWithdraw(
  project: Pick<DesignProject, "id" | "name">,
  open: ProjectQuoteRequest | null,
) {
  const withdraw = useWithdrawProjectQuoteRequest(project.id);
  const reread = useQuoteRequestReread(project.id);
  const [confirming, setConfirming] = useState(false);
  const error = withdraw.error;
  const movedOn = isQuoteRequestConflict(error) || isQuoteRequestClosed(error);

  const confirm = () => {
    if (!open) return;
    reread.clearNotice();
    withdraw.mutate(
      { requestId: open.id, version: open.version },
      {
        onError: (refusal) => {
          if (isQuoteRequestConflict(refusal) || isQuoteRequestClosed(refusal)) {
            void reread.reread(
              isQuoteRequestConflict(refusal)
                ? QUOTE_REQUEST_CHANGED
                : describeQuoteRequestError(refusal),
            );
          }
        },
      },
    );
  };

  const button = open ? (
    <>
      <Button
        type="button"
        variant="outline"
        className={ACTION_BUTTON}
        disabled={withdraw.isPending || reread.holding}
        onClick={() => setConfirming(true)}
      >
        {withdraw.isPending ? "Đang rút yêu cầu..." : "Rút yêu cầu báo giá"}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Rút yêu cầu báo giá?"
        description={`Yêu cầu báo giá đang mở của dự án ${project.name} sẽ được đóng, Sale sẽ không lập báo giá cho yêu cầu này. Bạn có thể gửi yêu cầu mới sau.`}
        confirmLabel="Rút yêu cầu"
        cancelLabel="Giữ yêu cầu"
        onConfirm={confirm}
      />
    </>
  ) : null;

  const notices = (
    <>
      <QuoteRereadNotices reread={reread} />
      {error && !movedOn ? (
        <div role="alert">
          <Alert tone="danger">{describeQuoteRequestError(error)}</Alert>
        </div>
      ) : null}
    </>
  );

  return { button, notices };
}
