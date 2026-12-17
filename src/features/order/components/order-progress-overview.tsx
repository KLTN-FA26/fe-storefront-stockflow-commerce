"use client";

import type { ComponentProps } from "react";

import { shownBatches } from "../order-batch-progress";
import { useMyOrderProgress } from "../queries";
import { OrderBatchProgressCard } from "./order-batch-progress";
import { OrderStatusHero } from "./order-status-hero";

/**
 * The status hero and, under it, the order's progress by delivery batch from the BE. The batches
 * replace the hero's derived stepper once they are read; until then, and whenever the BE gives none
 * (404, a failed read, no batch), the derived stepper stays - the fallback, so the hero is never
 * empty. An order off the happy path (cancelled, returned) has no stepper, and its batches are not
 * asked for.
 */
export function OrderProgressOverview({
  orderId,
  progress,
  ...hero
}: ComponentProps<typeof OrderStatusHero> & { orderId: string }) {
  const batchProgress = useMyOrderProgress(orderId, progress !== null);
  const batches = progress === null ? [] : shownBatches(batchProgress.data);
  return (
    <>
      <OrderStatusHero {...hero} progress={batches.length > 0 ? null : progress} />
      <OrderBatchProgressCard batches={batches} />
    </>
  );
}
