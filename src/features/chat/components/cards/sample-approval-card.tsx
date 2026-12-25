"use client";

import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { PRINT_SAMPLE_ROUND_STATUS, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { generalMediaOf, skuTitle, useRefreshPrintSamples } from "@/lib/print-samples";

import { Button } from "@/components/ui/button";

import { goodsAmong } from "../../goods";
import { closedCardMeta, sampleStatusMeta } from "../../labels";
import { sampleCardTitle } from "../../thread-facts";
import { useGoods } from "../use-goods";

import { useActionLook } from "./next-ask";
import { SampleCardDialogs, type SampleCardTarget } from "./sample-card-dialogs";
import { SampleAnswerButtons, SampleCardSku, type SampleAnswers } from "./sample-card-sku";
import { SamplePhotos } from "./sample-photos";
import { Slip, SlipError, SlipLink } from "./slip";
import { useCardActionState } from "./use-card-action";

import type { SampleCardPayload } from "../../card-payloads";
import type { ChatCard } from "../../types";

interface SampleApprovalCardProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  payload: SampleCardPayload;
  /** The customer may act here (chat-conversations:UPDATE). */
  canAct: boolean;
}

/** Side by side, as many as still leave each print large. */
const COLUMNS: Readonly<Record<number, string>> = {
  1: "",
  2: "@[30rem]:grid-cols-2",
  4: "@[30rem]:grid-cols-2",
};

/** When the real sample was sent and when it was answered, beside the round's number. */
function whenOf({ roundNo, physicalSampleSentOn, answeredAt }: SampleCardPayload): string {
  return [
    roundNo ? L.card.wholeRound(roundNo) : null,
    answeredAt
      ? `trả lời lúc ${formatDateTime(answeredAt)}`
      : physicalSampleSentOn
        ? `mẫu thật gửi ngày ${formatDate(physicalSampleSentOn)}`
        : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * SAMPLE_APPROVAL: the prints of a round side by side, each under its own window, and their answers. Each SKU may be
 * answered by itself (D137), and all that wait at once; a card posted before that has one answer for the whole round.
 */
export function SampleApprovalCard({
  conversationId,
  messageId,
  card,
  payload,
  canAct,
}: SampleApprovalCardProps) {
  const [target, setTarget] = useState<SampleCardTarget | null>(null);
  const action = useCardActionState(conversationId, messageId);
  const look = useActionLook(messageId);
  const refresh = useRefreshPrintSamples();
  const answerable = canAct && payload.status !== PRINT_SAMPLE_ROUND_STATUS.NEEDS_MEDIA;
  const canApprove = answerable && card.customerActions.includes("APPROVE");
  const canReprint = answerable && card.customerActions.includes("REQUEST_REPRINT");
  const perSku = payload.skus.filter((sku) => sku.productionOrderLineId);
  const waiting = perSku.filter((sku) => !sku.answer);
  // Answering the round as a whole answers every SKU that waits: only where there is a photo of each to judge.
  const several = waiting.length > 1 && waiting.every((sku) => sku.media.length > 0);
  const general = generalMediaOf(payload.media, perSku);
  const names = perSku.map(skuTitle);
  const ordered = useGoods({ orderId: payload.salesOrderId });
  const goods = goodsAmong(ordered.goods, perSku);
  const done = () => {
    setTarget(null);
    void refresh();
  };
  const answersFor = (
    line: string | null,
    name: string,
    drawn: SampleAnswers["look"],
  ): SampleAnswers => ({
    canApprove,
    canReprint,
    look: drawn,
    pending: action.pending,
    onApprove: () => setTarget({ kind: "approve", line, name }),
    onReprint: () => setTarget({ kind: "reprint", line, name }),
  });
  const wholeRound = L.card.wholeRound(payload.roundNo);

  return (
    <Slip
      kind={L.status.unknown}
      number={whenOf(payload)}
      state={closedCardMeta(card.state) ?? sampleStatusMeta(payload.status)}
      yours={canApprove}
      title={perSku.length > 0 ? null : sampleCardTitle(payload)}
      actions={
        <>
          {canApprove && several ? (
            <Button
              type="button"
              variant={look}
              disabled={action.pending}
              onClick={() =>
                setTarget({ kind: "approve", line: null, name: "", count: waiting.length })
              }
            >
              {action.pending ? "Đang gửi" : `Duyệt cả ${formatNumber(waiting.length)} mẫu`}
            </Button>
          ) : null}
          {perSku.length === 0 ? (
            <SampleAnswerButtons to={wholeRound} answers={answersFor(null, wholeRound, look)} />
          ) : null}
          <SlipLink href={STORE_ROUTES.printSamples.round(payload.roundId)}>
            Xem ở trang mẫu in
          </SlipLink>
          {perSku.length > 0 && general.length > 0 ? (
            <span className="ml-auto flex items-center gap-3">
              <span className="text-ink-secondary">{L.generalMedia}</span>
              <SamplePhotos
                roundId={payload.roundId}
                title={L.generalMedia}
                media={general}
                className="size-11"
              />
            </span>
          ) : null}
        </>
      }
    >
      {perSku.length > 0 ? (
        <ul
          className={cn(
            "-mx-3 grid gap-x-1.5 gap-y-5",
            COLUMNS[perSku.length] ?? "@[30rem]:grid-cols-3",
          )}
        >
          {perSku.map((sku, index) => {
            const name = skuTitle(sku);
            return (
              <SampleCardSku
                key={sku.productionOrderLineId}
                roundId={payload.roundId}
                sku={sku}
                said={goods[index]?.said ?? [name]}
                alone={perSku.length === 1}
                coded={Boolean(sku.sku) && names.filter((other) => other === name).length > 1}
                answers={
                  sku.media.length > 0
                    ? answersFor(sku.productionOrderLineId ?? null, name, several ? "link" : look)
                    : null
                }
              />
            );
          })}
        </ul>
      ) : (
        <SamplePhotos
          roundId={payload.roundId}
          title={L.generalMedia}
          media={general}
          most={3}
          className="-mx-3 h-56"
        />
      )}
      {target?.kind === "reprint" ? null : <SlipError>{action.error}</SlipError>}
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
    </Slip>
  );
}
