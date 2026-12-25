import { describe, expect, it } from "vitest";

import { chatDealsDtoSchema } from "../deal-schemas";
import {
  dealNumbersOf,
  dealOfContexts,
  dealsInOrder,
  dealTimelineOf,
  isKnownFilter,
  outsideDeals,
  quotedLineOf,
  quotedLineOfMessage,
  sendTagOf,
} from "../deal-selectors";
import { chatMessageDtoSchema } from "../schemas";

import { cardMessageJson, messageJson } from "./fixtures";

import type { MessagePages } from "../message-selectors";
import type { ChatContext, ChatMessage } from "../types";

// Chat by deal, option A: the pure rules behind the docket's choice, the filtered thread, the send tag and the quotes.

const A = "0193a0b4-0000-7000-8000-000000000012";
const B = "0193f0c2-0000-7000-8000-000000000019";
const tag = (key: string) => ({ key, design: false, label: key.slice(-4) });
const message = (overrides: Record<string, unknown>) =>
  chatMessageDtoSchema.parse(messageJson(overrides)) as ChatMessage;

const deals = chatDealsDtoSchema.parse({
  conversationId: "c",
  total: 5,
  untagged: 1,
  design: { key: "DESIGN", messageCount: 1 },
  deals: [
    { key: B, label: "QT-B", messageCount: 2, quote: { id: B, number: "QT-B" } },
    {
      key: A,
      label: "QT-A · SO-A",
      messageCount: 2,
      quote: { id: A, number: "QT-A" },
      order: { id: "o-a", number: "SO-A" },
    },
  ],
});

describe("the deals of a conversation", () => {
  it("keeps them oldest key first, whatever order the BE lists them in", () => {
    expect(dealsInOrder(deals.deals).map((deal) => deal.key)).toEqual([A, B]);
  });

  it("calls a deal by its numbers while its goods are not known, and the design topic by its name", () => {
    expect(dealNumbersOf({ key: A, label: "QT-A · SO-A" })).toBe("QT-A · SO-A");
    expect(dealNumbersOf({ key: B, label: null, quoteNumber: "QT-B" })).toBe("QT-B");
    expect(dealNumbersOf({ key: "DESIGN", design: true, label: null })).toBe("Thiết kế");
  });

  it("knows only the deals listed, and DESIGN", () => {
    expect(isKnownFilter(deals, A)).toBe(true);
    expect(isKnownFilter(deals, "DESIGN")).toBe(true);
    expect(isKnownFilter(deals, "0194a100-0000-7000-8000-000000000021")).toBe(false);
  });
});

describe("dealTimelineOf", () => {
  const pagesOf = (items: ChatMessage[], nextBefore: number | null): MessagePages =>
    ({ pages: [{ items, lastSeq: 9, nextBefore }], pageParams: [null] }) as MessagePages;

  it("merges what the whole thread learnt since, above the oldest filtered message only", () => {
    const old = message({ id: "a-3", seq: 3, deal: tag(A), body: "cũ" });
    const filtered = message({ id: "a-5", seq: 5, deal: tag(A), body: "trong trang" });
    const edited = message({ id: "a-5", seq: 5, deal: tag(A), body: "đã sửa" });
    const fresh = message({ id: "a-8", seq: 8, deal: tag(A) });
    const other = message({ id: "b-7", seq: 7, deal: tag(B) });
    const timeline = dealTimelineOf(pagesOf([filtered], 4), [old, edited, other, fresh], A);
    expect(timeline.map((m) => [m.id, m.body])).toEqual([
      ["a-5", "đã sửa"],
      ["a-8", fresh.body],
    ]);
  });

  it("takes every message of the deal once the filtered pages reached the start", () => {
    const old = message({ id: "a-3", seq: 3, deal: tag(A) });
    const filtered = message({ id: "a-5", seq: 5, deal: tag(A) });
    expect(dealTimelineOf(pagesOf([filtered], null), [old], A).map((m) => m.id)).toEqual([
      "a-3",
      "a-5",
    ]);
  });
});

describe("sendTagOf", () => {
  const quoted = message({ id: "q-1", deal: tag(B) });
  it("a reply sends replyToId, and the filter's deal while its chip is on (used when the quoted has none)", () => {
    expect(sendTagOf({ replyTo: quoted, filter: A, detached: false })).toEqual({
      replyToId: "q-1",
      deal: A,
    });
    expect(sendTagOf({ replyTo: quoted, filter: A, detached: true })).toEqual({ replyToId: "q-1" });
    expect(sendTagOf({ replyTo: quoted, filter: null, detached: false })).toEqual({
      replyToId: "q-1",
    });
  });
  it("a filter tags what is sent, unless its chip was removed", () => {
    expect(sendTagOf({ replyTo: null, filter: A, detached: false })).toEqual({ deal: A });
    expect(sendTagOf({ replyTo: null, filter: A, detached: true })).toEqual({});
    expect(sendTagOf({ replyTo: null, filter: null, detached: false })).toEqual({});
  });
});

describe("outsideDeals", () => {
  it("leaves of the attached documents those no deal of the conversation holds", () => {
    const contexts = [
      { id: "1", kind: "QUOTE", refId: A, label: "QT-A" },
      { id: "2", kind: "ORDER", refId: "o-a", label: "SO-A" },
      { id: "3", kind: "QUOTE", refId: "hidden", label: "QT-X" },
      { id: "4", kind: "DESIGN", refId: "d-1", label: "Logo" },
    ] as ChatContext[];
    expect(outsideDeals(deals.deals, contexts).map(({ id }) => id)).toEqual(["3", "4"]);
  });
});

describe("dealOfContexts", () => {
  const context = (kind: string, refId: string, attachedAt: string, status = "SENT") =>
    ({ id: `${kind}-${refId}`, kind, refId, label: refId, status, attachedAt }) as ChatContext;

  it("is the order last attached, before any quote", () => {
    const deal = dealOfContexts([
      context("ORDER", "SO-1", "2026-10-01T00:00:00Z"),
      context("ORDER", "SO-2", "2026-11-01T00:00:00Z", "IN_PRODUCTION"),
      context("QUOTE", "QT-9", "2026-12-01T00:00:00Z"),
    ]);
    expect(deal).toMatchObject({
      key: "SO-2",
      order: { id: "SO-2", number: "SO-2", status: "IN_PRODUCTION" },
      quote: null,
    });
  });

  it("is the quote where there is no order, and never a draft", () => {
    expect(dealOfContexts([context("QUOTE", "QT-9", "2026-12-01T00:00:00Z")])).toMatchObject({
      order: null,
      quote: { id: "QT-9" },
    });
    expect(
      dealOfContexts([
        context("QUOTE", "QT-9", "2026-12-01T00:00:00Z", "DRAFT"),
        context("DESIGN", "d-1", "2026-12-01T00:00:00Z"),
      ]),
    ).toBeUndefined();
  });
});

describe("what a reply quotes", () => {
  type Quoted = NonNullable<ChatMessage["replyTo"]>;
  const said = (overrides: Partial<Quoted>): Quoted => ({
    id: "m",
    seq: 1,
    senderType: null,
    senderName: null,
    kind: "TEXT",
    excerpt: null,
    cardKind: null,
    cardNumber: null,
    ...overrides,
  });

  it("names a paper by its kind and number, and a person by name", () => {
    expect(quotedLineOf(said({ cardKind: "QUOTE", cardNumber: "QT-A" }))).toEqual({
      who: "Báo giá QT-A",
      what: null,
    });
    expect(
      quotedLineOf(said({ senderType: "AGENT", senderName: "Minh", excerpt: "Dạ được." })),
    ).toEqual({ who: "Minh", what: "Dạ được." });
    expect(quotedLineOf(said({ senderType: "CUSTOMER" }))).toEqual({
      who: "Quý khách",
      what: "Tệp đính kèm",
    });
  });

  it("does not repeat words that were taken back", () => {
    const quoted = quotedLineOf(said({ senderType: "AGENT", deleted: true }));
    expect(quoted).toEqual({ who: "Chúng tôi", what: "Tin nhắn đã thu hồi" });
  });

  it("quotes a message of the thread the same way", () => {
    expect(quotedLineOfMessage(message({ body: "Dạ được.", senderName: "Minh" }))).toEqual({
      who: "Minh",
      what: "Dạ được.",
    });
  });

  it("knows a paper about one delivery by that delivery, not by the order that has several", () => {
    const card = cardMessageJson("DELIVERY_FAILURE", {
      caseId: "case-1",
      orderId: "o-a",
      orderNumber: "SO-A",
      shipmentCode: "SHP-7",
      status: "OPEN",
    });
    expect(quotedLineOfMessage(chatMessageDtoSchema.parse(card) as ChatMessage)).toEqual({
      who: "Giao hàng chưa thành công SHP-7",
      what: null,
    });
  });
});
