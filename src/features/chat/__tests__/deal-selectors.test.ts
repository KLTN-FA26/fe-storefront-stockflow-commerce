import { describe, expect, it } from "vitest";

import { chatDealsDtoSchema } from "../deal-schemas";
import {
  dealPanelOf,
  dealTimelineOf,
  dealTonesOf,
  dealsInOrder,
  isKnownFilter,
  messageDealNameOf,
  sendTagOf,
  dealChipsThatFit,
} from "../deal-selectors";
import { chatMessageDtoSchema } from "../schemas";

import { messageJson } from "./fixtures";

import type { MessagePages } from "../message-selectors";
import type { ChatContext, ChatMessage } from "../types";

// Chat by deal, option A: the pure rules behind the filter row, the filtered thread, the send tag and the panel.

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

describe("order and tones", () => {
  it("keeps deals oldest key first and gives each a stable tone; Thiết kế is neutral", () => {
    expect(dealsInOrder(deals.deals).map((deal) => deal.key)).toEqual([A, B]);
    const tones = dealTonesOf(deals.deals);
    expect(tones.get(A)).toBe("positive");
    expect(tones.get(B)).toBe("special");
    expect(tones.get("DESIGN")).toBe("neutral");
  });

  it("words the server's DESIGN tag (label null) as Thiết kế", () => {
    expect(messageDealNameOf({ key: "DESIGN", design: true, label: null })).toBe("Thiết kế");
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

describe("dealChipsThatFit", () => {
  const row = { gap: 6, all: 80, design: 90, more: 50 };
  it("shows every chip when they fit, or when nothing was measured", () => {
    expect(dealChipsThatFit({ ...row, available: 600, deals: [150, 150] })).toBe(2);
    expect(dealChipsThatFit({ ...row, available: 0, deals: [150, 150, 150] })).toBe(3);
  });
  it("folds the chips with no room into +n, keeping as many as fit beside it", () => {
    // 80 + 90 + 3 x 150 + 4 gaps = 644 > 500; with +n: 80 + 50 + 90 + 2 x 150 + 4 gaps = 544 > 500; one chip: 388.
    expect(dealChipsThatFit({ ...row, available: 500, deals: [150, 150, 150] })).toBe(1);
    expect(dealChipsThatFit({ ...row, available: 200, deals: [150, 150] })).toBe(0);
  });
});

describe("dealPanelOf", () => {
  it("keeps a deal's documents in its block, designs in Thiết kế, the rest under Khác", () => {
    const contexts = [
      { id: "1", kind: "QUOTE", refId: A, label: "QT-A" },
      { id: "2", kind: "ORDER", refId: "o-a", label: "SO-A" },
      { id: "3", kind: "QUOTE", refId: "hidden", label: "QT-X" },
      { id: "4", kind: "DESIGN", refId: "d-1", label: "Logo" },
      { id: "5", kind: "DESIGN_PROJECT", refId: "p-1", label: "Tết" },
    ] as ChatContext[];
    const panel = dealPanelOf(deals, contexts);
    expect(panel.deals.map((deal) => deal.key)).toEqual([A, B]);
    expect(panel.designs.map((context) => context.id)).toEqual(["4"]);
    expect(panel.others.map((context) => context.id)).toEqual(["3", "5"]);
    expect(panel.designCount).toBe(1);
  });
});
