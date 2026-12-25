/**
 * Chat by deal, option A, customer side (contract `chat-deal-api.md`): the deals a conversation can be filtered by, the
 * thread under a filter, what a reply quotes and what a new message is sent with. Pure.
 */

import { DEAL_DESIGN_KEY } from "./deal-schemas";
import { cardKindLabel, tripOf } from "./labels";
import { isCustomerVisible } from "./schemas";

import type { MessagePages } from "./message-selectors";
import type { ChatContext, ChatDeal, ChatDeals, ChatMessage, ChatMessageDeal } from "./types";

export { DEAL_DESIGN_KEY };

/**
 * The deals in one stable order, oldest first: keys are UUIDv7 ids of quotes (or orders), so they sort by creation.
 * The BE lists them by latest message; chips that swap places under the pointer each time a message arrives would be
 * worse than a fixed order.
 */
export const dealsInOrder = (deals: readonly ChatDeal[]): ChatDeal[] =>
  [...deals].sort((a, b) => a.key.localeCompare(b.key));

/** What stands for a deal whose goods are not known (yet): its numbers, as the BE joins them ("QT-… · SO-…"). */
export function dealNumbersOf(deal: {
  design?: boolean | null | undefined;
  key: string;
  label?: string | null | undefined;
  quoteNumber?: string | null | undefined;
  orderNumber?: string | null | undefined;
}): string {
  if (deal.design || deal.key === DEAL_DESIGN_KEY) return "Thiết kế";
  return deal.label?.trim() || deal.quoteNumber || deal.orderNumber || "Giao dịch";
}

/** A deal of the conversation as a message names it (`ChatMessageView.Deal`). */
export const messageDealOf = (deal: ChatDeal): ChatMessageDeal => ({
  key: deal.key,
  design: false,
  label: deal.label ?? null,
  quoteId: deal.quote?.id ?? null,
  quoteNumber: deal.quote?.number ?? null,
  orderId: deal.order?.id ?? null,
  orderNumber: deal.order?.number ?? null,
});

/**
 * The deal a talk is about while no message of it is tagged with one: the order, else the quote, it was opened from or
 * last attached to. Its number and its status are all the conversation knows of it; one still in draft is not theirs to
 * see.
 */
export function dealOfContexts(contexts: readonly ChatContext[]): ChatDeal | undefined {
  const newest = (kind: string) =>
    contexts
      .filter((context) => context.kind === kind && context.status !== "DRAFT")
      .sort((a, b) => (b.attachedAt ?? "").localeCompare(a.attachedAt ?? ""))[0];
  const order = newest("ORDER");
  const main = order ?? newest("QUOTE");
  if (!main) return undefined;
  const document = { id: main.refId, number: main.label, status: main.status };
  return {
    key: main.refId,
    label: main.label,
    quote: order ? null : document,
    order: order ? document : null,
    invoices: [],
    requests: [],
  };
}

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

/** Most telling first: a paper about one delivery is known by it, not by the order that has several. */
const NUMBER_FIELDS = ["number", "rmaNumber", "shipmentCode", "orderNumber", "code"] as const;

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

/** A paper by its kind and number; one about a delivery by which trip it was, not by the code of the trip. */
const paperName = (kind: string | null | undefined, number: string | null | undefined) =>
  [cardKindLabel(kind), tripOf(number) ?? number].filter(Boolean).join(" ");

const shorten = (text: string, max = 80) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

const A_FILE = "Tệp đính kèm";

/** Who wrote a message: the customer, one of ours by name, or the company. */
const personOf = (message: {
  senderType?: string | null | undefined;
  senderName?: string | null | undefined;
}) => (message.senderType === "CUSTOMER" ? "Quý khách" : message.senderName?.trim() || "Chúng tôi");

/** What a quote block or the reply chip says of a message: who and what, in one line. */
export interface QuotedLine {
  /** "Quý khách", our person's name, or the card's kind and number. */
  who: string;
  /** The text, the file's name; null for a card. */
  what: string | null;
}

/** The quoted line of `replyTo` as the BE sends it (excerpt at most 120 characters, null for a card or a file). */
export function quotedLineOf(replyTo: NonNullable<ChatMessage["replyTo"]>): QuotedLine {
  if (replyTo.cardKind) {
    return {
      who: paperName(replyTo.cardKind, replyTo.cardNumber),
      what: null,
    };
  }
  const who = personOf(replyTo);
  if (replyTo.deleted) return { who, what: "Tin nhắn đã thu hồi" };
  return { who, what: replyTo.excerpt?.trim() ? shorten(replyTo.excerpt.trim()) : A_FILE };
}

/** The same line for a message held in the thread (the reply chip, before the reply exists). */
export function quotedLineOfMessage(message: ChatMessage): QuotedLine {
  if (message.kind === "CARD" && message.card) {
    return {
      who: paperName(message.card.kind, cardNumberOf(message)),
      what: null,
    };
  }
  const who = personOf(message);
  const body = message.body?.trim();
  const file = message.attachments[0]?.fileName;
  return { who, what: body ? shorten(body) : (file ?? A_FILE) };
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

/** Context kinds whose document belongs to a deal: named there, not again beside it. */
const DEAL_DOCUMENT_KINDS = new Set(["QUOTE", "ORDER", "CONTRACT", "EINVOICE"]);

/** The contexts no deal holds: a design, a product, a document of a deal the customer does not see. */
export function outsideDeals(
  deals: readonly ChatDeal[],
  contexts: readonly ChatContext[],
): ChatContext[] {
  const ids = new Set(
    deals.flatMap((deal) =>
      [deal.quote?.id, deal.order?.id, deal.contract?.id, ...deal.invoices.map(({ id }) => id)].map(
        (id) => id ?? "",
      ),
    ),
  );
  return contexts.filter(
    (context) => !(DEAL_DOCUMENT_KINDS.has(context.kind) && ids.has(context.refId)),
  );
}
