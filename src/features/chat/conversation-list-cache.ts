import type { QueryClient } from "@tanstack/react-query";

import { chatKeys } from "./chat-query-keys";
import { isCustomerVisible } from "./schemas";

import type { ChatConversation, ChatConversationPage, ChatMessage } from "./types";

const activity = (row: ChatConversation) => {
  const time = Date.parse(row.lastMessageAt ?? row.lastMessage?.sentAt ?? row.createdAt ?? "");
  return Number.isFinite(time) ? time : 0;
};

/** Keep the inbox's general-chat section pinned; stable ties retain the supplied order. */
export function sortConversations(rows: readonly ChatConversation[]): ChatConversation[] {
  return [...rows].sort(
    (a, b) => Number(Boolean(a.project)) - Number(Boolean(b.project)) || activity(b) - activity(a),
  );
}

/** The mounted, visible thread marks incoming messages read itself. */
export function isThreadOnScreen(client: QueryClient, conversationId: string): boolean {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  const query = client
    .getQueryCache()
    .find({ queryKey: chatKeys.messages(conversationId), exact: true });
  return (query?.getObserversCount() ?? 0) > 0;
}

/** Shared by socket delivery, REST catch-up and successful sends. Sequence guards deduplicate echoes. */
export function updateConversationLists(
  client: QueryClient,
  conversationId: string,
  message: ChatMessage,
  created = true,
) {
  if (!isCustomerVisible(message)) return;
  const incoming = message.senderType !== "CUSTOMER" && !isThreadOnScreen(client, conversationId);
  let missing = false;
  client.setQueriesData<ChatConversationPage>({ queryKey: chatKeys.lists() }, (page) => {
    if (!page) return page;
    if (!page.items.some((row) => row.id === conversationId)) {
      missing = true;
      return page;
    }
    const items = page.items.map((row) => {
      if (row.id !== conversationId) return row;
      const newer = created && message.seq > (row.lastSeq ?? row.lastMessage?.seq ?? 0);
      if (!newer && row.lastMessage?.id !== message.id) return row;
      return {
        ...row,
        lastMessage: message,
        lastMessageAt: message.sentAt,
        lastSeq: Math.max(row.lastSeq ?? 0, message.seq),
        unread: (row.unread ?? 0) + Number(newer && incoming),
      };
    });
    return { ...page, items: sortConversations(items) };
  });
  if (missing || client.getQueriesData({ queryKey: chatKeys.lists() }).length === 0) {
    void client.invalidateQueries({ queryKey: chatKeys.lists() }, { cancelRefetch: false });
  }
}
