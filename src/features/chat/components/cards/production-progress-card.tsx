"use client";

import { STORE_ROUTES } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { cn } from "@/lib/cn";

import { Facts } from "@/components/storefront/desk/paper";

import { PRODUCTION_STAGES, productionStageMeta, productionStepOf } from "../../after-sales-labels";
import { useGoods } from "../use-goods";

import { orderPlace, Slip, SlipLink } from "./slip";

import type { ProductionProgressCardPayload } from "../../card-payloads-after-sales";

/** The four milestones as one line, filled as far as the printing has come; a stopped run draws none. */
function Stages({ stage }: { stage: string }) {
  const { index, done } = productionStepOf(stage);
  if (index < 0) return null;
  return (
    <ol aria-label="Tiến độ in" className="grid grid-cols-4 gap-1.5">
      {PRODUCTION_STAGES.map((step, at) => {
        const current = at === index && !done;
        return (
          <li
            key={step.stage}
            aria-current={current ? "step" : undefined}
            className={cn(
              "border-t-4 pt-2 leading-snug text-pretty",
              at > index ? "border-border-default text-ink-secondary" : "border-ink-primary",
              current && "font-semibold",
            )}
          >
            {step.label}
            {at <= index && !current ? <span className="sr-only">, đã xong</span> : null}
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
  const { goods, name } = useGoods({ orderId: payload.orderId });
  const ordered = payload.cartonsOrdered ?? 0;
  const received = payload.cartonsReceived ?? 0;
  return (
    <Slip
      kind="Tiến độ sản xuất"
      number={payload.batchSeq ? `đợt giao ${payload.batchSeq}` : null}
      state={productionStageMeta(payload.stage)}
      title={name ?? payload.orderNumber}
      goods={goods}
      actions={
        <SlipLink
          href={orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "production")}
        >
          Xem trong đơn hàng
        </SlipLink>
      }
    >
      <Stages stage={payload.stage} />
      <Facts
        size="md"
        facts={[
          payload.expectedCompletionDate && payload.stage !== "ARRIVED"
            ? { name: "Dự kiến in xong", value: formatDate(payload.expectedCompletionDate) }
            : null,
          ordered > 0
            ? received > 0
              ? {
                  name: "Đã về kho",
                  value: `${formatNumber(received)}/${formatNumber(ordered)} thùng`,
                }
              : { name: "Số lượng in", value: `${formatNumber(ordered)} thùng` }
            : null,
        ]}
      />
    </Slip>
  );
}
