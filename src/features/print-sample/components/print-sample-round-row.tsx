import Link from "next/link";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { sampleRoundStatusMeta, skuTitle, type SampleRound } from "@/lib/print-samples";

import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";

interface PrintSampleRoundRowProps {
  round: SampleRound;
  /** The round waits for this customer's answers: the row asks them to look and answer. */
  waiting?: boolean;
  /** The sales order the round is for (K12); null when the BE does not say. */
  orderNumber?: string | null;
}

/** A round in the list: its number, status, products and when it was sent, with a link that opens it. */
export function PrintSampleRoundRow({
  round,
  waiting = false,
  orderNumber = null,
}: PrintSampleRoundRowProps) {
  const status = sampleRoundStatusMeta(round.status);
  const products = round.skus.map(skuTitle).join(", ");
  return (
    <article
      aria-label={L.roundTitle(round.roundNo)}
      className="border-border-default bg-bg-surface flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-lg)] border p-[var(--card-pad)]"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-ink-primary font-semibold">{L.roundTitle(round.roundNo)}</h2>
          <ToneBadge label={status.label} tone={status.tone} size="sm" />
        </div>
        {products ? <p className="text-ink-secondary text-sm break-words">{products}</p> : null}
        <p className="text-ink-tertiary text-xs tabular-nums">
          {orderNumber ? `${L.forOrder(orderNumber)} · ` : null}
          {round.openedAt ? `${L.openedAt} ${formatDateTime(round.openedAt)}` : null}
        </p>
        {waiting && round.pendingSkuCount > 0 ? (
          <p className="text-warning-ink text-sm font-medium">
            {L.pendingSkus(round.pendingSkuCount)}
          </p>
        ) : null}
      </div>
      <Button
        asChild
        variant={waiting ? "default" : "outline"}
        className="min-h-11 rounded-[var(--r-md)] px-4"
      >
        <Link href={STORE_ROUTES.printSamples.round(round.id)}>
          {waiting ? L.viewAndApprove : L.viewSamples}
        </Link>
      </Button>
    </article>
  );
}
