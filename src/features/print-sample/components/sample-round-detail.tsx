"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L, PRINT_SAMPLE_ROUND_STATUS } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import {
  canAnswerRound,
  earlierRoundsOf,
  generalMediaOf,
  isRoundApproved,
  sampleOrderNumber,
  sampleRoundStatusMeta,
  type PrintSample,
  type SampleRound,
} from "@/lib/print-samples";

import { Alert } from "@/components/shared";
import { SampleMediaStrip } from "@/components/storefront/print-sample-media/sample-media-strip";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";

import { PrintSampleRoundRow } from "./print-sample-round-row";
import { SampleAnswerFormView } from "./sample-answer-form";

interface SampleRoundDetailProps {
  sample: PrintSample;
  round: SampleRound;
  onBack: () => void;
}

/** One round: its facts, the general photos, a block per SKU to answer, what happens next, and the earlier rounds. */
export function SampleRoundDetail({ sample, round, onBack }: SampleRoundDetailProps) {
  const status = sampleRoundStatusMeta(round.status);
  const general = generalMediaOf(round.media, round.skus);
  const canAnswer = canAnswerRound(sample, round);
  const earlier = earlierRoundsOf(sample, round);
  const orderNumber = sampleOrderNumber(sample);

  return (
    <div className="space-y-5">
      <Button
        type="button"
        variant="ghost"
        className="text-ink-secondary hover:text-ink-primary -ml-2 min-h-11 rounded-full px-2"
        onClick={onBack}
      >
        <ChevronLeft aria-hidden />
        {L.backToList}
      </Button>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-ink-primary text-2xl font-bold">
            {L.roundTitle(round.roundNo)}
          </h1>
          <p className="text-ink-secondary text-sm tabular-nums">
            {orderNumber ? `${L.forOrder(orderNumber)} · ` : null}
            {round.openedAt ? `${L.openedAt} ${formatDateTime(round.openedAt)}` : null}
            {round.physicalSampleSentOn
              ? ` · ${L.physicalSampleSentOn} ${formatDate(round.physicalSampleSentOn)}`
              : null}
          </p>
          {canAnswer && round.pendingSkuCount > 0 ? (
            <p className="text-warning-ink text-sm font-medium">
              {L.pendingSkus(round.pendingSkuCount)}
            </p>
          ) : null}
        </div>
        <ToneBadge label={status.label} tone={status.tone} />
      </header>
      {isRoundApproved(round) ? (
        <div
          role="status"
          className="border-positive/30 bg-positive/10 space-y-1 rounded-[var(--r-lg)] border p-[var(--card-pad)]"
        >
          <p className="text-positive-ink font-semibold">{L.allApprovedTitle}</p>
          <p className="text-ink-primary text-sm">{L.allApprovedBody}</p>
        </div>
      ) : round.status === PRINT_SAMPLE_ROUND_STATUS.REPRINT_REQUESTED ? (
        <Alert tone="info">{L.reprintBody}</Alert>
      ) : !canAnswer ? (
        <Alert tone="info">{L.closedBody}</Alert>
      ) : null}
      {general.length > 0 ? (
        <section aria-label={L.generalMedia} className="space-y-2">
          <h2 className="text-ink-primary font-semibold">{L.generalMedia}</h2>
          <SampleMediaStrip roundId={round.id} title={L.generalMedia} media={general} />
        </section>
      ) : null}
      <SampleAnswerFormView round={round} canAnswer={canAnswer} generalCount={general.length} />
      {sample.salesOrderId ? (
        <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
          <Link href={STORE_ROUTES.account.orders.detail(sample.salesOrderId)}>
            {orderNumber ? L.viewOrderNumber(orderNumber) : L.viewOrder}
          </Link>
        </Button>
      ) : null}
      {earlier.length > 0 ? (
        <section aria-label={L.earlierRounds} className="space-y-2">
          <h2 className="text-ink-primary font-semibold">{L.earlierRounds}</h2>
          <ul className="space-y-2">
            {earlier.map((other) => (
              <li key={other.id}>
                <PrintSampleRoundRow round={other} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
