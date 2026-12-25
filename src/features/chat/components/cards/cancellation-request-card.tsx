"use client";

import { STORE_ROUTES } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { Facts } from "@/components/storefront/desk/paper";

import { cancellationRequestMeta, showsDecisionNote } from "../../after-sales-labels";
import { useGoods } from "../use-goods";

import { cardMoney, Slip, SlipLink } from "./slip";

import type { CancellationRequestCardPayload } from "../../card-payloads-after-sales";

/**
 * CANCELLATION_REQUEST card (CHAT-HOP-DONG D11.1, 17 §4.8): the customer's request to cancel an order, updated in
 * place until Sales decide. No button: the order page holds the request and its decision (16 BR-03).
 */
export function CancellationRequestCard({ payload }: { payload: CancellationRequestCardPayload }) {
  const { goods, name } = useGoods({ orderId: payload.orderId });
  const status = cancellationRequestMeta(payload.status);
  const decided = showsDecisionNote(payload.status);
  const retained = payload.retainedAmount ?? 0;
  return (
    <Slip
      kind="Yêu cầu hủy đơn"
      number={payload.orderNumber}
      state={status}
      title={name}
      goods={goods}
      actions={
        <SlipLink href={STORE_ROUTES.account.orders.detail(payload.orderId)}>Xem đơn hàng</SlipLink>
      }
    >
      <p className="max-w-[38em] text-pretty">{status.note}</p>
      {payload.decisionNote && decided ? (
        <p className="max-w-[38em] text-pretty">
          <span className="text-ink-secondary block">Trả lời của chúng tôi</span>
          {payload.decisionNote}
        </p>
      ) : null}
      <Facts
        size="md"
        facts={[
          payload.decidedAt && decided
            ? { name: "Trả lời lúc", value: formatDateTime(payload.decidedAt) }
            : payload.requestedAt
              ? { name: "Gửi lúc", value: formatDateTime(payload.requestedAt) }
              : null,
          payload.status === "APPROVED" && retained > 0
            ? { name: "Chi phí phần việc đã làm", value: cardMoney(retained, payload.currency) }
            : null,
        ]}
      />
    </Slip>
  );
}
