"use client";

import { STORE_ROUTES } from "@/constants";
import { lastDayToSendBack } from "@/lib/domain/return-window";
import { daysLeftText, formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { Facts } from "@/components/storefront/desk/paper";

import { returnRequestMeta } from "../../after-sales-labels";
import { goodsAmong, goodsNameOf } from "../../goods";
import { useGoods } from "../use-goods";

import { Amount, cardMoney, Slip, SlipLink } from "./slip";

import type { ReturnRequestCardPayload } from "../../card-payloads-after-sales";

type ReturnLine = ReturnRequestCardPayload["lines"][number];

/** How many go back: what was granted, with what was asked for beside it where that differs. */
function countOf({ approvedQuantity: approved, requestedQuantity: asked }: ReturnLine): string {
  const granted = `${formatNumber(approved ?? asked ?? 0)} cái`;
  return approved != null && approved !== asked
    ? `${granted}, Quý khách xin ${formatNumber(asked ?? 0)}`
    : granted;
}

/**
 * RETURN_REQUEST card (CHAT-HOP-DONG D11.2, 17 §4.10): the return request from approval to refund, updated in place.
 * No button: the request has its own page, where the customer sends the goods back or withdraws it.
 */
export function ReturnRequestCard({ payload }: { payload: ReturnRequestCardPayload }) {
  const ordered = useGoods({ orderId: payload.orderId });
  const goods = goodsAmong(
    ordered.goods,
    payload.lines.map(({ productName, sku }) => ({ name: productName, sku })),
  );
  const status = returnRequestMeta(payload.status, payload.refundedAmount);
  const refunded = payload.refundedAmount ?? 0;
  const lastDay =
    payload.status === "AWAITING_RETURN" ? lastDayToSendBack(payload.returnDeadline) : null;
  return (
    <Slip
      kind="Yêu cầu trả hàng"
      number={payload.rmaNumber ?? payload.orderNumber}
      state={status}
      yours={payload.status === "AWAITING_RETURN"}
      title={payload.lines.length > 1 ? null : goodsNameOf(goods)}
      goods={goods}
      actions={
        <SlipLink href={STORE_ROUTES.account.returns.detail(payload.returnRequestId)}>
          Xem yêu cầu trả hàng
        </SlipLink>
      }
    >
      {status.help ? <p className="max-w-[38em] text-pretty">{status.help}</p> : null}
      {payload.lines.length > 1 ? (
        <ul
          aria-label="Hàng trả"
          className="border-border-default divide-border-default divide-y border-y"
        >
          {payload.lines.map((line) => (
            <li key={line.sku} className="flex items-baseline justify-between gap-6 py-2.5">
              <span className="text-support min-w-0 font-semibold text-pretty">
                {line.productName ?? line.sku}
              </span>
              <span className="shrink-0 text-right tabular-nums">{countOf(line)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <Facts
        size="md"
        facts={[
          refunded > 0
            ? { name: "Đã hoàn", value: <Amount>{cardMoney(refunded, payload.currency)}</Amount> }
            : null,
          payload.lines.length === 1 && payload.lines[0]
            ? { name: "Hàng trả", value: countOf(payload.lines[0]) }
            : null,
          lastDay
            ? {
                name: "Gửi hàng về chậm nhất",
                value: formatDate(lastDay),
                note: daysLeftText(lastDay),
              }
            : null,
        ]}
      />
      {/* BE `ReturnRequest.expire`. */}
      {lastDay ? <p>Quá hạn này, yêu cầu trả hàng hết hiệu lực.</p> : null}
    </Slip>
  );
}
