"use client";

import { STORE_ROUTES } from "@/constants";
import { deliveryFailureLabel } from "@/lib/domain/delivery-labels";
import { daysLeftText, formatDate, formatDateTime } from "@/lib/format/date";

import { Facts } from "@/components/storefront/desk/paper";

import { deliveryFailureHelp, deliveryFailureMeta, redeliveryText } from "../../after-sales-labels";
import { ANSWER_AWAITED, tripOf } from "../../labels";
import { useGoods } from "../use-goods";

import { AnswerInWords } from "./answer-in-words";
import { Ways } from "./ways";

import { cardMoney, orderPlace, Slip, SlipLink } from "./slip";

import type { DeliveryFailureCardPayload } from "../../card-payloads-after-sales";
import type { AnswerPaper } from "./answer-in-words";
import type { Way } from "./ways";

/** A plain day has no hour to tell. */
const dueText = (due: string) => (due.length === 10 ? formatDate(due) : formatDateTime(due));

/** What may be done with goods nobody took (P7, 17 §4.15 step 62), each with the sentence that asks for it. */
const WAYS: readonly Way[] = [
  { label: "Giao lại", words: "Tôi chọn giao lại chuyến này." },
  { label: "Giao kèm đợt sau", words: "Tôi chọn giao kèm đợt sau." },
  { label: "Giao tới địa chỉ mới", words: "Tôi muốn giao tới địa chỉ mới: " },
  { label: "Giữ hàng ở kho", words: "Tôi muốn giữ hàng ở kho và sẽ báo ngày nhận." },
  { label: "Bỏ phần chưa giao", words: "Tôi muốn bỏ phần chưa giao." },
];

/**
 * DELIVERY_FAILURE card (CHAT-HOP-DONG D11.3, P7, 17 §4.15 step 62): a failed shipment's case, from opening (at once,
 * goods still on the way) to redelivery, holding for the customer, or termination. Only the shipment code, the case
 * status, the reason, the way forward and the fee; never the fault group or our basis note (16 BR-07). The customer
 * agrees the way forward in this conversation (`onAnswer`), and we record it.
 */
export function DeliveryFailureCard({
  messageId,
  payload,
  awaited,
  onAnswer,
}: {
  messageId: string;
  payload: DeliveryFailureCardPayload;
  /** The customer's answer is waited for (`answeredInWords`). */
  awaited: boolean;
  onAnswer?: AnswerPaper | undefined;
}) {
  const { goods, name } = useGoods({ orderId: payload.orderId });
  const choosing = payload.status === "OPEN" && onAnswer;
  const help = choosing ? null : deliveryFailureHelp(payload);
  const again = redeliveryText(
    payload.decision ?? payload.redeliveryMode,
    payload.travelsWithBatchSeq,
  );
  const fee = payload.feeGross ?? 0;
  const waiting = payload.status === "OPEN" || payload.status === "AWAITING_CUSTOMER";
  return (
    <Slip
      kind="Giao hàng chưa thành công"
      number={tripOf(payload.shipmentCode)}
      state={
        awaited ? { label: ANSWER_AWAITED, tone: "warning" } : deliveryFailureMeta(payload.status)
      }
      yours={awaited}
      title={name ?? payload.orderNumber}
      goods={goods}
      actions={
        <>
          {onAnswer ? (
            <AnswerInWords
              messageId={messageId}
              besideWays={Boolean(choosing)}
              onAnswer={onAnswer}
            />
          ) : null}
          <SlipLink
            href={orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "shipping")}
          >
            Xem trong đơn hàng
          </SlipLink>
        </>
      }
    >
      {help ? <p className="max-w-[38em] text-pretty">{help}</p> : null}
      <Facts
        size="md"
        facts={[
          { name: "Lý do", value: deliveryFailureLabel(payload.reasonCode) },
          waiting && payload.dueAt
            ? {
                name: "Hạn trả lời",
                value: dueText(payload.dueAt),
                note: daysLeftText(payload.dueAt),
              }
            : null,
          again && payload.status !== "CANCELLED" ? { name: "Cách xử lý", value: again } : null,
          payload.redeliveredShipmentCode
            ? { name: "Chuyến giao lại", value: payload.redeliveredShipmentCode }
            : null,
          fee > 0
            ? { name: "Phí chuyến chưa giao được", value: cardMoney(fee, payload.currency) }
            : null,
        ]}
      />
      {choosing ? <Ways label="Các cách xử lý" ways={WAYS} onWrite={onAnswer} /> : null}
    </Slip>
  );
}
