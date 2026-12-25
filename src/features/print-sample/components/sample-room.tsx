"use client";

import Link from "next/link";
import { useState } from "react";

import { DeskBack, deskColumn } from "@/components/storefront/desk/desk-page";
import { goodsGround, goodsLook } from "@/components/storefront/desk/goods";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants/routes";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import {
  canAnswerRound,
  earlierRoundsOf,
  isSkuWaiting,
  sampleOrderNumber,
  sampleRoundStatusMeta,
  skuTitle,
  type PrintSample,
  type SampleRound,
} from "@/lib/print-samples";

import { useOrderDesigns } from "../queries";
import { photosOf, sameSku, type SamplePhoto } from "../samples";
import { SampleAnswers } from "./sample-answers";
import { SampleRoundState } from "./sample-round-state";
import { SampleStage } from "./sample-stage";
import css from "./sample-room.module.css";

import type { Shown } from "./sample-picture";

/** A sample beside another: which of the two it is. */
const besideName = ({ roundNo }: Pick<SampleRound, "roundNo">) => `Mẫu lần ${roundNo}`;

interface SampleRoomProps {
  sample: PrintSample;
  round: SampleRound;
  /** The list one came from, at its page. */
  backHref: string;
}

/**
 * The room to judge a print in: the sample large, and beside it a slip in the customer's name with what it is, what was
 * said of it before and the answer. Every round of a production order has one; one that is answered shows its answer.
 */
export function SampleRoom({ sample, round, backHref }: SampleRoomProps) {
  const [line, setLine] = useState(
    () => (round.skus.find(isSkuWaiting) ?? round.skus[0])?.productionOrderLineId ?? "",
  );
  const designs = useOrderDesigns(sample.salesOrderId).data ?? {};
  const sku = round.skus.find((one) => one.productionOrderLineId === line) ?? round.skus[0];
  const name = sku ? skuTitle(sku) : L.generalMedia;
  const design = sku?.sku ? designs[sku.sku] : undefined;
  const others = earlierRoundsOf(sample, round);
  const previous = others.find((other) => other.roundNo < round.roundNo);
  const before = previous && sku ? sameSku(previous, sku) : undefined;

  const { own, general } = photosOf(round, sku);
  const shown = (photos: readonly SamplePhoto[], of: SampleRound): Shown[] =>
    photos.map(({ media, label }) => ({ id: media.id, label, roundId: of.id, media }));
  const last = previous && before ? shown(photosOf(previous, before).own, previous)[0] : undefined;
  const references: Shown[] = [
    ...(design ? [{ id: "design", label: "Thiết kế đã duyệt", src: design }] : []),
    ...(previous && last ? [{ ...last, id: previous.id, label: besideName(previous) }] : []),
  ];
  // The round that took this one's place is offered above, where this one says how it stands.
  const newest = Math.max(...sample.rounds.map((one) => one.roundNo));
  const listed = others.filter((other) => other.roundNo < newest);
  const orderNumber = sampleOrderNumber(sample);
  const solo = round.skus.length === 1;

  return (
    <div {...onTone("moss")} className="bg-bg-surface text-ink-primary">
      <div className={cn(deskColumn, css.room)}>
        <SampleStage
          key={line}
          name={name}
          tone={goodsGround(goodsLook(name, sku?.sku), true)}
          roundId={round.id}
          roundName={besideName(round)}
          photos={[...shown(own, round), ...shown(general, round)]}
          own={own.length}
          references={references}
          instead={
            <GoodsPicture
              said={[name, sku?.sku]}
              sizes="(min-width: 64rem) 60vw, 100vw"
              className="h-full"
            />
          }
        />
        <section
          aria-labelledby="sample-title"
          data-sheet=""
          className={cn(css.slip, "bg-bg-surface text-ink-primary mb-10")}
        >
          <DeskBack href={backHref}>{L.navLabel}</DeskBack>
          <h1 id="sample-title" className="heading-page text-section break-words">
            {solo ? name : L.roundTitle(round.roundNo)}
          </h1>
          <p className="text-note text-ink-secondary mt-1 tabular-nums">
            {solo ? `${L.roundTitle(round.roundNo)} · ` : null}
            {sample.salesOrderId ? (
              <Link
                href={STORE_ROUTES.account.orders.detail(sample.salesOrderId)}
                className="hover:text-ink-primary inline-flex min-h-6 items-center underline underline-offset-4 transition-colors"
              >
                {orderNumber ? `Đơn ${orderNumber}` : "Xem đơn hàng"}
              </Link>
            ) : orderNumber ? (
              `Đơn ${orderNumber}`
            ) : null}
          </p>
          {round.openedAt && round.media.length > 0 ? (
            <p className="text-note text-ink-secondary tabular-nums">
              Ảnh gửi ngày {formatDate(round.openedAt)}
            </p>
          ) : null}
          {round.physicalSampleSentOn ? (
            <p className="text-note text-ink-secondary tabular-nums">
              {L.physicalSampleSentOn} {formatDate(round.physicalSampleSentOn)}
            </p>
          ) : null}
          <SampleRoundState sample={sample} round={round} />
          <SampleAnswers
            round={round}
            orderId={sample.salesOrderId}
            designs={designs}
            canAnswer={canAnswerRound(sample, round)}
            generalCount={general.length}
            line={line}
            onLine={setLine}
            before={
              previous && before?.note?.trim()
                ? { roundNo: previous.roundNo, note: before.note.trim() }
                : null
            }
          />
          {sample.salesOrderId ? (
            <Link
              href={STORE_ROUTES.chat.about("ORDER", sample.salesOrderId)}
              className="text-note mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
              Nhắn về mẫu này
            </Link>
          ) : null}
          {listed.length > 0 ? (
            <ul aria-label="Các lần mẫu khác" className="border-border-default mt-5 border-t pt-3">
              {listed.map((other) => (
                <li key={other.id} className="text-note flex min-h-11 items-center gap-x-2">
                  <Link
                    href={STORE_ROUTES.printSamples.round(other.id)}
                    className="font-semibold underline underline-offset-4"
                  >
                    {L.roundTitle(other.roundNo)}
                  </Link>
                  <span className="text-ink-secondary">
                    {sampleRoundStatusMeta(other.status).label.toLocaleLowerCase("vi")}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </div>
  );
}
