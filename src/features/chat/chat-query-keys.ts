import { CHAT_PROJECT_QUERY_ROOT } from "@/constants/chat-project";

import type { ChatListParams } from "./types";

export const chatKeys = {
  all: CHAT_PROJECT_QUERY_ROOT,
  lists: () => [...chatKeys.all, "list"] as const,
  list: (params: ChatListParams) => [...chatKeys.lists(), params] as const,
  details: () => [...chatKeys.all, "detail"] as const,
  detail: (id: string) => [...chatKeys.details(), id] as const,
  messages: (id: string) => [...chatKeys.all, "messages", id] as const,
  /** Chat by deal: the thread filtered by one deal; under `messages(id)`, so invalidating the thread includes it. */
  dealMessagesAll: (id: string) => [...chatKeys.messages(id), "deal"] as const,
  dealMessages: (id: string, deal: string) => [...chatKeys.dealMessagesAll(id), deal] as const,
  deals: (id: string) => [...chatKeys.all, "deals", id] as const,
  catchUp: (id: string) => [...chatKeys.all, "catch-up", id] as const,
  unread: () => [...chatKeys.all, "unread"] as const,
  attachmentLink: (id: string, attachmentId: string) =>
    [...chatKeys.all, "attachment-link", id, attachmentId] as const,
  quotePricing: (quoteId: string) => [...chatKeys.all, "quote-pricing", quoteId] as const,
};
