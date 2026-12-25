"use client";

import { STORE_ROUTES } from "@/constants";
import {
  SHORTFALL_CHOICE_CONSEQUENCE,
  SHORTFALL_CHOICE_PAID_UP,
  SHORTFALL_DUE_LATER,
  SHORTFALL_TEXT as T,
  chosenShortfallText,
  makeUpPending,
  offeredShortfallOptions,
  shortfallChoiceLabel,
  shortfallReasonText,
  shortfallStatusMeta,
  shortfallThresholdText,
  type CustomerShortfallCard,
} from "@/lib/domain/shortfall-card";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { goodsAmong } from "../../goods";
import { ANSWER_AWAITED } from "../../labels";
import { useGoods } from "../use-goods";

import { AnswerInWords } from "./answer-in-words";
import { useOrderFacts } from "./order-facts";
import { Ways } from "./ways";

import { orderPlace, Slip, SlipLink } from "./slip";

import type { AnswerPaper } from "./answer-in-words";

/** What the card's state means for the customer, sentence by sentence (17 §5.8, GT-43). */
function standingOf(card: CustomerShortfallCard): string[] {
  const { status } = card;
  const done = status === "EXECUTED";
  const due = card.chooseDueOn ? formatDate(card.chooseDueOn) : null;
  return [
    status === "SENT"
      ? due === null
        ? T.contactSales
        : card.legacyContract
          ? T.dueLegacy(due)
          : T.due(due, card.missingCartons)
      : null,
    chosenShortfallText(card),
    status === "ANSWERED" ? T.awaitingSales : null,
    done && card.executedAt ? T.executed(formatDate(card.executedAt)) : null,
    makeUpPending(card) ? T.makeUpPending : null,
    done && card.makeUpShipmentCode ? T.makeUp(card.makeUpShipmentCode) : null,
    done && card.choice === "REDUCE" ? T.reducedMoney : null,
    status === "SUPERSEDED" ? T.superseded : null,
    status === "EXPIRED" ? T.expired : null,
  ].filter((said): said is string => said !== null);
}

/** What was to come of one kind of goods, what came, and what became of the rest. */
function Missing({ line }: { line: CustomerShortfallCard["lines"][number] }) {
  const why = shortfallReasonText(line.reasons);
  return (
    <>
      <span className="font-semibold">{line.productName ?? line.sku}</span>
      {`, giao ${formatNumber(line.shipmentCartons)} thùng, đã nhận ${formatNumber(line.receivedCartons)}`}
      {why ? <span className="text-ink-secondary"> ({why})</span> : null}
    </>
  );
}

/**
 * DELIVERY_SHORTFALL (16 §4.6 step 22a): posted at once when a delivery came with cartons missing on our side, updated in
 * place. No form (GT-43): the way forward is agreed in this talk (`onAnswer`) and recorded by us. No carton codes, no photos, no
 * incident, no internal note (BR-07): the customer's schema does not read those.
 */
export function ShortfallChatCard({
  messageId,
  payload,
  awaited,
  onAnswer,
}: {
  messageId: string;
  payload: CustomerShortfallCard;
  /** The customer's answer is waited for (`answeredInWords`). */
  awaited: boolean;
  onAnswer?: AnswerPaper | undefined;
}) {
  const { lines } = payload;
  const only = lines.length === 1 ? lines[0] : undefined;
  const ordered = useGoods({ orderId: payload.orderId });
  const goods = goodsAmong(
    ordered.goods,
    lines.map(({ productName, sku }) => ({ name: productName, sku })),
  );
  const { paidUp, failedBatches } = useOrderFacts(payload.orderId);
  const consequence = paidUp ? SHORTFALL_CHOICE_PAID_UP : SHORTFALL_CHOICE_CONSEQUENCE;
  const ways = offeredShortfallOptions(payload).map(({ choice, targetBatchSeq }) => {
    const again =
      choice === "MAKE_UP_WITH_NEXT_BATCH" &&
      targetBatchSeq !== null &&
      failedBatches.includes(targetBatchSeq);
    const label = again ? T.withRedelivery : shortfallChoiceLabel(choice, targetBatchSeq);
    return {
      label,
      note: again
        ? [T.withRedeliveryWay, paidUp ? null : SHORTFALL_DUE_LATER].filter(Boolean).join(" ")
        : consequence[choice],
      words: `Về ${formatNumber(payload.missingCartons)} thùng còn thiếu, tôi chọn ${label.charAt(0).toLowerCase()}${label.slice(1)}.`,
    };
  });
  return (
    <Slip
      kind={
        payload.deliveryBatchSeq == null ? "Giao hàng" : `Giao hàng đợt ${payload.deliveryBatchSeq}`
      }
      number={payload.deliveredOn ? `ngày ${formatDate(payload.deliveredOn)}` : null}
      state={
        awaited ? { label: ANSWER_AWAITED, tone: "warning" } : shortfallStatusMeta(payload.status)
      }
      yours={awaited}
      title={T.title(payload.missingCartons)}
      about={only ? <Missing line={only} /> : null}
      goods={goods}
      small
      actions={
        <>
          {onAnswer ? (
            <AnswerInWords messageId={messageId} besideWays={ways.length > 0} onAnswer={onAnswer} />
          ) : null}
          <SlipLink
            href={orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "shipping")}
          >
            Xem trong đơn hàng
          </SlipLink>
        </>
      }
    >
      {only ? null : (
        <ul aria-label="Sản phẩm giao thiếu" className="space-y-1">
          {lines.map((line) => (
            <li key={line.orderLineId} className="text-pretty">
              <Missing line={line} />
            </li>
          ))}
        </ul>
      )}
      <p className="max-w-[38em] text-pretty">{shortfallThresholdText(payload)}</p>
      {ways.length > 0 && paidUp ? <p>{T.paidUp}</p> : null}
      <Ways label={T.optionsLabel} ways={ways} onWrite={onAnswer} />
      {standingOf(payload).map((said) => (
        <p key={said} className="max-w-[38em] text-pretty">
          {said}
        </p>
      ))}
    </Slip>
  );
}
