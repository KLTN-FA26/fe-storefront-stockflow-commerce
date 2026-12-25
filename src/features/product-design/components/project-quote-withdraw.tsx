"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import {
  QUOTE_REQUEST_CHANGED,
  describeQuoteRequestError,
  isQuoteRequestClosed,
  isQuoteRequestConflict,
} from "../quote-request-errors";
import { useWithdrawProjectQuoteRequest } from "../quote-request-mutations";
import type { DesignProject, ProjectQuoteRequest } from "../types";
import { AskFirstDialog } from "./ask-first-dialog";
import { QuoteRereadNotices } from "./quote-reread-notices";
import { useQuoteRequestReread } from "./use-quote-request-reread";

/**
 * "Rút yêu cầu báo giá" (BR-25.3): the customer closes the project's open request themselves, after
 * a confirmation (`lines: []` with the `requestId` and `version` last read). A request that moved
 * on (409 `CONFLICT`, quoted, closed) is read again and the customer told
 * (`useQuoteRequestReread`). `button` sits with the paper's buttons, `notices` above them.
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
        variant="link"
        disabled={withdraw.isPending || reread.holding}
        onClick={() => setConfirming(true)}
      >
        {withdraw.isPending ? "Đang rút yêu cầu..." : "Rút yêu cầu"}
      </Button>
      <AskFirstDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Rút yêu cầu báo giá?"
        keep="Giữ yêu cầu"
        deed="Rút yêu cầu"
        onConfirm={confirm}
      >
        {`Yêu cầu của dự án “${project.name}” sẽ đóng và không có báo giá. Quý khách gửi yêu cầu mới lúc nào cũng được.`}
      </AskFirstDialog>
    </>
  ) : null;

  const notices = (
    <>
      <QuoteRereadNotices reread={reread} />
      {error && !movedOn ? (
        <p role="alert" className="text-note text-danger-ink text-pretty">
          {describeQuoteRequestError(error)}
        </p>
      ) : null}
    </>
  );

  return { button, notices };
}
