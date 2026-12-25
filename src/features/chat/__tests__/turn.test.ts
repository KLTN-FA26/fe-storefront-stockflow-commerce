import { describe, expect, it } from "vitest";

import { turnWordOf } from "../turn";

import type { ChatConversation } from "../types";

const latest = (cardKind: string, status: string | null) => ({
  cardKind,
  status,
  number: "HD-1",
  messageId: "m-1",
  seq: 3,
  sentAt: "2026-12-03T02:00:00Z",
});

const talk = (fields: Partial<ChatConversation>) =>
  ({ status: "ACTIVE", ...fields }) as Pick<
    ChatConversation,
    "status" | "latestStatus" | "waitingOn"
  >;

describe("the word a conversation carries in the list", () => {
  it("is what its newest open paper asks of the customer", () => {
    for (const [kind, status, word] of [
      ["QUOTE", "SENT", "Chờ Quý khách trả lời"],
      ["CONTRACT", "SENT", "Chờ Quý khách ký"],
      ["SAMPLE_APPROVAL", "WAITING", "Chờ Quý khách duyệt"],
      ["PAYMENT_INFO", "DUE", "Chờ thanh toán"],
      ["PAYMENT_REMINDER", "PARTIALLY_PAID", "Chờ thanh toán"],
    ] as const) {
      expect(turnWordOf(talk({ latestStatus: latest(kind, status) }))).toBe(word);
    }
  });

  it("is none for a paper that waits for us, or of a kind the page has no word for", () => {
    expect(turnWordOf(talk({ latestStatus: latest("QUOTE", "CHANGES_REQUESTED") }))).toBeNull();
    expect(turnWordOf(talk({ latestStatus: latest("SOMETHING_NEW", "WHATEVER") }))).toBeNull();
    expect(turnWordOf(talk({ waitingOn: "STAFF" }))).toBeNull();
  });

  it("says that an answer is awaited when no paper says what for", () => {
    expect(turnWordOf(talk({ waitingOn: "CUSTOMER" }))).toBe("Chờ Quý khách trả lời");
  });

  it("is none once the conversation has ended", () => {
    expect(
      turnWordOf(talk({ status: "CLOSED", latestStatus: latest("CONTRACT", "SENT") })),
    ).toBeNull();
  });
});
