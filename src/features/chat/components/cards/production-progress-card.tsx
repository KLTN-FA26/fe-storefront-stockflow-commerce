"use client";

import Link from "next/link";
import { Check } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { cn } from "@/lib/cn";

import { PRODUCTION_STAGES, productionStageMeta, productionStepOf } from "../../after-sales-labels";
import type { ProductionProgressCardPayload } from "../../card-payloads-after-sales";
import { CARD_LINK, CardFrame, Fact, Facts } from "./card-frame";

/** The four milestones, the current one marked; a stopped run draws none (its badge says it). */
function StageStepper({ stage }: { stage: string }) {
  const { index, done } = productionStepOf(stage);
  if (index < 0) return null;
  return (
    <ol aria-label="Tiến độ in" className="grid grid-cols-4 gap-1">
      {PRODUCTION_STAGES.map((step, at) => {
        const passed = at < index || (at === index && done);
        const current = at === index && !done;
        return (
          <li
            key={step.stage}
            aria-current={current ? "step" : undefined}
            className="flex flex-col items-center gap-1 text-center"
          >
            <span
              aria-hidden
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-xs tabular-nums",
                passed && "border-positive bg-positive text-ink-inverse",
                current && "border-accent bg-accent/10 text-accent",
                !passed && !current && "border-border-default text-ink-tertiary",
              )}
            >
              {passed ? <Check className="size-3.5" /> : at + 1}
            </span>
            <span
              className={cn(
                "text-xs leading-tight",
                current ? "text-ink-primary font-medium" : "text-ink-secondary",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * PRODUCTION_PROGRESS card (CHAT-HOP-DONG D11.4, 16 §4.5): how far the printing of one delivery batch has come. Only
 * milestones the customer may see: no producer, no cost (17 BR-36), no production order code (SF-UX-25).
 */
export function ProductionProgressCard({ payload }: { payload: ProductionProgressCardPayload }) {
  const ordered = payload.cartonsOrdered ?? 0;
  return (
    <CardFrame
      eyebrow={payload.batchSeq ? `Tiến độ in · đợt ${payload.batchSeq}` : "Tiến độ in"}
      title={payload.orderNumber ?? "Đơn hàng"}
      status={productionStageMeta(payload.stage)}
      footer={
        <Link href={STORE_ROUTES.account.orders.detail(payload.orderId)} className={CARD_LINK}>
          Xem đơn hàng
        </Link>
      }
    >
      <StageStepper stage={payload.stage} />
      <Facts>
        {payload.expectedCompletionDate && payload.stage !== "ARRIVED" ? (
          <Fact label="Dự kiến in xong" numeric>
            {formatDate(payload.expectedCompletionDate)}
          </Fact>
        ) : null}
        {ordered > 0 ? (
          <Fact label="Số thùng đã về kho" numeric>
            {formatNumber(payload.cartonsReceived ?? 0)} / {formatNumber(ordered)}
          </Fact>
        ) : null}
      </Facts>
    </CardFrame>
  );
}
