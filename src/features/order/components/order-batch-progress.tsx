import { ORDER_BATCH_PROGRESS_TEXT as T } from "@/constants/order-batch-progress-text";
import { Skeleton } from "@/components/shared";
import { ProgressSteps } from "@/components/storefront/progress-steps";

import { batchTitle, batchWindowText, stageItems } from "../order-batch-progress";
import type { OrderProgressBatch } from "../order-progress-schemas";

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";

/** A late batch: a warning dot only (owner decision 18/12), its meaning read out for screen readers. */
function LateDot() {
  return (
    <span
      role="img"
      aria-label={T.late}
      title={T.late}
      className="bg-warning inline-block size-2.5 shrink-0 rounded-full"
    />
  );
}

function BatchRow({ batch }: { batch: OrderProgressBatch }) {
  const title = batchTitle(batch);
  const window = batchWindowText(batch);
  return (
    <li className="space-y-3 py-3 first:pt-0 last:pb-0">
      {title || window || batch.late ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {title ? <span className="text-ink-primary font-semibold">{title}</span> : null}
          {window ? <span className="text-ink-secondary tabular-nums">{window}</span> : null}
          {batch.late ? <LateDot /> : null}
        </div>
      ) : null}
      <ProgressSteps
        steps={stageItems(batch)}
        ariaLabel={T.stepsLabel(title ?? T.wholeOrder)}
        emphasisLabel={T.yourTurn}
      />
    </li>
  );
}

/**
 * The order's progress by delivery batch (BE GET /fulfillment/orders/me/{id}/progress): each batch's
 * five stages with the day each was reached or is expected, the stage that waits for the customer
 * marked. Takes what the overview read; draws nothing without a batch.
 */
export function OrderBatchProgressCard({ batches }: { batches: readonly OrderProgressBatch[] }) {
  if (batches.length === 0) return null;
  return (
    <section className={`${CARD} space-y-3`} aria-labelledby="order-batch-progress-heading">
      <h2
        id="order-batch-progress-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        {T.heading}
      </h2>
      <ul className="divide-border-default divide-y">
        {batches.map((batch) => (
          <BatchRow key={batch.batchId ?? `seq-${batch.seq}`} batch={batch} />
        ))}
      </ul>
    </section>
  );
}

/**
 * Holds the batch card's place while the batches are read, so the page does not jump when they
 * replace the hero's derived stepper: one batch's heading and five-stage row.
 */
export function OrderBatchProgressSkeleton() {
  return (
    <div role="status" aria-label={T.loading} className={`${CARD} space-y-3`}>
      <Skeleton className="h-5 w-32 rounded-[var(--r-md)]" />
      <Skeleton className="h-4 w-48 rounded-[var(--r-md)]" />
      <Skeleton className="h-14 w-full rounded-[var(--r-md)]" />
    </div>
  );
}
