import { invoiceNumberText } from "@/lib/einvoices";
import { shortfallStatusMeta, SHORTFALL_TEXT } from "@/lib/domain/shortfall-card";
import { formatMoney } from "@/lib/format/money";
import { installmentNumber, isFeeSeq } from "@/lib/installments";

import {
  cancellationRequestMeta,
  deliveryFailureMeta,
  productionStageMeta,
  returnRequestMeta,
  showsDecisionNote,
} from "./after-sales-labels";
import {
  cardKindLabel,
  tripOf,
  closedCardMeta,
  contractStatusMeta,
  installmentStatusMeta,
  mergeRequestStatusMeta,
  quoteStatusMeta,
  requestStatusMeta,
  sampleStatusMeta,
  shipmentStatusMeta,
} from "./labels";
import { isPastValidity } from "./message-selectors";

import type { ChatCard } from "./types";

/** A paper nothing is left to do on, in one line. */
export interface SettledLine {
  kind: string;
  number: string | null;
  /** What became of it. */
  said: string;
  /** When, if the paper says so itself. */
  at: string | null;
}

const QUOTE_ANSWERED = new Set(["ACCEPTED", "CONVERTED"]);
const QUOTE_OVER = new Set(["REJECTED", "EXPIRED", "CANCELLED"]);
const RETURN_OVER = new Set(["RESOLVED", "REJECTED", "CANCELLED", "EXPIRED"]);
export const isReturnOver = (status: string) => RETURN_OVER.has(status);
const SHORTFALL_OVER = new Set(["EXECUTED", "SUPERSEDED", "EXPIRED"]);

/** How long a paper that asks for nothing is still news: a weekend and a day. */
const NEWS_MS = 3 * 24 * 60 * 60 * 1000;

/** What a paper came to by its own status; null while it still has something to say or to ask. */
function ownWord(
  card: ChatCard,
  sentAt: string,
  now: number,
): Pick<SettledLine, "said" | "at"> | null {
  const { view } = card;
  const word = (said: string, at: string | null | undefined = null) => ({ said, at: at ?? null });
  const isNews = (at: string | null | undefined) => now - Date.parse(at ?? sentAt) < NEWS_MS;
  switch (view.type) {
    case "QUOTE": {
      const { status, validUntil, revising } = view.payload;
      if (revising) return null;
      if (QUOTE_ANSWERED.has(status)) return word("Đã chấp nhận");
      if (QUOTE_OVER.has(status)) return word(quoteStatusMeta(status).label);
      return isPastValidity(validUntil) ? word(quoteStatusMeta("EXPIRED").label) : null;
    }
    case "DESIGN_QUOTE_REQUEST": {
      const { quoteId, requestStatus } = view.payload;
      if (!quoteId && requestStatus !== "CLOSED") return null;
      return word(requestStatusMeta(requestStatus, quoteId).label);
    }
    case "PROJECT_QUOTE_REQUEST": {
      const { quoteId, status, outcome, merge } = view.payload;
      // An ask to be merged waits for its answer, and one that was declined says why: both stay open.
      if (merge?.state === "PENDING" || merge?.state === "DECLINED") return null;
      if (!quoteId && status !== "CLOSED" && !outcome) return null;
      return word(
        (mergeRequestStatusMeta(merge?.state) ?? requestStatusMeta(status, quoteId, outcome)).label,
      );
    }
    case "CONTRACT": {
      const { status, signedOn, cancelledAt } = view.payload;
      if (status === "SIGNED") return word("Đã ký", signedOn);
      return status === "CANCELLED" ? word(contractStatusMeta(status).label, cancelledAt) : null;
    }
    case "TRANSFER": {
      const { status, amount, overdue } = view.payload;
      if (status === "CANCELLED") return word(installmentStatusMeta(status, false).label);
      return status === "PAID" || amount <= 0
        ? word(installmentStatusMeta("PAID", overdue === true).label)
        : null;
    }
    case "SAMPLE_APPROVAL": {
      const { status, answeredAt } = view.payload;
      return status === "APPROVED" || status === "REPRINT_REQUESTED"
        ? word(sampleStatusMeta(status).label, answeredAt)
        : null;
    }
    case "PRODUCTION_PROGRESS":
      return view.payload.stage === "ARRIVED" ? word(productionStageMeta("ARRIVED").label) : null;
    case "CSAT":
      return view.payload.score
        ? word(`${view.payload.score}/${view.payload.scale ?? 5} sao`)
        : null;
    case "RETURN_REQUEST": {
      const { status, refundedAmount } = view.payload;
      return isReturnOver(status) ? word(returnRequestMeta(status, refundedAmount).label) : null;
    }
    case "DELIVERY_FAILURE": {
      const { status } = view.payload;
      return status === "REDELIVERED" || status === "CANCELLED"
        ? word(deliveryFailureMeta(status).label)
        : null;
    }
    // The next three ask for nothing: an answer, a file to fetch, goods that came. They lie open while they are news.
    case "CANCELLATION_REQUEST": {
      const { status, decidedAt } = view.payload;
      return showsDecisionNote(status) && !isNews(decidedAt)
        ? word(cancellationRequestMeta(status).label, decidedAt)
        : null;
    }
    case "INVOICE": {
      const { grandTotal, currency, issueDate } = view.payload;
      if (isNews(issueDate)) return null;
      return word(
        grandTotal == null
          ? "Đã phát hành"
          : formatMoney(grandTotal, currency === "USD" || currency === "CNY" ? currency : "VND"),
        issueDate,
      );
    }
    case "ORDER_STATUS": {
      const { status, occurredAt } = view.payload;
      return status === "DELIVERED" && !isNews(occurredAt)
        ? word(shipmentStatusMeta(status).label, occurredAt)
        : null;
    }
    case "DELIVERY_SHORTFALL": {
      const { status, executedAt } = view.payload;
      return SHORTFALL_OVER.has(status)
        ? word(shortfallStatusMeta(status).label, executedAt)
        : null;
    }
    default:
      return null;
  }
}

/** What a paper came to by the card round it: replaced by a newer one, run out, closed. */
function replacedWord({ state, view }: ChatCard): Pick<SettledLine, "said" | "at"> | null {
  if (view.type === "UNKNOWN" || view.type === "INVOICE") return null;
  // An earlier step of a delivery is replaced by the next one: what was on its way then has only left the warehouse.
  if (view.type === "ORDER_STATUS") {
    const { status, occurredAt } = view.payload;
    if (state !== "SUPERSEDED") return null;
    return {
      said: status === "HANDED_OVER" ? "Đã rời kho" : shipmentStatusMeta(status).label,
      at: occurredAt ?? null,
    };
  }
  const closed = closedCardMeta(state);
  return closed ? { said: closed.label, at: null } : null;
}

function numberOf({ view }: ChatCard): string | null {
  switch (view.type) {
    case "QUOTE":
    case "CONTRACT":
      return view.payload.number;
    case "TRANSFER": {
      const { seq } = view.payload;
      return seq == null || isFeeSeq(seq) ? null : `đợt ${installmentNumber(seq)}`;
    }
    case "SAMPLE_APPROVAL":
      return view.payload.roundNo ? `lần ${view.payload.roundNo}` : null;
    case "ORDER_STATUS":
    case "DELIVERY_FAILURE":
      return tripOf(view.payload.shipmentCode);
    case "INVOICE":
      return invoiceNumberText(view.payload);
    case "RETURN_REQUEST":
      return view.payload.rmaNumber ?? null;
    case "PRODUCTION_PROGRESS":
      return view.payload.batchSeq ? `đợt giao ${view.payload.batchSeq}` : null;
    case "DELIVERY_SHORTFALL":
      return SHORTFALL_TEXT.title(view.payload.missingCartons).toLowerCase();
    default:
      return null;
  }
}

/**
 * One line for a paper that is settled, was replaced or is no longer news, so an old one does not stand between what is
 * said now; null for one that still matters.
 */
export function settledLineOf(
  card: ChatCard,
  sentAt: string,
  now: number = Date.now(),
): SettledLine | null {
  const word = ownWord(card, sentAt, now) ?? replacedWord(card);
  return word ? { ...word, kind: cardKindLabel(card.kind), number: numberOf(card) } : null;
}
