"use client";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { skuAnswerMeta, skuTitle } from "@/lib/print-samples";

import { SampleMediaStrip } from "@/components/storefront/print-sample-media/sample-media-strip";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";

import type { SampleCardSku } from "../../sample-card-skus";

interface SampleCardSkuRowProps {
  roundId: string;
  sku: SampleCardSku;
  /** The card offers APPROVE / REQUEST_REPRINT and this SKU still waits. */
  canApprove: boolean;
  canReprint: boolean;
  pending: boolean;
  onApprove: () => void;
  onReprint: () => void;
}

/** One SKU on the sample card (D137): name and code, a few thumbnails, and its answer or the two answers to give. */
export function SampleCardSkuRow({
  roundId,
  sku,
  canApprove,
  canReprint,
  pending,
  onApprove,
  onReprint,
}: SampleCardSkuRowProps) {
  const title = skuTitle(sku);
  const answered = skuAnswerMeta(sku.answer);
  return (
    <li className="border-border-default space-y-2 border-t pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-ink-primary font-medium break-words">{title}</p>
          {sku.sku && sku.sku !== title ? (
            <p className="text-ink-tertiary font-mono text-xs tabular-nums">{sku.sku}</p>
          ) : null}
        </div>
        {answered ? (
          <ToneBadge label={answered.label} tone={answered.tone} size="sm" className="shrink-0" />
        ) : null}
      </div>
      <SampleMediaStrip
        roundId={roundId}
        title={title}
        media={sku.media}
        max={PRINT_SAMPLE_CONFIG.cardThumbs}
        size="sm"
      />
      {answered && sku.note ? (
        <p className="text-ink-secondary text-xs">
          {L.yourNote}: {sku.note}
        </p>
      ) : null}
      {!answered && sku.media.length > 0 && (canApprove || canReprint) ? (
        <div className="flex flex-wrap gap-2">
          {canApprove ? (
            <Button
              type="button"
              disabled={pending}
              aria-label={`${L.card.approveSku} ${title}`}
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={onApprove}
            >
              {L.card.approveSku}
            </Button>
          ) : null}
          {canReprint ? (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              aria-label={`${L.card.reprintSku} ${title}`}
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={onReprint}
            >
              {L.card.reprintSku}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
