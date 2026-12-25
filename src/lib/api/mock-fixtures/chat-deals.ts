/**
 * Chat by deal, option A, as the BE runs it for the customer (contract `chat-deal-api.md`), in memory: the deals the
 * mock knows, which one a message or a card belongs to, what the customer may see of each, and the views of §2 and
 * §6. The chat store (`chat.ts`) asks this book; it owns no message.
 *
 * A deal is keyed by its standard quote's id (an order with no quote: the order's id). The customer sees a deal once
 * its quote was sent or its order is past DRAFT; a deal they cannot see reads as no deal for them and is not listed.
 *
 * Mock layer only.
 */

type Payload = Record<string, unknown>;

export const DEAL_DESIGN_KEY = "DESIGN";

export interface MockDeal {
  key: string;
  /** The design project of its standard quote; null = the general conversation's. */
  projectId: string | null;
  quote: { id: string; number: string; status: string; visible: boolean } | null;
  /** Supplementary quotes (`-BSn`) of the deal: a card about one belongs to the deal. */
  supplementQuoteIds?: string[];
  order: {
    id: string;
    number: string;
    status: string;
    total: number;
    currency: string;
    visible: boolean;
  } | null;
  contract: { id: string; number: string; status: string; visible: boolean } | null;
  installments: {
    paid: number;
    total: number;
    paidAmount: number;
    totalAmount: number;
    outstanding: number;
    nextDueDate?: string;
    nextDueAmount?: number;
  } | null;
  shipping: { deliveryBatches: number; shipments: Payload[] } | null;
  invoices: Payload[];
}

/** What the book needs to know of a stored message. */
export interface DealMessage {
  id: string;
  seq: number;
  kind: string;
  visibility: string;
  senderType: string;
  senderName?: string;
  body?: string;
  deleted: boolean;
  /** Tagged when sent (or later by Sales): a deal key or `DESIGN`. */
  deal?: string;
  replyToId?: string;
  card?: { kind: string; payload: Payload };
}

const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

const compact = (fields: Payload): Payload =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== null && value !== undefined),
  );

export type MockDealBook = ReturnType<typeof createMockDealBook>;

export function createMockDealBook() {
  const deals: MockDeal[] = [];

  const byKey = (key: string) => deals.find((deal) => deal.key === key) ?? null;
  const shown = (deal: MockDeal) => !!deal.quote?.visible || !!deal.order?.visible;

  /** A quote (standard or supplement) or an order id → its deal. */
  function ofDocument(id: string | null): MockDeal | null {
    if (!id) return null;
    return (
      deals.find(
        (deal) =>
          deal.key === id ||
          deal.quote?.id === id ||
          deal.order?.id === id ||
          (deal.supplementQuoteIds ?? []).includes(id),
      ) ?? null
    );
  }

  /** §1 table: which deal a card has, from its payload. */
  function ofCard(card: { kind: string; payload: Payload }): string | null {
    const p = card.payload;
    switch (card.kind) {
      case "QUOTE":
        return ofDocument(str(p.quoteId))?.key ?? null;
      case "QUOTE_REQUEST": {
        const merge = p.merge as Payload | null | undefined;
        const merged = merge?.state === "ABSORBED" ? str(merge.quoteId) : null;
        return ofDocument(str(p.quoteId) ?? merged)?.key ?? null;
      }
      case "SAMPLE_APPROVAL":
        return ofDocument(str(p.salesOrderId))?.key ?? null;
      case "CSAT_SURVEY":
        return null;
      default:
        return ofDocument(str(p.orderId))?.key ?? null;
    }
  }

  /** The message's tag: what it was sent or tagged with, else its card's deal. */
  const keyOf = (message: DealMessage): string | null =>
    message.deal ?? (message.card ? ofCard(message.card) : null);

  /** §2 `deal` as the customer sees it: null for none, or for a deal they cannot see. */
  function customerView(message: DealMessage): Payload | null {
    const key = keyOf(message);
    if (!key) return null;
    if (key === DEAL_DESIGN_KEY) return { key, design: true };
    const deal = byKey(key);
    if (!deal || !shown(deal)) return null;
    const quoteNumber = deal.quote?.visible ? deal.quote.number : null;
    const orderNumber = deal.order?.visible ? deal.order.number : null;
    return compact({
      key,
      design: false,
      label: [quoteNumber, orderNumber].filter(Boolean).join(" · ") || null,
      quoteId: deal.quote?.visible ? deal.quote.id : null,
      quoteNumber,
      orderId: deal.order?.visible ? deal.order.id : null,
      orderNumber,
    });
  }

  /** §2 `replyTo`: the quoted message, enough to draw it and jump to it. */
  function replyView(target: DealMessage | undefined): Payload | null {
    if (!target) return null;
    const card = target.card;
    const number = card
      ? (str(card.payload.number) ??
        str(card.payload.shipmentCode) ??
        str(card.payload.orderNumber) ??
        str(card.payload.code))
      : null;
    return compact({
      id: target.id,
      seq: target.seq,
      kind: target.kind,
      senderType: target.senderType,
      senderName: target.senderName,
      excerpt: card || target.deleted || !target.body ? null : target.body.slice(0, 120),
      cardKind: card?.kind,
      cardNumber: number,
      deleted: target.deleted,
    });
  }

  /**
   * §1 a deal the customer may send with or read by: `DESIGN`, or a deal (by key, or a quote / order id of it) of the
   * conversation's own project that they can see. Null when not (404 CHAT_DEAL_NOT_FOUND).
   */
  function resolve(ref: string, projectId: string | null): string | null {
    if (ref === DEAL_DESIGN_KEY) return DEAL_DESIGN_KEY;
    const deal = ofDocument(ref);
    return deal && shown(deal) && deal.projectId === projectId ? deal.key : null;
  }

  /** §5 a filter by key only (not a document id): the deal must be one the customer sees. */
  const knownKey = (key: string) =>
    key === DEAL_DESIGN_KEY || (!!byKey(key) && shown(byKey(key) as MockDeal));

  /** §6 one deal as the customer sees it. */
  function dealView(deal: MockDeal, messages: readonly DealMessage[]): Payload {
    const own = messages.filter((message) => keyOf(message) === deal.key);
    const lastSeq = own.at(-1)?.seq ?? null;
    const quoteNumber = deal.quote?.visible ? deal.quote.number : null;
    const order = deal.order?.visible ? deal.order : null;
    return compact({
      key: deal.key,
      label: [quoteNumber, order?.number].filter(Boolean).join(" · ") || null,
      messageCount: own.length,
      lastSeq,
      quote: deal.quote?.visible
        ? { id: deal.quote.id, number: deal.quote.number, status: deal.quote.status }
        : null,
      order: order
        ? {
            id: order.id,
            number: order.number,
            status: order.status,
            total: order.total,
            currency: order.currency,
          }
        : null,
      contract: deal.contract?.visible
        ? { id: deal.contract.id, number: deal.contract.number, status: deal.contract.status }
        : null,
      installments: order ? deal.installments : null,
      shipping: order ? (deal.shipping ?? { deliveryBatches: 0, shipments: [] }) : null,
      invoices: deal.invoices.filter((invoice) => invoice.status === "ISSUED"),
      requests: own
        .filter((message) => message.card?.kind === "QUOTE_REQUEST" && !message.deleted)
        .map((message) => ({
          requestId: str(message.card?.payload.requestId),
          messageId: message.id,
          seq: message.seq,
        })),
    });
  }

  /**
   * §6 the conversation's deals for the customer: those with a message here plus, in a project's conversation, every
   * deal of that project they can see; the latest message first, deals without one last.
   */
  function conversationDeals(
    conversationId: string,
    projectId: string | null,
    messages: readonly DealMessage[],
  ): Payload {
    const keys = new Set(messages.map(keyOf).filter((key): key is string => !!key));
    const listed = deals
      .filter(
        (deal) =>
          shown(deal) &&
          (keys.has(deal.key) || (projectId !== null && deal.projectId === projectId)),
      )
      .map((deal) => dealView(deal, messages))
      .sort(
        (a, b) =>
          Number(b.lastSeq ?? -1) - Number(a.lastSeq ?? -1) ||
          String(b.key).localeCompare(String(a.key)),
      );
    const design = messages.filter((message) => keyOf(message) === DEAL_DESIGN_KEY);
    return {
      conversationId,
      total: messages.length,
      untagged: messages.filter((message) => customerView(message) === null).length,
      design: compact({
        key: DEAL_DESIGN_KEY,
        messageCount: design.length,
        lastSeq: design.at(-1)?.seq ?? null,
      }),
      deals: listed,
    };
  }

  return {
    register: (deal: MockDeal) => void deals.push(deal),
    /** Where the order of a deal stands; null for one no deal is about. */
    orderStatus: (orderId: string) => ofDocument(orderId)?.order?.status ?? null,
    keyOf,
    customerView,
    replyView,
    resolve,
    knownKey,
    conversationDeals,
  };
}
