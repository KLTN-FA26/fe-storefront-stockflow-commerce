import {
  CONTRACT_STATUS,
  INSTALLMENT_STATUS,
  QUOTE_STATUS,
  statusMetaOf,
} from "@/lib/domain/status-map";
import { lastDayToSendBack } from "@/lib/domain/return-window";
import { daysUntil } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { installmentNumber, isFeeSeq } from "@/lib/installments";

import { returnRequestMeta } from "./after-sales-labels";
import { ANSWER_AWAITED, sampleStatusMeta } from "./labels";
import { isPastValidity } from "./message-selectors";
import { dayMonth } from "./when";

import type { ChatCard, ChatMessage } from "./types";

/*
 * What waits for the customer always leads: in the list, in the docket and on the papers alike. Which papers wait, in
 * what order, and what each wait is called is said here and nowhere else.
 */

/** What a paper in the talk asks of the customer. */
export interface Ask {
  messageId: string;
  seq: number;
  /** The deal it belongs to; null for none. */
  deal: string | null;
  kind: ChatCard["view"]["type"];
  /** The word on its button, in the docket and on the paper alike. */
  label: string;
  /** Where the deal stands because of it: the headline of its docket. */
  state: string;
  /** Until when, where the paper says so. */
  due: string | null;
  /** Money whose day has passed. */
  overdue: boolean;
  /** How much is to be paid. */
  amount: string | null;
}

const TO_PAY = {
  DUE: INSTALLMENT_STATUS.DUE.label,
  PARTIALLY_PAID: INSTALLMENT_STATUS.DUE.label,
};

/** What an open paper asks of the customer, by its kind and status, in the words its own page has for it. */
const ASKED: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  QUOTE: { SENT: QUOTE_STATUS.SENT.label },
  CONTRACT: { SENT: CONTRACT_STATUS.SENT.label },
  SAMPLE_APPROVAL: { WAITING: sampleStatusMeta("WAITING").label },
  PAYMENT_INFO: TO_PAY,
  PAYMENT_REMINDER: TO_PAY,
  DELIVERY_SHORTFALL: { SENT: ANSWER_AWAITED },
  RETURN_REQUEST: { AWAITING_RETURN: returnRequestMeta("AWAITING_RETURN", null).label },
};
export const askedWordOf = (kind: string, status: string | null | undefined): string | null =>
  (status ? ASKED[kind]?.[status] : undefined) ?? null;

const PAID = new Set(["PAID", "CANCELLED", "NOT_DUE"]);
const UNSETTLED_FAILURE = new Set(["OPEN", "AWAITING_CUSTOMER"]);

/**
 * A paper that is answered in the talk itself: goods nobody took and cartons that are missing have no form (GT-43), the
 * customer says what they want done and we record it.
 */
export function answeredInWords({ state, view }: ChatCard): boolean {
  if (state !== "OPEN") return false;
  if (view.type === "DELIVERY_SHORTFALL") return view.payload.status === "SENT";
  return (
    view.type === "DELIVERY_FAILURE" &&
    UNSETTLED_FAILURE.has(view.payload.status) &&
    !view.payload.awaitingReceipt
  );
}

const isAnswerableQuote = (card: ChatCard) =>
  card.view.type === "QUOTE" &&
  card.state === "OPEN" &&
  card.customerActions.includes("ACCEPT") &&
  !isPastValidity(card.view.payload.validUntil);

/** Where a paper stands in the talk, for a jump to it. */
export interface Place {
  id: string;
  seq: number;
}

/**
 * CONTRACT message id -> the supplementary quote of the same deal still to be answered: until it is, the contract cannot
 * be signed (BE `requireNoOpenSupplementForCustomer`).
 */
export function supplementsBeforeSigning(timeline: readonly ChatMessage[]): Record<string, Place> {
  const open = new Map<string, Place>();
  for (const { id, seq, card, deal, deleted } of timeline) {
    if (!card || deleted || !deal || !isAnswerableQuote(card)) continue;
    if (card.view.type === "QUOTE" && card.view.payload.kind === "SUPPLEMENT")
      open.set(deal.key, { id, seq });
  }
  return Object.fromEntries(
    timeline.flatMap(({ id, card, deal }) => {
      const quote = deal ? open.get(deal.key) : undefined;
      return quote && card?.view.type === "CONTRACT" && card.view.payload.status === "SENT"
        ? [[id, quote]]
        : [];
    }),
  );
}

type Asked = Pick<Ask, "label" | "state"> & Partial<Pick<Ask, "due" | "overdue" | "amount">>;

function askedBy(card: ChatCard): Asked | null {
  if (card.state !== "OPEN") return null;
  const { view } = card;
  switch (view.type) {
    case "QUOTE":
      return isAnswerableQuote(card)
        ? {
            label: "Trả lời báo giá",
            state:
              view.payload.kind === "SUPPLEMENT"
                ? "Chờ trả lời báo giá bổ sung"
                : "Chờ trả lời báo giá",
            due: view.payload.validUntil ?? null,
          }
        : null;
    case "CONTRACT":
      return view.payload.status === "SENT"
        ? { label: "Ký hợp đồng", state: "Chờ Quý khách ký hợp đồng" }
        : null;
    case "TRANSFER": {
      const { amount, currency, dueDate, overdue, seq, status } = view.payload;
      if (amount <= 0 || PAID.has(status ?? "")) return null;
      const late = overdue === true || (dueDate ? daysUntil(dueDate) < 0 : false);
      return {
        label:
          seq == null || isFeeSeq(seq)
            ? "Chuyển khoản"
            : `Chuyển khoản đợt ${installmentNumber(seq)}`,
        state: late
          ? "Quá hạn thanh toán"
          : statusMetaOf(INSTALLMENT_STATUS, "DUE", "Chờ thanh toán").label,
        due: dueDate ?? null,
        overdue: late,
        amount: formatMoney(amount, currency === "USD" || currency === "CNY" ? currency : "VND"),
      };
    }
    case "SAMPLE_APPROVAL":
      return card.customerActions.includes("APPROVE")
        ? { label: "Duyệt mẫu in", state: "Chờ Quý khách duyệt mẫu in" }
        : null;
    case "DELIVERY_FAILURE":
      return answeredInWords(card)
        ? {
            label: "Trả lời về chuyến giao",
            state: ANSWER_AWAITED,
            due: view.payload.dueAt ?? null,
          }
        : null;
    case "DELIVERY_SHORTFALL":
      return answeredInWords(card)
        ? {
            label: "Trả lời về phần thiếu",
            state: ANSWER_AWAITED,
            due: view.payload.chooseDueOn ?? null,
          }
        : null;
    case "RETURN_REQUEST":
      return view.payload.status === "AWAITING_RETURN"
        ? {
            label: "Gửi hàng trả về kho",
            state: returnRequestMeta("AWAITING_RETURN", null).label,
            due: lastDayToSendBack(view.payload.returnDeadline),
          }
        : null;
    default:
      return null;
  }
}

/** Money overdue, then what has a day, then what has none. */
const rankOf = ({ overdue, due }: Ask) => (overdue ? 0 : due ? 1 : 2);
const timeOf = ({ due }: Ask) => (due ? Date.parse(due) || 0 : 0);

/**
 * The papers that wait for the customer, the most pressing first: overdue money, then the nearest day, those without a
 * day last. One installment asked for twice is asked for once, by the newer paper.
 */
export function asksOf(
  timeline: readonly ChatMessage[],
  signedCopies: Readonly<Record<string, string>>,
): Ask[] {
  const installments = new Set<string>();
  const later = supplementsBeforeSigning(timeline);
  return [...timeline]
    .sort((a, b) => b.seq - a.seq)
    .flatMap(({ id, seq, card, deal, deleted }): Ask[] => {
      if (!card || deleted || signedCopies[id] || later[id]) return [];
      const asked = askedBy(card);
      if (!asked) return [];
      if (card.view.type === "TRANSFER") {
        const { installmentId } = card.view.payload;
        if (installments.has(installmentId)) return [];
        installments.add(installmentId);
      }
      return [
        {
          due: null,
          overdue: false,
          amount: null,
          ...asked,
          messageId: id,
          seq,
          deal: deal?.key ?? null,
          kind: card.view.type,
        },
      ];
    })
    .sort((a, b) => rankOf(a) - rankOf(b) || timeOf(a) - timeOf(b) || b.seq - a.seq);
}

/** "30.723.840 ₫, hạn 28/12": how much and until when; null where the paper says neither. */
export function askNote({ amount, due, overdue }: Ask): string | null {
  const day = due ? `${overdue ? "quá hạn từ" : "hạn"} ${dayMonth(due)}` : null;
  return [amount, day].filter(Boolean).join(", ") || null;
}
