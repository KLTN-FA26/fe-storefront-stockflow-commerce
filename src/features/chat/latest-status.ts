import {
  CHAT_LATEST_CARD_KIND,
  CHAT_LATEST_STATUS_LABELS as L,
} from "@/constants/chat-latest-status";

import {
  CONTRACT_STATUS,
  INSTALLMENT_STATUS,
  ORDER_STATUS,
  QUOTE_REQUEST_STATUS,
  QUOTE_STATUS,
} from "@/lib/domain/status-map";

import { shortfallStatusMeta, SHORTFALL_STATUSES } from "@/lib/domain/shortfall-card";

import type { StatusMeta } from "@/lib/domain/status-map";
import type { ChatConversation } from "./types";

type LatestStatus = NonNullable<ChatConversation["latestStatus"]>;

const SAMPLE_STATUS: Readonly<Record<string, StatusMeta>> = {
  WAITING: { label: L.sample.WAITING ?? L.waiting, tone: "warning" },
  APPROVED: { label: L.sample.APPROVED ?? L.waiting, tone: "positive" },
  REPRINT_REQUESTED: { label: L.sample.REPRINT_REQUESTED ?? L.waiting, tone: "info" },
};

/** The status table of each card kind whose payload status the FE knows; any other kind reads as "waiting". */
const TABLES: Readonly<Record<string, Readonly<Record<string, StatusMeta>>>> = {
  QUOTE_REQUEST: QUOTE_REQUEST_STATUS,
  QUOTE: QUOTE_STATUS,
  CONTRACT: CONTRACT_STATUS,
  ORDER_STATUS: ORDER_STATUS,
  PAYMENT_INFO: INSTALLMENT_STATUS,
  PAYMENT_REMINDER: INSTALLMENT_STATUS,
  SAMPLE_APPROVAL: SAMPLE_STATUS,
  // P7: "Đang chờ cửa hàng xử lý" / "Chờ Sale thực hiện"… (17 §5.8, GT-43)
  DELIVERY_SHORTFALL: Object.fromEntries(
    SHORTFALL_STATUSES.map((status) => [status, shortfallStatusMeta(status)]),
  ),
};

export interface LatestStatusView {
  /** "Hợp đồng HD-…": the card's kind in words, then its document number when it has one. */
  title: string;
  badge: StatusMeta;
}

/**
 * The list row's line about the card the conversation waits on (UX round 3, K6): null when there is none or it carries
 * no status, so the row shows no empty line; an unknown kind or status never repeats the line's own heading.
 */
export function latestStatusView(latest: LatestStatus | null | undefined): LatestStatusView | null {
  if (!latest?.status) return null;
  const kind = CHAT_LATEST_CARD_KIND[latest.cardKind] ?? L.unknownKind;
  const table = TABLES[latest.cardKind] ?? {};
  const known = table[latest.status];
  return {
    title: latest.number ? `${kind} ${latest.number}` : kind,
    badge: known ?? { label: L.waiting, tone: "warning" },
  };
}

/**
 * The newest document the conversation is about, as a project group's row names it ("Hợp đồng HD-…"): the latest
 * card's kind in words and its number. Null for no card or a kind the FE has no word for.
 */
export function latestDocumentTitle(latest: LatestStatus | null | undefined): string | null {
  const kind = latest ? CHAT_LATEST_CARD_KIND[latest.cardKind] : undefined;
  if (!latest || !kind) return null;
  return latest.number ? `${kind} ${latest.number}` : kind;
}
