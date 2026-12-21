"use client";

import type { ComponentProps } from "react";

import { shownBatches } from "../order-batch-progress";
import { useMyOrderProgress } from "../queries";
import { OrderBatchProgressCard, OrderBatchProgressSkeleton } from "./order-batch-progress";
import { OrderStatusHero } from "./order-status-hero";

/**
 * The status hero and, under it, the order's progress by delivery batch from the BE. While the
 * batches are read a skeleton holds the card's place (no stepper that would vanish under the
 * customer's eyes); read, they show; when the BE gives none (404, a failed read, no batch) the hero's
 * derived stepper is the fallback, so the progress is never empty. An order off the happy path
 * (cancelled, returned) has no stepper, and its batches are not asked for.
 */
export function OrderProgressOverview({
  orderId,
  progress,
  ...hero
}: ComponentProps<typeof OrderStatusHero> & { orderId: string }) {
  const batchProgress = useMyOrderProgress(orderId, progress !== null);
  const batches = progress === null ? [] : shownBatches(batchProgress.data);
  const reading = progress !== null && batchProgress.isPending;
  return (
    <>
      <OrderStatusHero {...hero} progress={reading || batches.length > 0 ? null : progress} />
      {reading ? <OrderBatchProgressSkeleton /> : <OrderBatchProgressCard batches={batches} />}
    </>
  );
}
