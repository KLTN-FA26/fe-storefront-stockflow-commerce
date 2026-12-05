/**
 * Chat by deal, option A, customer side (contract `chat-deal-api.md`): which chips the filter row shows, how a deal is
 * named and coloured, the thread under a filter, what a reply quotes and what a new message is sent with. Pure.
 */

import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";
import { CHAT_LATEST_CARD_KIND } from "@/constants/chat-latest-status";

import { DEAL_DESIGN_KEY } from "./deal-schemas";
import { isCustomerVisible } from "./schemas";

import type { MessagePages } from "./message-selectors";
import type { ChatContext, ChatDeal, ChatDeals, ChatMessage, ChatMessageDeal } from "./types";

export { DEAL_DESIGN_KEY };

/** From this many deals the row folds them into one "Giao dịch n ▾" menu (owner decision). */
export const DEAL_CHIPS_MAX = 3;

/** The widths (px) the filter row has to fit: its own, the gap, the fixed chips and each deal chip in order. */
export interface DealRowWidths {
  available: number;
  gap: number;
  all: number;
  design: number;
  /** The "+n" menu trigger that holds the chips with no room. */
  more: number;
  deals: readonly number[];
}

/**
 * How many deal chips the row shows before the rest fold into "+n": all of them when they fit, else the most that
 * fit beside "Tất cả", "+n" and "Thiết kế" (owner, 2026-12-05: the row never scrolls). Unmeasured (0 wide) means all.
 */
export function dealChipsThatFit({
  available,
  gap,
  all,
  design,
  more,
  deals,
}: DealRowWidths): number {
  const sum = (count: number) => deals.slice(0, count).reduce((total, width) => total + width, 0);
  if (available <= 0 || all + design + sum(deals.length) + gap * (deals.length + 1) <= available) {
    return deals.length;
  }
  for (let count = deals.length - 1; count > 0; count -= 1) {
    if (all + more + design + sum(count) + gap * (count + 2) <= available) return count;
  }
  return 0;
}

/** A deal's colour: a dot, never a whole surface. "Thiết kế" is grey. */
export type DealTone = "positive" | "special" | "info" | "warning" | "neutral";
const DEAL_TONES: readonly DealTone[] = ["positive", "special", "info", "warning"];

/**
 * The deals in one stable order, oldest first: keys are UUIDv7 ids of quotes (or orders), so they sort by creation.
 * The BE lists them by latest message; chips that swap places under the pointer each time a message arrives would be
 * worse than a fixed order.
 */
export const dealsInOrder = (deals: readonly ChatDeal[]): ChatDeal[] =>
  [...deals].sort((a, b) => a.key.localeCompare(b.key));

/** Each deal's tone by its place in the stable order, so a deal keeps its colour while the thread grows. */
export function dealTonesOf(deals: readonly ChatDeal[]): ReadonlyMap<string, DealTone> {
  const tones = new Map<string, DealTone>([[DEAL_DESIGN_KEY, "neutral"]]);
  dealsInOrder(deals).forEach((deal, index) => {
    tones.set(deal.key, DEAL_TONES[index % DEAL_TONES.length] ?? "neutral");
  });
  return tones;
}

/** A deal's name: its visible numbers ("QT-… · SO-…"), as the BE joins them. */
export const dealNameOf = (deal: Pick<ChatDeal, "label" | "quote" | "order">): string =>
  deal.label?.trim() || deal.quote?.number || deal.order?.number || T.deal;

/** A message's deal as its tag reads: "Thiết kế", or the deal's numbers. */
export function messageDealNameOf(deal: ChatMessageDeal): string {
  if (deal.design || deal.key === DEAL_DESIGN_KEY) return T.design;
  return deal.label?.trim() || deal.quoteNumber || deal.orderNumber || T.deal;
}

/** Whether the conversation has anything to filter by: a deal the customer sees, or a "Thiết kế" message. */
export const hasDealFilters = (deals: ChatDeals | undefined): boolean =>
  !!deals && (deals.deals.length > 0 || (deals.design?.messageCount ?? 0) > 0);

/** Whether the filter in the URL is one the customer may use; an unknown or hidden deal would 404. */
export const isKnownFilter = (deals: ChatDeals, key: string): boolean =>
  key === DEAL_DESIGN_KEY || deals.deals.some((deal) => deal.key === key);

const oldestSeqOf = (data: MessagePages | undefined): number =>
  (data?.pages ?? []).reduce(
    (low, page) => page.items.reduce((min, message) => Math.min(min, message.seq), low),
    Infinity,
  );

/**
 * The thread under a deal filter, oldest first. The filtered pages (§5) hold the deal's history; the whole thread's
 * cache holds what arrived, was sent or changed since (socket, catch-up, sends), so its copy of a message wins. A
 * message of the whole thread joins only above the oldest filtered one, or there would be gaps between them.
 */
export function dealTimelineOf(
  dealPages: MessagePages | undefined,
  whole: readonly ChatMessage[],
  key: string,
): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const page of dealPages?.pages ?? []) {
    for (const message of page.items) {
      if (isCustomerVisible(message) && !byId.has(message.id)) byId.set(message.id, message);
    }
  }
  const lastPage = dealPages?.pages.at(-1);
  const complete =
    !!dealPages && (lastPage?.nextBefore === null || lastPage?.nextBefore === undefined);
  const floor = complete ? -Infinity : oldestSeqOf(dealPages);
  for (const message of whole) {
    if (message.deal?.key === key && message.seq >= floor) byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

/** A message one may answer with "Trả lời": a person's text or file, or a card; not a system line or a deleted one. */
export const canReplyTo = (message: ChatMessage): boolean =>
  !message.deleted && message.kind !== "SYSTEM" && message.kind !== "INTERNAL_NOTE";

const NUMBER_FIELDS = ["number", "rmaNumber", "orderNumber", "code", "shipmentCode"] as const;

/** A card's document number, from whichever payload field its kind names it by. */
function cardNumberOf(message: ChatMessage): string | null {
  const view = message.card?.view as { payload?: Record<string, unknown> } | undefined;
  const payload = view?.payload;
  if (!payload) return null;
  for (const field of NUMBER_FIELDS) {
    const value = payload[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

const cardKindName = (kind: string | null | undefined) =>
  (kind ? CHAT_LATEST_CARD_KIND[kind] : undefined) ?? T.document;

const shorten = (text: string, max = 80) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** What a quote block or the reply chip says of a message: who and what, in one line. */
export interface QuotedLine {
  /** "Bạn", Sales' name, or the card's kind and number. */
  who: string;
  /** The text, the file's name; null for a card. */
  what: string | null;
}

/** The quoted line of `replyTo` as the BE sends it (excerpt at most 120 characters, null for a card or a file). */
export function quotedLineOf(replyTo: NonNullable<ChatMessage["replyTo"]>): QuotedLine {
  if (replyTo.cardKind) {
    return {
      who: [cardKindName(replyTo.cardKind), replyTo.cardNumber].filter(Boolean).join(" "),
      what: null,
    };
  }
  const who = replyTo.senderType === "CUSTOMER" ? T.you : replyTo.senderName?.trim() || T.sales;
  if (replyTo.deleted) return { who, what: T.takenBack };
  return { who, what: replyTo.excerpt?.trim() ? shorten(replyTo.excerpt.trim()) : T.file };
}

/** The same line for a message held in the thread (the reply chip, before the reply exists). */
export function quotedLineOfMessage(message: ChatMessage): QuotedLine {
  if (message.kind === "CARD" && message.card) {
    return {
      who: [cardKindName(message.card.kind), cardNumberOf(message)].filter(Boolean).join(" "),
      what: null,
    };
  }
  const who = message.senderType === "CUSTOMER" ? T.you : message.senderName?.trim() || T.sales;
  const body = message.body?.trim();
  const file = message.attachments[0]?.fileName;
  return { who, what: body ? shorten(body) : (file ?? T.file) };
}

/**
 * What a new message is sent with. While a deal filter is on and its "Gắn:" chip was not removed, the message joins
 * that deal, a reply too: the BE gives a reply the deal of what it quotes and uses `deal` when that message has none,
 * so a reply to an untagged message stays in the filtered view instead of leaving it.
 */
export function sendTagOf(input: {
  replyTo: ChatMessage | null;
  filter: string | null;
  detached: boolean;
}): { replyToId?: string; deal?: string } {
  const deal = input.filter && !input.detached ? { deal: input.filter } : {};
  return input.replyTo ? { replyToId: input.replyTo.id, ...deal } : deal;
}

/** Context kinds whose document belongs to a deal (shown in the deal's block, not again below). */
const DEAL_DOCUMENT_KINDS = new Set(["QUOTE", "ORDER", "CONTRACT", "EINVOICE"]);

/** The ids of every document a deal names, to keep them out of the panel's other rows. */
function dealDocumentIds(deals: readonly ChatDeal[]): Set<string> {
  const ids = new Set<string>();
  for (const deal of deals) {
    if (deal.quote) ids.add(deal.quote.id);
    if (deal.order) ids.add(deal.order.id);
    if (deal.contract) ids.add(deal.contract.id);
    for (const invoice of deal.invoices) ids.add(invoice.id);
  }
  return ids;
}

/**
 * The panel grouped by deal: each deal's block, the "Thiết kế" block (the designs the conversation is about), and the
 * contexts no deal holds (the project, a product, a document of a deal the customer does not see), as before.
 */
export function dealPanelOf(deals: ChatDeals, contexts: readonly ChatContext[]) {
  const inDeals = dealDocumentIds(deals.deals);
  return {
    deals: dealsInOrder(deals.deals),
    designCount: deals.design?.messageCount ?? 0,
    designs: contexts.filter((context) => context.kind === "DESIGN"),
    others: contexts.filter(
      (context) =>
        context.kind !== "DESIGN" &&
        !(DEAL_DOCUMENT_KINDS.has(context.kind) && inDeals.has(context.refId)),
    ),
  };
}
