import { describe, expect, it } from "vitest";

import { talkNameOf, talkOrdersOf } from "../talk-name";

import type { ChatContext, ChatConversation } from "../types";

const order = (refId: string, attachedAt: string, status = "CONFIRMED") =>
  ({ id: refId, kind: "ORDER", refId, label: refId, status, attachedAt }) as ChatContext;

const talk = (fields: Partial<ChatConversation> = {}) =>
  ({ subject: "Hỏi về đơn", contexts: [], ...fields }) as Pick<
    ChatConversation,
    "project" | "subject" | "contexts" | "resolvedAt"
  >;

const FIRST = order("SO-1", "2026-10-01T00:00:00Z");
const SECOND = order("SO-2", "2026-11-01T00:00:00Z");

describe("what a conversation is called", () => {
  it("is its design project, whatever orders it came to", () => {
    const project = { id: "p-1", name: "Bộ ly quán Nhà Mình" };
    expect(talkNameOf(talk({ project, contexts: [FIRST] }), [{ said: ["Ly kraft"] }])).toBe(
      "Bộ ly quán Nhà Mình",
    );
  });

  it("is the goods of the one order it is about, and nothing while they are being read", () => {
    const about = talk({ contexts: [FIRST] });
    expect(talkNameOf(about, [{ said: ["Ly kraft cà phê nóng", "Ly giấy"] }])).toBe(
      "Ly kraft cà phê nóng",
    );
    expect(talkNameOf(about, [])).toBe("");
  });

  it("is never a code: an order whose goods nobody knows is a general talk", () => {
    expect(talkNameOf(talk({ contexts: [FIRST] }), [{ said: [] }])).toBe("Trao đổi chung");
    expect(talkNameOf(talk({ contexts: [FIRST, SECOND] }), null)).toBe("Trao đổi chung");
  });

  it("keeps the subject of a general talk that has ended, so that several can be told apart", () => {
    expect(talkNameOf(talk())).toBe("Trao đổi chung");
    expect(talkNameOf(talk({ resolvedAt: "2026-12-01T00:00:00Z" }))).toBe("Hỏi về đơn");
  });
});

describe("the orders a conversation is about", () => {
  it("are listed from the one it came to last, without a draft", () => {
    const draft = order("SO-3", "2026-12-01T00:00:00Z", "DRAFT");
    expect(talkOrdersOf(talk({ contexts: [FIRST, SECOND, draft] })).map((o) => o.refId)).toEqual([
      "SO-2",
      "SO-1",
    ]);
  });
});
