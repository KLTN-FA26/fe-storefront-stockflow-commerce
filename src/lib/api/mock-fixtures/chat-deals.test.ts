import { describe, expect, it } from "vitest";

import { createMockChatStore } from "./chat";
import { MOCK_CHAT_DEAL_IDS, MOCK_DEAL_KEYS } from "./chat-seed-deals";
import { MOCK_CHAT_IDS } from "./chat-seed";
import { MOCK_PROJECT_IDS } from "./design-seed";

import type { MockResult } from "./orders";

// Chat by deal, option A, customer side (contract chat-deal-api.md §1–§6), as the mock runs it.

const CUSTOMER = "c0ffee00-0000-4000-8000-000000000010";
const THREAD = MOCK_CHAT_DEAL_IDS.projectThread;
const CUPS_ORDER = "0193b7aa-0000-7000-8000-000000000034";

interface Deal {
  key: string;
  design?: boolean;
  label?: string;
}
interface Message {
  id: string;
  seq: number;
  kind: string;
  body?: string;
  deal?: Deal;
  replyTo?: { id: string; seq: number; cardKind?: string; excerpt?: string };
  card?: { kind: string };
}
interface Page {
  items: Message[];
}
interface Deals {
  total: number;
  untagged: number;
  design: { key: string; messageCount: number };
  deals: Array<{
    key: string;
    messageCount: number;
    quote?: { number: string };
    order?: { number: string };
    requests: Array<{ seq: number }>;
  }>;
}

const data = <T>(result: MockResult) => (result.data as { data: T }).data;
const code = (result: MockResult) => (result.data as { errorCode?: string }).errorCode;

const store = () =>
  createMockChatStore({
    customerId: CUSTOMER,
    now: () => new Date("2026-12-05T03:00:00Z"),
    owns: () => true,
    autoReplyMs: null,
  });

const all = (chat: ReturnType<typeof store>, query: Record<string, unknown> = {}) =>
  data<Page>(chat.messages(THREAD, { limit: 100, ...query })).items;

describe("§2 the message view: deal and replyTo", () => {
  it("tags cards by their document and sent messages by what they were sent with", () => {
    const items = all(store());
    const quote = items.find(
      (m) => m.card?.kind === "QUOTE" && m.deal?.key === MOCK_DEAL_KEYS.lids,
    );
    expect(quote?.deal).toMatchObject({ key: MOCK_DEAL_KEYS.lids, label: "QT-20261126-0019" });
    const invoice = items.find((m) => m.card?.kind === "INVOICE");
    expect(invoice?.deal).toMatchObject({
      key: MOCK_DEAL_KEYS.cups,
      label: "QT-20261118-0012 · SO-20261120-0034",
    });
    expect(items.find((m) => m.deal?.key === "DESIGN")?.deal).toEqual({
      key: "DESIGN",
      design: true,
    });
  });

  it("shows a deal the customer cannot see yet (a draft quote) as no deal", () => {
    const draft = all(store()).find((m) => m.body?.startsWith("Em đang lập thêm báo giá"));
    expect(draft).toBeDefined();
    expect(draft?.deal).toBeUndefined();
  });

  it("quotes a card by kind and number, a text by its excerpt", () => {
    const items = all(store());
    const ask = items.find((m) => m.body?.startsWith("Nếu lấy 30 thùng"));
    expect(ask?.replyTo).toMatchObject({ cardKind: "QUOTE" });
    const answer = items.find((m) => m.body?.startsWith("Dạ 30 thùng"));
    expect(answer?.replyTo).toMatchObject({ id: ask?.id, excerpt: ask?.body });
  });
});

describe("§3 sending with a deal or a reply", () => {
  it("joins the deal it is sent with, by key or by an order id of it", () => {
    const chat = store();
    const byKey = data<Message>(
      chat.send(THREAD, { text: "Theo deal", clientMessageId: "d-1", deal: MOCK_DEAL_KEYS.lids }),
    );
    expect(byKey.deal?.key).toBe(MOCK_DEAL_KEYS.lids);
    const byOrder = data<Message>(
      chat.send(THREAD, { text: "Theo đơn", clientMessageId: "d-2", deal: CUPS_ORDER }),
    );
    expect(byOrder.deal?.key).toBe(MOCK_DEAL_KEYS.cups);
  });

  it("a reply takes the deal of the message it quotes, whatever deal is sent", () => {
    const chat = store();
    const card = all(chat).find((m) => m.card?.kind === "INVOICE");
    const reply = data<Message>(
      chat.send(THREAD, {
        text: "Đã nhận hoá đơn",
        clientMessageId: "r-1",
        replyToId: card?.id,
        deal: "DESIGN",
      }),
    );
    expect(reply.deal?.key).toBe(MOCK_DEAL_KEYS.cups);
    expect(reply.replyTo?.id).toBe(card?.id);
  });

  it("a message of no deal stays untagged", () => {
    const sent = data<Message>(store().send(THREAD, { text: "Chung", clientMessageId: "n-1" }));
    expect(sent.deal).toBeUndefined();
  });

  it("refuses a hidden, unknown or other project's deal with 404 CHAT_DEAL_NOT_FOUND", () => {
    const chat = store();
    for (const deal of [MOCK_DEAL_KEYS.draft, "nope", MOCK_DEAL_KEYS.boxes[0]]) {
      const refused = chat.send(THREAD, { text: "x", clientMessageId: `x-${deal}`, deal });
      expect(refused.status).toBe(404);
      expect(code(refused)).toBe("CHAT_DEAL_NOT_FOUND");
    }
  });

  it("refuses a reply to a message of another conversation with 404 CHAT_MESSAGE_NOT_FOUND", () => {
    const chat = store();
    const other = data<Page>(chat.messages(MOCK_CHAT_IDS.quoteThread, {})).items[0];
    const refused = chat.send(THREAD, { text: "x", clientMessageId: "x-1", replyToId: other?.id });
    expect(refused.status).toBe(404);
    expect(code(refused)).toBe("CHAT_MESSAGE_NOT_FOUND");
  });
});

describe("§5 the thread filtered by a deal", () => {
  it("returns only that deal's messages, or the design topic's", () => {
    const chat = store();
    const lids = all(chat, { deal: MOCK_DEAL_KEYS.lids });
    expect(lids.length).toBeGreaterThan(0);
    expect(lids.every((m) => m.deal?.key === MOCK_DEAL_KEYS.lids)).toBe(true);
    const design = all(chat, { deal: "DESIGN" });
    expect(design.every((m) => m.deal?.key === "DESIGN")).toBe(true);
  });

  it("404s a deal the customer cannot see", () => {
    const refused = store().messages(THREAD, { deal: MOCK_DEAL_KEYS.draft });
    expect(code(refused)).toBe("CHAT_DEAL_NOT_FOUND");
  });
});

describe("§6 the conversation's deals", () => {
  it("lists only the deals the customer sees, with counts that match the filter", () => {
    const chat = store();
    const view = data<Deals>(chat.deals(THREAD));
    expect(view.deals.map((deal) => deal.key).sort()).toEqual(
      [MOCK_DEAL_KEYS.cups, MOCK_DEAL_KEYS.lids].sort(),
    );
    for (const deal of view.deals) {
      expect(deal.messageCount).toBe(all(chat, { deal: deal.key }).length);
    }
    expect(view.design.messageCount).toBe(all(chat, { deal: "DESIGN" }).length);
    expect(view.total).toBe(all(chat).length);
    // The message of no deal and the draft deal's message.
    expect(view.untagged).toBe(all(chat).filter((m) => !m.deal).length);
    const lids = view.deals.find((deal) => deal.key === MOCK_DEAL_KEYS.lids);
    expect(lids?.order).toBeUndefined();
    expect(lids?.requests).toHaveLength(1);
  });

  it("folds four deals of the other demo project into one list", () => {
    const view = data<Deals>(store().deals(MOCK_CHAT_DEAL_IDS.manyDealsThread));
    expect(view.deals).toHaveLength(4);
  });
});

it("the demo conversations are about the design mock's two demo projects", () => {
  const chat = store();
  const projectOf = (id: string) =>
    (chat.get(id).data as { data: { project?: { id: string } } }).data.project?.id;
  expect(projectOf(THREAD)).toBe(MOCK_PROJECT_IDS.tet);
  expect(projectOf(MOCK_CHAT_DEAL_IDS.manyDealsThread)).toBe(MOCK_PROJECT_IDS.mooncake);
});
