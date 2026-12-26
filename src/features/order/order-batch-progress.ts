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

/** The printing is the first part of making the goods ready: the cover says "Đang sản xuất" while this stage runs. */
const STAGE_LABEL: Record<OrderProgressStage["key"], string> = {
  ...T.stages,
  PREPARING: "Sản xuất, chuẩn bị hàng",
};

/**
 * A stage in the words of its state. The BE ends SHIPPING as soon as the goods are on the road, and from then on stands at
 * DELIVERED until they are taken in: "Vận chuyển" ticked off and "Đã giao" as the present step would say they had come.
 */
function stageLabel({ key, state }: OrderProgressStage): string {
  if (key === "SHIPPING" && state === "DONE") return T.left;
  if (key === "DELIVERED" && state !== "DONE") return T.toReceive;
  return STAGE_LABEL[key];
}

/** The contract and the payment have sheets of their own: here they are told only while they hold the goods up. */
const holdsNothingUp = ({ key, state }: OrderProgressStage) =>
  (key === "CONTRACT" || key === "PAYMENT") && (state === "DONE" || state === "SKIPPED");

export function stageItems(batch: OrderProgressBatch): ProgressStepsItem[] {
  return batch.stages
    .filter((stage) => !holdsNothingUp(stage))
    .map((stage, index) => ({
      key: `${stage.key}-${index}`,
      label: stageLabel(stage),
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
