"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { returnRequestMeta } from "../../after-sales-labels";
import type { ReturnRequestCardPayload } from "../../card-payloads-after-sales";
import { CARD_LINK, CardFrame, Fact, Facts, cardMoney } from "./card-frame";

type ReturnLine = ReturnRequestCardPayload["lines"][number];

/** The approved count when Sales changed it, with what was asked for under it. */
function LineCount({ line }: { line: ReturnLine }) {
  const approved = line.approvedQuantity;
  const changed =
    approved !== null && approved !== undefined && approved !== line.requestedQuantity;
  return (
    <span className="text-ink-primary shrink-0 text-right tabular-nums">
      {formatNumber(approved ?? line.requestedQuantity ?? 0)}
      {changed ? (
        <span className="text-ink-tertiary block text-xs">
          xin {formatNumber(line.requestedQuantity ?? 0)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * RETURN_REQUEST card (CHAT-HOP-DONG D11.2, 17 §4.10): the return request from approval to refund, updated in place.
 * No button: the request has its own page, where the customer sends the goods back or withdraws it.
 */
export function ReturnRequestCard({ payload }: { payload: ReturnRequestCardPayload }) {
  const status = returnRequestMeta(payload.status, payload.refundedAmount);
  const refunded = payload.refundedAmount ?? 0;
  return (
    <CardFrame
      eyebrow="Yêu cầu trả hàng"
      title={payload.rmaNumber ?? payload.orderNumber ?? "Trả hàng"}
      status={status}
      footer={
        <>
          <Link
            href={STORE_ROUTES.account.returns.detail(payload.returnRequestId)}
            className={CARD_LINK}
          >
            Xem yêu cầu trả hàng
          </Link>
          <Link href={STORE_ROUTES.account.orders.detail(payload.orderId)} className={CARD_LINK}>
            Xem đơn hàng
          </Link>
        </>
      }
    >
      {status.help ? <p className="text-ink-secondary">{status.help}</p> : null}
      <Facts>
        {payload.orderNumber ? (
          <Fact label="Đơn hàng">
            <span className="font-mono">{payload.orderNumber}</span>
          </Fact>
        ) : null}
        {payload.status === "AWAITING_RETURN" && payload.returnDeadline ? (
          <Fact label="Gửi hàng về trước" numeric>
            {formatDate(payload.returnDeadline)}
          </Fact>
        ) : null}
        {refunded > 0 ? (
          <Fact label="Đã hoàn" numeric>
            {cardMoney(refunded, payload.currency)}
          </Fact>
        ) : null}
      </Facts>
      {payload.lines.length > 0 ? (
        <ul
          aria-label="Hàng trả"
          className="border-border-default divide-border-default divide-y rounded-[var(--r-md)] border"
        >
          {payload.lines.map((line) => (
            <li key={line.sku} className="flex items-start justify-between gap-3 px-3 py-2">
              <span className="min-w-0">
                <span className="text-ink-primary block font-medium break-words">
                  {line.productName ?? line.sku}
                </span>
                <span className="text-ink-tertiary block font-mono text-xs">{line.sku}</span>
              </span>
              <LineCount line={line} />
            </li>
          ))}
        </ul>
      ) : null}
    </CardFrame>
  );
}
