import { describe, expect, it } from "vitest";

import { createMockChatStore } from "./chat";
import { MOCK_CHAT_DELIVERY_ID } from "./chat-seed-delivery";
import { createMockQuoteBook, mockQuoteSeed } from "./quotes";

import type { MockResult } from "./orders";

const CUSTOMER = "c0ffee00-0000-4000-8000-000000000010";
const HOUR = 3_600_000;

const data = <T>(result: MockResult) => (result.data as { data: T }).data;

/** The demo as it stands at a moment: its quotes are dated from that moment, its orders by the calendar. */
function storeAt(at: Date) {
  const quotes = createMockQuoteBook(CUSTOMER, mockQuoteSeed(CUSTOMER, at), { now: () => at });
  return createMockChatStore({
    customerId: CUSTOMER,
    now: () => at,
    owns: () => true,
    quotePayload: (id) => quotes.cardPayload(id),
    autoReplyMs: null,
  });
}

// Two weeks of days from the one the demo is first shown on, just after midnight and just before it (Vietnam).
const MOMENTS = Array.from({ length: 14 }, (_, day) => [
  new Date(Date.UTC(2026, 11, 24, 17, 5) + day * 24 * HOUR),
  new Date(Date.UTC(2026, 11, 25, 16, 50) + day * 24 * HOUR),
]).flat();

describe("the demo conversations", () => {
  it.each(MOMENTS)("tell their story in order, and none of it lies ahead of %s", (at) => {
    const chat = storeAt(at);
    const talks = data<{ items: Array<{ id: string }> }>(chat.list({ size: 100 })).items;
    expect(talks.length).toBeGreaterThan(5);
    for (const { id } of talks) {
      const sent = data<{ items: Array<{ seq: number; sentAt: string }> }>(
        chat.messages(id, { limit: 100 }),
      )
        .items.sort((a, b) => a.seq - b.seq)
        .map(({ sentAt }) => sentAt);
      expect(sent, id).toEqual([...sent].sort());
      expect(Date.parse(sent.at(-1) ?? ""), id).toBeLessThanOrEqual(at.getTime());
    }
  });

  it("tell of the delivery that went wrong once its day has come, both papers open", () => {
    const papersAt = (at: string) =>
      data<{ items: Array<{ card?: { kind: string; state: string } }> }>(
        storeAt(new Date(at)).messages(MOCK_CHAT_DELIVERY_ID, { limit: 100 }),
      ).items.flatMap(({ card }) => (card?.state === "OPEN" ? [card.kind] : []));
    expect(papersAt("2026-12-25T02:00:00Z")).toEqual(
      expect.arrayContaining(["DELIVERY_SHORTFALL", "DELIVERY_FAILURE"]),
    );
    const listed = (at: string) =>
      data<{ items: Array<{ id: string }> }>(storeAt(new Date(at)).list({ size: 100 })).items.map(
        ({ id }) => id,
      );
    expect(listed("2026-12-25T02:00:00Z")).toContain(MOCK_CHAT_DELIVERY_ID);
    expect(listed("2026-12-20T02:00:00Z")).not.toContain(MOCK_CHAT_DELIVERY_ID);
  });
});
