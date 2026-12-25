"use client";

import type { ComponentProps } from "react";

import type { OrderDisplayGroup } from "../lifecycle";
import { shownBatches } from "../order-batch-progress";
import { useMyOrderProgress } from "../queries";
import { OrderBatchProgressCard, OrderBatchProgressSkeleton } from "./order-batch-progress";
import { OrderStatusHero } from "./order-status-hero";

/**
 * Groups whose place the batches' own stages already show. The others say something the stages do not
 * (a contract being changed, goods not in stock, a return being decided), so their hero stays.
 */
const TOLD_BY_BATCHES: ReadonlySet<OrderDisplayGroup> = new Set<OrderDisplayGroup>([
  "AWAITING_PAYMENT",
  "CONFIRMED",
  "IN_PRODUCTION",
  "PREPARING",
  "SHIPPING",
  "DELIVERED",
  "COMPLETED",
  "CLOSED",
]);

/**
 * The order's progress by delivery batch from the BE. The batches already say how far the order has
 * come, so the status hero is left out beside them unless it adds something (the order is on hold, the
 * contract waits on something). While the batches are read a skeleton holds the card's place; when the
 * BE gives none (404, a failed read, no batch) the hero with its derived stepper is the fallback, so
 * the progress is never empty. An order off the happy path (cancelled, returned) has only the hero, and
 * its batches are not asked for.
 */
export function OrderProgressOverview({
  orderId,
  progress,
  ...hero
}: ComponentProps<typeof OrderStatusHero> & { orderId: string }) {
  const batchProgress = useMyOrderProgress(orderId, progress !== null);
  const batches = progress === null ? [] : shownBatches(batchProgress.data);
  const reading = progress !== null && batchProgress.isPending;
  const batchesTell = reading || batches.length > 0;
  const heroRepeats =
    batchesTell &&
    TOLD_BY_BATCHES.has(hero.group) &&
    !hero.holdReason &&
    !hero.waitingHint &&
    !hero.action;
  return (
    <>
      {heroRepeats ? null : <OrderStatusHero {...hero} progress={batchesTell ? null : progress} />}
      {reading ? <OrderBatchProgressSkeleton /> : <OrderBatchProgressCard batches={batches} />}
    </>
  );
}
