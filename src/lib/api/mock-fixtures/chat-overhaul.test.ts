import { describe, expect, it } from "vitest";

import { createMockChatStore } from "./chat";
import { MOCK_CHAT_OVERHAUL_IDS } from "./chat-seed-overhaul";

import type { MockResult } from "./orders";

const CUSTOMER = "c0ffee00-0000-4000-8000-000000000010";

type Envelope = { success: boolean; data?: unknown; errorCode?: string; details?: unknown };
const body = (result: MockResult) => result.data as Envelope;
const data = <T>(result: MockResult) => body(result).data as T;

interface View {
  id: string;
  status: string;
  general?: boolean;
  reused?: boolean;
  waitingOn?: string;
  mergedIntoId?: string;
  mergedFrom?: Array<{ id: string }>;
}

function store() {
  const now = new Date("2026-11-18T03:00:00Z");
  return createMockChatStore({
    customerId: CUSTOMER,
    now: () => now,
    owns: () => true,
    autoReplyMs: null,
  });
}

describe("chat overhaul in the mock (CHAT-HOP-DONG D2, D3, D7)", () => {
  it("D2: 'Chat với Sale' reuses the open general conversation, even after a card landed in it (F2)", () => {
    const chat = store();
    chat.onEvent({
      type: "PROJECT_QUOTE_REQUESTED",
      created: true,
      payload: { scope: "PROJECT", requestId: "r-9", projectId: "p-9", projectName: "Hộp bánh" },
    });
    const opened = data<View>(chat.open({}));
    expect(opened).toMatchObject({ id: MOCK_CHAT_OVERHAUL_IDS.generalThread, reused: true });
  });

  it("ignores fresh, subject and the former cap", () => {
    const chat = store();
    const first = data<View>(chat.open({}));
    for (let n = 0; n < 5; n += 1)
      expect(data<View>(chat.open({ fresh: true, subject: "ab" })).id).toBe(first.id);
  });

  it("D7: the merged conversation says where it went, refuses a message, and reopens as its target", () => {
    const chat = store();
    const merged = data<View>(chat.get(MOCK_CHAT_OVERHAUL_IDS.mergedThread));
    expect(merged).toMatchObject({
      status: "CLOSED",
      mergedIntoId: MOCK_CHAT_OVERHAUL_IDS.generalThread,
    });
    expect(
      body(chat.send(MOCK_CHAT_OVERHAUL_IDS.mergedThread, { text: "Còn đó không?" })).errorCode,
    ).toBe("CHAT_CONVERSATION_ENDED");
    expect(data<View>(chat.reopen(MOCK_CHAT_OVERHAUL_IDS.mergedThread)).id).toBe(
      MOCK_CHAT_OVERHAUL_IDS.generalThread,
    );
  });

  it("C1/D129: the legacy merged conversation is hidden: off the list, named by no conversation", () => {
    const chat = store();
    const listed = data<{ items: View[] }>(chat.list({ size: 100 })).items;
    expect(listed.some((row) => row.id === MOCK_CHAT_OVERHAUL_IDS.mergedThread)).toBe(false);
    expect(listed.some((row) => row.mergedIntoId)).toBe(false);
    expect(listed.some((row) => row.id === MOCK_CHAT_OVERHAUL_IDS.generalThread)).toBe(true);
    for (const row of listed) expect(data<View>(chat.get(row.id)).mergedFrom).toEqual([]);
    const messages = data<{ items: Array<{ body?: string }> }>(
      chat.messages(MOCK_CHAT_OVERHAUL_IDS.generalThread),
    ).items;
    expect(messages.some((message) => /gộp/.test(message.body ?? ""))).toBe(false);
  });

  it("D12.1: says who each seeded conversation waits on", () => {
    const chat = store();
    expect(data<View>(chat.get(MOCK_CHAT_OVERHAUL_IDS.generalThread)).waitingOn).toBe("SALES");
    expect(data<View>(chat.get(MOCK_CHAT_OVERHAUL_IDS.afterSalesThread)).waitingOn).toBe(
      "INTERNAL",
    );
  });
});
