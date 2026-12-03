"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { cancellationRequestMeta, showsDecisionNote } from "../../after-sales-labels";
import type { CancellationRequestCardPayload } from "../../card-payloads-after-sales";
import { CARD_LINK, CardFrame, Fact, Facts, cardMoney } from "./card-frame";

/**
 * CANCELLATION_REQUEST card (CHAT-HOP-DONG D11.1, 17 §4.8): the customer's request to cancel an order, updated in
 * place until Sales decide. No button: the order page holds the request and its decision (16 BR-03).
 */
export function CancellationRequestCard({ payload }: { payload: CancellationRequestCardPayload }) {
  const status = cancellationRequestMeta(payload.status);
  const decided = showsDecisionNote(payload.status);
  const retained = payload.retainedAmount ?? 0;
  return (
    <CardFrame
      eyebrow="Yêu cầu huỷ đơn"
      title={payload.orderNumber ?? "Đơn hàng"}
      status={status}
      footer={
        <Link href={STORE_ROUTES.account.orders.detail(payload.orderId)} className={CARD_LINK}>
          Xem đơn hàng
        </Link>
      }
    >
      <p className="text-ink-secondary">{status.note}</p>
      <Facts>
        {payload.requestedAt ? (
          <Fact label="Gửi lúc" numeric>
            {formatDateTime(payload.requestedAt)}
          </Fact>
        ) : null}
        {payload.decidedAt && decided ? (
          <Fact label="Sale quyết định lúc" numeric>
            {formatDateTime(payload.decidedAt)}
          </Fact>
        ) : null}
        {payload.status === "APPROVED" && retained > 0 ? (
          <Fact label="Chi phí phần việc đã làm" numeric>
            {cardMoney(retained, payload.currency)}
          </Fact>
        ) : null}
      </Facts>
      {payload.decisionNote && decided ? (
        <p className="bg-bg-subtle text-ink-primary rounded-[var(--r-md)] px-3 py-2">
          <span className="text-ink-secondary block text-xs">Sale trả lời</span>
          {payload.decisionNote}
        </p>
      ) : null}
    </CardFrame>
  );
}
