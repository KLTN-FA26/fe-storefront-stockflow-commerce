"use client";

import { Check, RotateCcw } from "lucide-react";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { skuAnswerMeta, skuTitle, type SampleAnswer, type SampleSku } from "@/lib/print-samples";

import { SampleMediaStrip } from "@/components/storefront/print-sample-media/sample-media-strip";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { UseFormRegisterReturn } from "react-hook-form";

interface SampleSkuBlockProps {
  roundId: string;
  sku: SampleSku;
  /** The round waits for the customer and this SKU has photos to judge (else the buttons are not offered). */
  answerable: boolean;
  /** No photo of its own nor a general one: nothing to approve on yet. */
  noPhotos: boolean;
  chosen: SampleAnswer | "";
  onChoose: (answer: SampleAnswer | "") => void;
  note: UseFormRegisterReturn;
  noteError?: string | undefined;
}

const CHOICE = "min-h-11 flex-1 rounded-[var(--r-md)] px-4 sm:flex-none";

/** One product of the round (D137): its name and code, its photos, and the customer's answer or the two choices. */
export function SampleSkuBlock({
  roundId,
  sku,
  answerable,
  noPhotos,
  chosen,
  onChoose,
  note,
  noteError,
}: SampleSkuBlockProps) {
  const title = skuTitle(sku);
  const answered = skuAnswerMeta(sku.answer);
  const noteId = `sample-note-${sku.productionOrderLineId}`;
  return (
    <section
      aria-label={title}
      className={cn(
        "border-border-default bg-bg-surface space-y-3 rounded-[var(--r-lg)] border p-[var(--card-pad)]",
        chosen === "APPROVED" && "border-positive",
        chosen === "REPRINT_REQUESTED" && "border-info",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-ink-primary font-semibold break-words">{title}</h3>
          {sku.sku ? (
            <p className="text-ink-tertiary text-xs">
              {L.skuCode}: <span className="font-mono tabular-nums">{sku.sku}</span>
            </p>
          ) : null}
        </div>
        {answered ? <ToneBadge label={answered.label} tone={answered.tone} size="sm" /> : null}
      </header>
      <SampleMediaStrip roundId={roundId} title={title} media={sku.media} />
      {noPhotos && !answered ? <p className="text-ink-secondary text-sm">{L.noMedia}</p> : null}
      {answered && sku.note ? (
        <p className="text-ink-secondary text-sm">
          {L.yourNote}: <span className="text-ink-primary">{sku.note}</span>
        </p>
      ) : null}
      {answerable && !answered ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label={title}>
            <Button
              type="button"
              variant={chosen === "APPROVED" ? "default" : "outline"}
              aria-pressed={chosen === "APPROVED"}
              className={CHOICE}
              onClick={() => onChoose(chosen === "APPROVED" ? "" : "APPROVED")}
            >
              <Check aria-hidden />
              {L.approve}
            </Button>
            <Button
              type="button"
              variant={chosen === "REPRINT_REQUESTED" ? "default" : "outline"}
              aria-pressed={chosen === "REPRINT_REQUESTED"}
              className={CHOICE}
              onClick={() => onChoose(chosen === "REPRINT_REQUESTED" ? "" : "REPRINT_REQUESTED")}
            >
              <RotateCcw aria-hidden />
              {L.reprint}
            </Button>
          </div>
          {chosen === "REPRINT_REQUESTED" ? (
            <div className="space-y-1.5">
              <Label htmlFor={noteId} className="text-sm font-medium">
                {L.noteLabel}
              </Label>
              <Textarea
                id={noteId}
                rows={3}
                maxLength={PRINT_SAMPLE_CONFIG.noteMax}
                placeholder={L.notePlaceholder}
                aria-invalid={noteError ? true : undefined}
                aria-describedby={noteError ? `${noteId}-error` : undefined}
                {...note}
              />
              {noteError ? (
                <p id={`${noteId}-error`} role="alert" className="text-danger-ink text-sm">
                  {noteError}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
