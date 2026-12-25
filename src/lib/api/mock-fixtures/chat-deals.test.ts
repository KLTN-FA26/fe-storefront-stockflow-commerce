import { describe, expect, it } from "vitest";

import { createMockChatStore } from "./chat";
import { MOCK_CHAT_DEAL_IDS, MOCK_DEAL_KEYS } from "./chat-seed-deals";
import { MOCK_CHAT_IDS } from "./chat-seed";
import { MOCK_PROJECT_IDS } from "./design-seed";
import { seededMockOrderId } from "./orders";

import type { MockResult } from "./orders";

// Chat by deal, option A, customer side (contract chat-deal-api.md §1–§6), as the mock runs it.

const CUSTOMER = "c0ffee00-0000-4000-8000-000000000010";
const THREAD = MOCK_CHAT_DEAL_IDS.projectThread;
const SAMPLED_ORDER = seededMockOrderId(13);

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
  card?: { kind: string; payload?: { orderId?: string } };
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

/** The contract of the order whose sample waits: a card of a deal of its own. */
const contractIn = (items: readonly Message[]) =>
  items.find((m) => m.card?.kind === "CONTRACT" && m.deal?.key === MOCK_DEAL_KEYS.sampled);

const all = (chat: ReturnType<typeof store>, query: Record<string, unknown> = {}) =>
  data<Page>(chat.messages(THREAD, { limit: 100, ...query })).items;

describe("§2 the message view: deal and replyTo", () => {
  it("tags cards by their document and sent messages by what they were sent with", () => {
    const items = all(store());
    const quote = items.find(
      (m) => m.card?.kind === "QUOTE" && m.deal?.key === MOCK_DEAL_KEYS.quoted,
    );
    expect(quote?.deal).toMatchObject({ label: "QT-20261118-0105" });
    // A deal that became an order is known by both numbers.
    expect(contractIn(items)?.deal?.label).toMatch(/^QT-\d{8}-\d{4} · SO-\d{8}-\d{6}$/);
    expect(items.find((m) => m.deal?.key === "DESIGN")?.deal).toEqual({
      key: "DESIGN",
      design: true,
    });
  });

  it("shows a deal the customer cannot see yet (a draft quote) as no deal", () => {
    const draft = all(store()).find((m) => m.body?.startsWith("Chúng tôi đang lập thêm báo giá"));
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
      chat.send(THREAD, { text: "Theo deal", clientMessageId: "d-1", deal: MOCK_DEAL_KEYS.quoted }),
    );
    expect(byKey.deal?.key).toBe(MOCK_DEAL_KEYS.quoted);
    const byOrder = data<Message>(
      chat.send(THREAD, { text: "Theo đơn", clientMessageId: "d-2", deal: SAMPLED_ORDER }),
    );
    expect(byOrder.deal?.key).toBe(MOCK_DEAL_KEYS.sampled);
  });

  it("a reply takes the deal of the message it quotes, whatever deal is sent", () => {
    const chat = store();
    const card = contractIn(all(chat));
    const reply = data<Message>(
      chat.send(THREAD, {
        text: "Đã nhận hợp đồng",
        clientMessageId: "r-1",
        replyToId: card?.id,
        deal: "DESIGN",
      }),
    );
    expect(reply.deal?.key).toBe(MOCK_DEAL_KEYS.sampled);
    expect(reply.replyTo?.id).toBe(card?.id);
  });

  it("a message of no deal stays untagged", () => {
    const sent = data<Message>(store().send(THREAD, { text: "Chung", clientMessageId: "n-1" }));
    expect(sent.deal).toBeUndefined();
  });

  it("refuses a hidden, unknown or other project's deal with 404 CHAT_DEAL_NOT_FOUND", () => {
    const chat = store();
    for (const deal of [MOCK_DEAL_KEYS.draft, "nope", MOCK_DEAL_KEYS.festival[0] ?? ""]) {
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
    const quoted = all(chat, { deal: MOCK_DEAL_KEYS.quoted });
    expect(quoted.length).toBeGreaterThan(0);
    expect(quoted.every((m) => m.deal?.key === MOCK_DEAL_KEYS.quoted)).toBe(true);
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
      [MOCK_DEAL_KEYS.sampled, MOCK_DEAL_KEYS.packed, MOCK_DEAL_KEYS.quoted].sort(),
    );
    for (const deal of view.deals) {
      expect(deal.messageCount).toBe(all(chat, { deal: deal.key }).length);
    }
    expect(view.design.messageCount).toBe(all(chat, { deal: "DESIGN" }).length);
    expect(view.total).toBe(all(chat).length);
    // The message of no deal and the draft deal's message.
    expect(view.untagged).toBe(all(chat).filter((m) => !m.deal).length);
    const quoted = view.deals.find((deal) => deal.key === MOCK_DEAL_KEYS.quoted);
    expect(quoted?.order).toBeUndefined();
    expect(quoted?.requests).toHaveLength(1);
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
  expect(projectOf(THREAD)).toBe(MOCK_PROJECT_IDS.cups);
  expect(projectOf(MOCK_CHAT_DEAL_IDS.manyDealsThread)).toBe(MOCK_PROJECT_IDS.mooncake);
});
