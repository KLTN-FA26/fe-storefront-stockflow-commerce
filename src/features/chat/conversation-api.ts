import { CHAT_PROJECT_API } from "@/constants/chat-project";

import { api } from "@/lib/api/client";

import { openConversationInputSchema } from "./open-conversation-input";
import { sortConversations } from "./conversation-list-cache";
import {
  chatConversationDtoSchema,
  chatConversationPageDtoSchema,
  chatDownloadLinkDtoSchema,
  chatMessageDtoSchema,
  chatMessagePageDtoSchema,
  chatReadMarkerDtoSchema,
  sendTextInputSchema,
  chatTextSchema,
  chatDealRefSchema,
} from "./schemas";

import type {
  ChatConversation,
  ChatConversationPage,
  ChatDownloadLink,
  ChatListParams,
  ChatMessage,
  ChatMessagePage,
  ChatReadMarker,
  OpenConversationInput,
  SendAttachmentInput,
  SendTextInput,
} from "./types";

export const BASE = CHAT_PROJECT_API.conversations;

export const enc = encodeURIComponent;

export const conversationPath = (id: string, tail = "") => `${BASE}/${enc(id)}${tail}`;

export const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

/** 20 MB on a slow line: more than the 15 s a JSON call gets. */
export const UPLOAD_TIMEOUT_MS = 120_000;

/** C1: open a conversation (optionally about one of the customer's documents), or reuse one. */
export async function openConversation(input: OpenConversationInput): Promise<ChatConversation> {
  const body = openConversationInputSchema.parse(input);
  const { data } = await api.post<unknown>(BASE, body);
  return chatConversationDtoSchema.parse(data);
}

/** C2: the customer's conversations, closed ones included, the most recently active first. */
export async function listMyConversations(
  params: ChatListParams,
  signal?: AbortSignal,
): Promise<ChatConversationPage> {
  const { data } = await api.get<unknown>(BASE, {
    params: {
      page: Math.max(params.page, 1) - 1,
      size: params.size,
      ...(params.projectId ? { projectId: params.projectId } : {}),
    },
    ...withSignal(signal),
  });
  const page = chatConversationPageDtoSchema.parse(data);
  return { ...page, items: sortConversations(page.items), page: page.page + 1 };
}

/** C3: one conversation, with its labelled contexts. */
export async function getMyConversation(
  id: string,
  signal?: AbortSignal,
): Promise<ChatConversation> {
  const { data } = await api.get<unknown>(conversationPath(id), withSignal(signal));
  return chatConversationDtoSchema.parse(data);
}

export interface MessageCursor {
  /** Older than this seq, newest first. */
  before?: number | undefined;
  /** Newer than this seq, oldest first (the catch-up); wins over `before`. */
  since?: number | undefined;
  limit?: number | undefined;
  /** Chat by deal: only this deal's messages (its key, or `DESIGN`); everything when absent. */
  deal?: string | undefined;
}

/** C4: a page of messages by `seq`. Internal notes never come back (16 BR-07). */
export async function getMessages(
  id: string,
  cursor: MessageCursor,
  signal?: AbortSignal,
): Promise<ChatMessagePage> {
  const params: Record<string, number | string> = {};
  if (cursor.since !== undefined) params.since = cursor.since;
  else if (cursor.before !== undefined) params.before = cursor.before;
  if (cursor.limit !== undefined) params.limit = cursor.limit;
  if (cursor.deal) params.deal = cursor.deal;
  const { data } = await api.get<unknown>(conversationPath(id, "/messages"), {
    params,
    ...withSignal(signal),
  });
  return chatMessagePageDtoSchema.parse(data);
}

/** C5: send a text; a retry with the same `clientMessageId` is the same message. */
export async function sendText(id: string, input: SendTextInput): Promise<ChatMessage> {
  const body = sendTextInputSchema.parse(input);
  const { data } = await api.post<unknown>(conversationPath(id, "/messages"), body);
  return chatMessageDtoSchema.parse(data);
}

/** C6: send one file (multipart `file`, `caption?`, `clientMessageId?`), plan B.8. */
export async function sendAttachment(id: string, input: SendAttachmentInput): Promise<ChatMessage> {
  const form = new FormData();
  form.append("file", input.file, input.file.name);
  const caption = input.caption?.trim();
  if (caption) form.append("caption", chatTextSchema.parse(caption));
  form.append("clientMessageId", input.clientMessageId);
  if (input.replyToId) form.append("replyToId", input.replyToId);
  if (input.deal) form.append("deal", chatDealRefSchema.parse(input.deal));
  const { data } = await api.post<unknown>(conversationPath(id, "/attachments"), form, {
    // Without it the client's JSON default would make axios serialise the FormData to JSON.
    headers: { "Content-Type": "multipart/form-data" },
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return chatMessageDtoSchema.parse(data);
}

/** C7: a 10-minute link to download a file of the conversation. */
export async function getAttachmentLink(
  id: string,
  attachmentId: string,
): Promise<ChatDownloadLink> {
  const { data } = await api.get<unknown>(
    conversationPath(id, `/attachments/${enc(attachmentId)}/link`),
  );
  return chatDownloadLinkDtoSchema.parse(data);
}

/** C8: mark read up to `seq` (the newest when omitted); the marker never moves back. */
export async function markRead(id: string, seq?: number): Promise<ChatReadMarker> {
  const { data } = await api.post<unknown>(
    conversationPath(id, "/read"),
    seq === undefined ? undefined : { seq },
  );
  return chatReadMarkerDtoSchema.parse(data);
}

/**
 * C9: come back to a conversation. The same one while open or within its reopen window, otherwise
 * a NEW conversation that continues it (`continuedFromId`) — the caller navigates to its id.
 */
export async function reopenConversation(id: string): Promise<ChatConversation> {
  const { data } = await api.post<unknown>(conversationPath(id, "/reopen"));
  return chatConversationDtoSchema.parse(data);
}
