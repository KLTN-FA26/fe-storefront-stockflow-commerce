"use client";

import { Check, RotateCcw } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { skuAnswerMeta, skuTitle } from "@/lib/print-samples";
import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { SamplePhotos } from "./sample-photos";

import type { Good } from "../../goods";
import type { SampleCardSku as Sku } from "../../sample-card-skus";

export interface SampleAnswers {
  canApprove: boolean;
  canReprint: boolean;
  pending: boolean;
  /** Solid on the newest paper that waits for the customer; plain words where one button answers them all. */
  look: "default" | "outline" | "link";
  onApprove: () => void;
  onReprint: () => void;
}

/** The two answers to a sample, named after what they are given to. */
export function SampleAnswerButtons({ to, answers }: { to: string; answers: SampleAnswers }) {
  const { canApprove, canReprint, pending, look, onApprove, onReprint } = answers;
  return (
    <>
      {canApprove ? (
        <Button
          type="button"
          variant={look}
          disabled={pending}
          aria-label={`${L.approve} ${to}`.trim()}
          onClick={onApprove}
        >
          {pending ? "Đang gửi" : L.approve}
        </Button>
      ) : null}
      {canReprint ? (
        <Button
          type="button"
          variant={look === "link" ? "link" : "outline"}
          disabled={pending}
          aria-label={`${L.reprint} ${to}`.trim()}
          onClick={onReprint}
        >
          {L.reprint}
        </Button>
      ) : null}
    </>
  );
}

/** One SKU of the round (D137): its photographs large, its name, and its answer or the two answers to give. */
export function SampleCardSku({
  roundId,
  sku,
  said,
  alone,
  coded,
  answers,
}: {
  roundId: string;
  sku: Sku;
  /** What the order says of it. */
  said: Good["said"];
  /** The only one of the round: its photographs have the paper's whole width. */
  alone: boolean;
  /** Another of the round has the same name: only the code tells them apart. */
  coded: boolean;
  answers: SampleAnswers | null;
}) {
  const title = skuTitle(sku);
  const answered = skuAnswerMeta(sku.answer);
  const Mark = sku.answer === "APPROVED" ? Check : RotateCcw;
  return (
    <li className="min-w-0">
      <SamplePhotos
        roundId={roundId}
        title={title}
        said={said}
        media={sku.media}
        most={alone ? 3 : 1}
        className="h-56"
      />
      <div className="px-3">
        <p className="text-support mt-2.5 font-semibold text-pretty">{title}</p>
        {coded ? <p className="text-ink-secondary tabular-nums">{sku.sku}</p> : null}
        {answered ? (
          <p className="mt-1 flex items-center gap-2 font-medium">
            <Mark aria-hidden="true" className="size-4 shrink-0" />
            {answered.label}
          </p>
        ) : answers && (answers.canApprove || answers.canReprint) ? (
          <p
            className={cn(
              "flex flex-wrap items-center gap-x-5 gap-y-2",
              answers.look === "link" ? undefined : "mt-3",
            )}
          >
            <SampleAnswerButtons to={title} answers={answers} />
          </p>
        ) : null}
        {answered && sku.note ? (
          <p className="text-ink-secondary mt-1 text-pretty">
            {L.yourNote}: {sku.note}
          </p>
        ) : null}
      </div>
    </li>
  );
}
