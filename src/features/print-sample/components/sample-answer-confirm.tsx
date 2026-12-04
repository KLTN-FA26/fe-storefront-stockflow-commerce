"use client";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import type { AnswerSummary } from "@/lib/print-samples";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SampleAnswerConfirmProps {
  summary: AnswerSummary;
  open: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * The step before sending: which SKUs are approved and which printed again. Approving starts mass printing, which
 * cannot be undone (SF-UX-25), and an answer once sent is final, so it is read back first.
 */
export function SampleAnswerConfirm({
  summary,
  open,
  pending,
  onCancel,
  onConfirm,
}: SampleAnswerConfirmProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next || pending ? undefined : onCancel())}>
      <DialogContent className="rounded-[var(--r-xl)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{L.confirmTitle}</DialogTitle>
          <DialogDescription>{L.confirmWarning}</DialogDescription>
        </DialogHeader>
        <dl className="space-y-2 text-sm">
          {summary.approved.length > 0 ? (
            <div>
              <dt className="text-positive-ink font-semibold">{L.confirmApproved}:</dt>
              <dd className="text-ink-primary">{summary.approved.join(", ")}</dd>
            </div>
          ) : null}
          {summary.reprint.length > 0 ? (
            <div>
              <dt className="text-info-ink font-semibold">{L.confirmReprint}:</dt>
              <dd className="text-ink-primary">{summary.reprint.join(", ")}</dd>
            </div>
          ) : null}
        </dl>
        {summary.untouched > 0 ? (
          <p className="text-ink-secondary text-sm">{L.confirmPending(summary.untouched)}</p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className="min-h-11 rounded-[var(--r-md)] px-4"
            onClick={onCancel}
          >
            {L.confirmBack}
          </Button>
          <Button
            type="button"
            disabled={pending}
            className="min-h-11 rounded-[var(--r-md)] px-4"
            onClick={onConfirm}
          >
            {pending ? L.submitting : L.confirmSend}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
