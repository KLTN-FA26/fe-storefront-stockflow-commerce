"use client";

import { useState } from "react";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { mergeAskSummary } from "@/lib/domain/quote-merge-ask";
import { MERGE_ASK_TONES } from "@/lib/domain/status-map";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { ToneBadge } from "./tone-badge";

import type { MergeWithdrawalMode } from "@/lib/domain/quote-merge-ask";

// A customer's merge ask (flow audit 2026-12-03 §4) where the project page, the quote page and the
// chat card show it: what became of it, and "Rút yêu cầu gộp" while it waits. Data and mutations
// come from the caller.

/** "Chờ Sale thêm vào QT-…", "Đã gộp vào báo giá QT-…", or Sales' reason for declining it. */
export function MergeAskStatus({ merge }: { merge: Parameters<typeof mergeAskSummary>[0] }) {
  const summary = mergeAskSummary(merge);
  if (!summary) return null;
  return (
    <div className="grid gap-1 text-sm" data-merge-state={summary.state}>
      <ToneBadge
        size="sm"
        tone={MERGE_ASK_TONES[summary.state] ?? "neutral"}
        label={summary.text}
      />
      {summary.state === "PENDING" ? <p className="text-ink-secondary">{M.waitingHint}</p> : null}
      {summary.reason ? (
        <p className="text-ink-secondary break-words">
          <span className="text-ink-primary font-medium">{M.declinedReason}: </span>
          {summary.reason}
        </p>
      ) : null}
    </div>
  );
}

const MODES: ReadonlyArray<{ mode: MergeWithdrawalMode; label: string; hint: string }> = [
  { mode: "CLOSE", label: M.withdrawClose, hint: M.withdrawCloseHint },
  { mode: "SEPARATE", label: M.withdrawSeparate, hint: M.withdrawSeparateHint },
];

/**
 * "Rút yêu cầu gộp" (§4.5): the button and its dialog, CLOSE or SEPARATE chosen explicitly. A
 * refusal (`error`, already worded) stays under the choice.
 */
export function MergeWithdrawal({
  quoteNumber,
  pending,
  error,
  onWithdraw,
}: {
  quoteNumber: string | null | undefined;
  pending: boolean;
  error: string | null;
  onWithdraw: (mode: MergeWithdrawalMode, done: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<MergeWithdrawalMode | "">("");
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 rounded-[var(--r-md)] px-4"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        {M.withdraw}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-[var(--r-xl)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{M.withdrawTitle(quoteNumber)}</DialogTitle>
            <DialogDescription>{M.withdrawHint}</DialogDescription>
          </DialogHeader>
          <RadioGroup
            aria-label={M.withdraw}
            value={mode}
            onValueChange={(value) => setMode(value as MergeWithdrawalMode)}
            disabled={pending}
          >
            {MODES.map((choice) => (
              <div key={choice.mode} className="flex min-h-11 items-start gap-2 py-1">
                <RadioGroupItem id={"merge-withdrawal-" + choice.mode} value={choice.mode} />
                <Label htmlFor={"merge-withdrawal-" + choice.mode} className="grid flex-1 gap-0.5">
                  <span>{choice.label}</span>
                  <span className="text-ink-tertiary text-xs font-normal">{choice.hint}</span>
                </Label>
              </div>
            ))}
          </RadioGroup>
          {error ? (
            <div role="alert">
              <Alert tone="danger">{error}</Alert>
            </div>
          ) : null}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              {M.withdrawCancel}
            </Button>
            <Button
              type="button"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              disabled={pending || !mode}
              onClick={() => {
                if (mode) onWithdraw(mode, () => setOpen(false));
              }}
            >
              {pending ? M.withdrawing : M.withdrawConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
