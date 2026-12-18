import { ORDER_BATCH_PROGRESS_TEXT as T } from "@/constants/order-batch-progress-text";
import { formatDate } from "@/lib/format/date";

import type { ProgressStepsItem, ProgressStepsState } from "@/components/storefront/progress-steps";

import { batchWindow } from "./contract-labels";
import type {
  OrderProgress,
  OrderProgressBatch,
  OrderProgressStage,
} from "./order-progress-schemas";

const STATE: Record<OrderProgressStage["state"], ProgressStepsState> = {
  DONE: "done",
  CURRENT: "current",
  TODO: "todo",
  SKIPPED: "skipped",
  UNKNOWN: "todo",
};

/**
 * A done stage: the day it finished (BE OrderProgressSteps.stage: `at` = the last of its steps done).
 * A current or coming stage: the day it is expected ("Dự kiến 20/12/2026") - on a current stage the
 * BE's `at` is the day it began, which must not read as a day it was done. A late stage keeps its
 * expected day (now past); the batch's late dot says it is late. Skipped: nothing.
 */
export function stageDetail(stage: OrderProgressStage): string | null {
  if (stage.state === "DONE") return stage.at ? formatDate(stage.at) : null;
  if (stage.state === "SKIPPED") return null;
  return stage.expectedAt ? T.expected(formatDate(stage.expectedAt)) : null;
}

export function stageItems(batch: OrderProgressBatch): ProgressStepsItem[] {
  return batch.stages.map((stage, index) => ({
    key: `${stage.key}-${index}`,
    label: T.stages[stage.key],
    state: STATE[stage.state],
    detail: stageDetail(stage),
    emphasis: stage.yourTurn,
  }));
}

/** "Đợt 2"; the whole order (seq 0, no delivery batches) has no title of its own. */
export const batchTitle = (batch: Pick<OrderProgressBatch, "seq">): string | null =>
  batch.seq > 0 ? T.batch(batch.seq) : null;

/** The batch's delivery window, when the BE sends one. */
export const batchWindowText = (batch: OrderProgressBatch): string | null =>
  batch.windowStart || batch.windowEnd ? batchWindow(batch) : null;

/** Batches with stages to draw: what the card shows, and what makes the derived stepper step aside. */
export const shownBatches = (progress: OrderProgress | null | undefined): OrderProgressBatch[] =>
  (progress?.batches ?? []).filter((batch) => batch.stages.length > 0);
