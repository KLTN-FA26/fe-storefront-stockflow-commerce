import { ORDER_BATCH_PROGRESS_TEXT as T } from "@/constants/order-batch-progress-text";
import { Skeleton } from "@/components/shared";
import { ProgressSteps } from "@/components/storefront/progress-steps";

import { batchTitle, batchWindowText, stageItems } from "../order-batch-progress";
import type { OrderProgressBatch } from "../order-progress-schemas";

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
    <li className="space-y-3 py-5">
      {title || window || batch.late ? (
        <div className="text-note flex flex-wrap items-center gap-x-3 gap-y-1">
          {title ? <span className="text-support font-semibold">{title}</span> : null}
          {window ? <span className="tabular-nums">{window}</span> : null}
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
 * marked. Draws nothing without a batch.
 */
export function OrderBatchProgressCard({ batches }: { batches: readonly OrderProgressBatch[] }) {
  if (batches.length === 0) return null;
  return (
    <section aria-labelledby="order-batch-progress-heading">
      <h3 id="order-batch-progress-heading" className="text-sub font-semibold">
        {batches.length > 1 ? T.heading : T.headingOne}
      </h3>
      <ul className="border-border-default divide-border-default mt-3 divide-y border-y">
        {batches.map((batch) => (
          <BatchRow key={batch.batchId ?? `seq-${batch.seq}`} batch={batch} />
        ))}
      </ul>
    </section>
  );
}

/** Holds the batches' place while they are read, so what stands under them does not jump. */
export function OrderBatchProgressSkeleton() {
  return (
    <div role="status" aria-label={T.loading} className="space-y-4">
      <Skeleton className="h-6 w-48 rounded-[var(--r-sm)]" />
      <Skeleton className="h-20 w-full rounded-[var(--r-sm)]" />
    </div>
  );
}
