import { describe, expect, it } from "vitest";

import { MOCK_MAX_OPEN_GENERAL, createMockChatStore } from "./chat";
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

  it("D2: fresh opens a NEW general conversation with its subject, up to the cap", () => {
    const chat = store();
    const first = data<View>(chat.open({ fresh: true, subject: "Ly kraft 8oz" }));
    expect(first).toMatchObject({ general: true, reused: false });
    expect(first.id).not.toBe(MOCK_CHAT_OVERHAUL_IDS.generalThread);
    // The seed holds one open general conversation; the cap counts it.
    for (let n = 2; n < MOCK_MAX_OPEN_GENERAL; n += 1) {
      expect(chat.open({ fresh: true, subject: `Việc số ${n}` }).status).toBe(201);
    }
    const refused = chat.open({ fresh: true, subject: "Một việc nữa" });
    expect(refused.status).toBe(409);
    expect(body(refused).errorCode).toBe("CHAT_TOO_MANY_OPEN_CONVERSATIONS");
    expect(
      (body(refused).details as { openConversationIds: string[] }).openConversationIds,
    ).toHaveLength(MOCK_MAX_OPEN_GENERAL);
  });

  it("D2: fresh without a subject of 3–120 characters is a validation error", () => {
    const chat = store();
    expect(body(chat.open({ fresh: true, subject: "ab" })).errorCode).toBe("VALIDATION_FAILED");
    expect(body(chat.open({ fresh: true })).errorCode).toBe("VALIDATION_FAILED");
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
    const target = data<View>(chat.get(MOCK_CHAT_OVERHAUL_IDS.generalThread));
    expect(target.mergedFrom?.map((source) => source.id)).toEqual([
      MOCK_CHAT_OVERHAUL_IDS.mergedThread,
    ]);
  });

  it("D12.1: says who each seeded conversation waits on", () => {
    const chat = store();
    expect(data<View>(chat.get(MOCK_CHAT_OVERHAUL_IDS.generalThread)).waitingOn).toBe("SALES");
    expect(data<View>(chat.get(MOCK_CHAT_OVERHAUL_IDS.afterSalesThread)).waitingOn).toBe(
      "INTERNAL",
    );
  });
});
