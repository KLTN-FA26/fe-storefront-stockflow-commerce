import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { listMyConversations } from "../conversation-api";
import { sortConversations, updateConversationLists } from "../conversation-list-cache";
import { chatKeys } from "../chat-query-keys";
import { applyConversationEvent, applyUserQueueEvent } from "../realtime";
import { chatConversationPageDtoSchema, chatMessageDtoSchema } from "../schemas";
import { messagePreview } from "../selectors";
import type { ChatConversationPage } from "../types";
import { conversationJson, messageJson } from "./fixtures";

const key = chatKeys.list({ page: 1, size: 20 });
const wirePage = () => ({
  items: [1, 2, 3].map((n) =>
    conversationJson({
      id: `conversation-${n}`,
      project: { id: `project-${n}`, name: `Project ${n}` },
      lastMessageAt: `2026-12-0${4 - n}T00:00:00Z`,
      lastSeq: 3,
      unread: 2,
    }),
  ),
  page: 0,
  size: 20,
  totalElements: 3,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const setup = () => {
  const client = new QueryClient();
  client.setQueryData(key, chatConversationPageDtoSchema.parse(wirePage()));
  return client;
};
const rows = (client: QueryClient) => client.getQueryData<ChatConversationPage>(key)!.items;
const message = (overrides = {}) =>
  chatMessageDtoSchema.parse(
    messageJson({
      id: "latest",
      conversationId: "conversation-3",
      seq: 4,
      body: "New reply",
      sentAt: "2026-12-05T00:00:00Z",
      ...overrides,
    }),
  );
const event = (data = message(), type = "message.created") => ({
  type,
  conversationId: "conversation-3",
  data,
});

afterEach(() => vi.restoreAllMocks());

describe("conversation list activity", () => {
  it("moves the third conversation to the top immediately with its preview, time and unread", () => {
    const client = setup();
    applyUserQueueEvent(client, event());
    expect(rows(client).map((row) => row.id)).toEqual([
      "conversation-3",
      "conversation-1",
      "conversation-2",
    ]);
    expect(messagePreview(rows(client)[0]!.lastMessage)).toBe("New reply");
    expect(rows(client)[0]).toMatchObject({
      lastMessageAt: message().sentAt,
      unread: 3,
      lastSeq: 4,
    });
    // The same delivery can arrive on both subscriptions, or be replayed after reconnect.
    applyConversationEvent(client, event());
    applyUserQueueEvent(client, event());
    expect(rows(client)[0]!.unread).toBe(3);
  });

  it("moves sent messages without increasing unread, including a subsequent socket echo", () => {
    const client = setup();
    const own = message({ senderType: "CUSTOMER" });
    updateConversationLists(client, "conversation-3", own);
    applyUserQueueEvent(client, event(own));
    expect(rows(client)[0]).toMatchObject({ id: "conversation-3", unread: 2, lastMessage: own });
  });

  it("does not increase unread for the visible open thread or change its query identity", () => {
    const client = setup();
    const observer = new QueryObserver(client, {
      queryKey: chatKeys.messages("conversation-3"),
      enabled: false,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    applyConversationEvent(client, event());
    expect(rows(client)[0]).toMatchObject({ id: "conversation-3", unread: 2 });
    expect(observer.options.queryKey).toEqual(chatKeys.messages("conversation-3"));
    unsubscribe();
  });

  it("ignores older deliveries and internal notes; edits update the preview without adding unread", () => {
    const client = setup();
    applyUserQueueEvent(client, event());
    applyUserQueueEvent(client, event(message({ id: "older", seq: 2 })));
    applyUserQueueEvent(
      client,
      event(message({ id: "note", seq: 5, kind: "INTERNAL_NOTE", visibility: "STAFF" })),
    );
    applyUserQueueEvent(client, event(message({ body: "Edited reply" }), "message.updated"));
    expect(rows(client)[0]).toMatchObject({ unread: 3, lastSeq: 4 });
    expect(messagePreview(rows(client)[0]!.lastMessage)).toBe("Edited reply");
  });

  it("invalidates lists missing the conversation so REST can repair page membership", () => {
    const client = setup();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    applyUserQueueEvent(client, { ...event(), conversationId: "not-loaded" });
    expect(invalidate).toHaveBeenCalledWith(
      { queryKey: chatKeys.lists() },
      { cancelRefetch: false },
    );
  });

  it("uses the same stable order on fetch/poll, retaining pinned general chat", async () => {
    const page = wirePage();
    page.items.reverse();
    vi.spyOn(api, "get").mockResolvedValue({ data: page });
    const fetched = await listMyConversations({ page: 1, size: 20 });
    expect(fetched.items.map((row) => row.id)).toEqual([
      "conversation-1",
      "conversation-2",
      "conversation-3",
    ]);
    const first = fetched.items[0]!;
    const second = fetched.items[1]!;
    const tied = { ...second, lastMessageAt: first.lastMessageAt };
    const pinned = { ...fetched.items[2]!, project: null };
    expect(sortConversations([tied, first, pinned]).map((row) => row.id)).toEqual([
      pinned.id,
      tied.id,
      first.id,
    ]);
    expect(fetched.page).toBe(1);
  });
});
