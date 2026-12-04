"use client";

import { useState } from "react";

import {
  PRINT_SAMPLE_CONFIG,
  PRINT_SAMPLE_ROUND_STATUS,
  PRINT_SAMPLE_LABELS as L,
} from "@/constants/print-samples";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { generalMediaOf, skuTitle, useRefreshPrintSamples } from "@/lib/print-samples";

import { SampleMediaStrip } from "@/components/storefront/print-sample-media/sample-media-strip";

import type { SampleCardPayload } from "../../card-payloads";
import { closedCardMeta, sampleStatusMeta } from "../../labels";
import { sampleCardTitle } from "../../thread-facts";
import type { ChatCard } from "../../types";
import { CardFrame, Fact, Facts } from "./card-frame";
import { SampleCardDialogs, type SampleCardTarget } from "./sample-card-dialogs";
import { SampleCardFooter } from "./sample-card-footer";
import { SampleCardSkuRow } from "./sample-card-sku-row";
import { useCardActionState } from "./use-card-action";

interface SampleApprovalCardProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  payload: SampleCardPayload;
  /** The customer may act here (chat-conversations:UPDATE). */
  canAct: boolean;
}

/** Per-SKU answers with media; legacy cards keep whole-round answers. Links open the large photos. */
export function SampleApprovalCard({
  conversationId,
  messageId,
  card,
  payload,
  canAct,
}: SampleApprovalCardProps) {
  const [target, setTarget] = useState<SampleCardTarget | null>(null);
  const { title, named } = sampleCardTitle(payload);
  const action = useCardActionState(conversationId, messageId);
  const refresh = useRefreshPrintSamples();
  const answerable = canAct && payload.status !== PRINT_SAMPLE_ROUND_STATUS.NEEDS_MEDIA;
  const canApprove = answerable && card.customerActions.includes("APPROVE");
  const canReprint = answerable && card.customerActions.includes("REQUEST_REPRINT");
  const perSku = payload.skus.filter((sku) => sku.productionOrderLineId);
  const general = generalMediaOf(payload.media, perSku);
  const wholeRound = perSku.length === 0;
  const done = () => {
    setTarget(null);
    void refresh();
  };
  const ask = (kind: SampleCardTarget["kind"], line: string | null, name: string) =>
    setTarget({ kind, line, name });
  const roundName = L.card.wholeRound(payload.roundNo);

  return (
    <CardFrame
      eyebrow={L.card.eyebrow}
      title={title}
      titleMono={!named}
      status={closedCardMeta(card.state) ?? sampleStatusMeta(payload.status)}
      footer={
        <SampleCardFooter
          roundId={payload.roundId}
          canApprove={wholeRound && canApprove}
          canReprint={wholeRound && canReprint}
          pending={action.pending}
          onApprove={() => ask("approve", null, roundName)}
          onReprint={() => ask("reprint", null, roundName)}
        />
      }
    >
      <Facts>
        {payload.physicalSampleSentOn ? (
          <Fact label={L.physicalSampleSentOn} numeric>
            {formatDate(payload.physicalSampleSentOn)}
          </Fact>
        ) : null}
        {payload.answeredAt ? (
          <Fact label={L.answeredAt} numeric>
            {formatDateTime(payload.answeredAt)}
          </Fact>
        ) : null}
      </Facts>
      {perSku.length > 0 ? (
        <ul className="space-y-3">
          {perSku.map((sku) => {
            const line = sku.productionOrderLineId ?? null;
            return (
              <SampleCardSkuRow
                key={line}
                roundId={payload.roundId}
                sku={sku}
                canApprove={canApprove}
                canReprint={canReprint}
                pending={action.pending}
                onApprove={() => ask("approve", line, skuTitle(sku))}
                onReprint={() => ask("reprint", line, skuTitle(sku))}
              />
            );
          })}
        </ul>
      ) : null}
      {general.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-ink-secondary text-xs font-medium">{L.generalMedia}</p>
          <SampleMediaStrip
            roundId={payload.roundId}
            title={L.generalMedia}
            media={general}
            max={PRINT_SAMPLE_CONFIG.cardThumbs}
            size="sm"
          />
        </div>
      ) : null}
      {canApprove ? <p className="text-ink-secondary">{L.card.hint}</p> : null}
      {action.error && target?.kind !== "reprint" ? (
        <p role="alert" className="text-danger">
          {action.error}
        </p>
      ) : null}
      <SampleCardDialogs
        messageId={messageId}
        target={target}
        onClose={() => {
          setTarget(null);
          action.clear();
        }}
        pending={action.pending}
        error={action.error}
        onApprove={(line) =>
          action.submit({ action: "APPROVE", productionOrderLineId: line ?? undefined }, done)
        }
        onReprint={(line, note) =>
          action.submit(
            { action: "REQUEST_REPRINT", note, productionOrderLineId: line ?? undefined },
            done,
          )
        }
      />
    </CardFrame>
  );
}
