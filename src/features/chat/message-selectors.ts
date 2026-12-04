import { isCustomerVisible } from "./schemas";

import type { ChatCard, ChatConversation, ChatMessage, ChatMessagePage } from "./types";
import type { InfiniteData } from "@tanstack/react-query";

/** The thread as `useInfiniteQuery` holds it (page params are the `before` cursors). */
export type MessagePages = InfiniteData<ChatMessagePage, unknown>;

/**
 * The messages in reading order (oldest first), one per id, internal notes dropped again (16 BR-07:
 * no storefront code path may show one, whatever reached the cache).
 */
export function timelineOf(data: MessagePages | undefined): ChatMessage[] {
  if (!data) return [];
  const byId = new Map<string, ChatMessage>();
  for (const page of data.pages) {
    for (const message of page.items) {
      if (isCustomerVisible(message) && !byId.has(message.id)) byId.set(message.id, message);
    }
  }
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

/** The newest seq read so far; 0 before any message. The cursor of the `since` catch-up. */
export function newestSeqOf(data: MessagePages | undefined): number {
  let newest = 0;
  for (const page of data?.pages ?? []) {
    for (const message of page.items) newest = Math.max(newest, message.seq);
  }
  return newest;
}

/**
 * Puts fresh copies of messages into the paged cache: a message already held is replaced where it
 * is (an edit, a deletion, a card that changed state), a new one joins the newest page.
 */
export function upsertMessages(
  data: MessagePages | undefined,
  items: readonly ChatMessage[],
): MessagePages | undefined {
  if (!data || data.pages.length === 0) return data;
  const fresh = items.filter(isCustomerVisible);
  if (fresh.length === 0) return data;
  const byId = new Map(fresh.map((message) => [message.id, message]));
  const pages = data.pages.map((page) => ({
    ...page,
    items: page.items.map((message) => {
      const update = byId.get(message.id);
      if (!update) return message;
      byId.delete(message.id);
      return update;
    }),
  }));
  const [first, ...rest] = pages;
  if (!first) return data;
  const added = [...byId.values()].sort((a, b) => b.seq - a.seq);
  return { ...data, pages: [{ ...first, items: [...added, ...first.items] }, ...rest] };
}

/**
 * Replaces messages already held (an edit, a deletion, a card that changed state) and ignores the rest: an update
 * of a message on a page not loaded must not join the newest page out of its place.
 */
export function replaceMessages(
  data: MessagePages | undefined,
  items: readonly ChatMessage[],
): MessagePages | undefined {
  if (!data) return data;
  const byId = new Map(items.filter(isCustomerVisible).map((message) => [message.id, message]));
  if (byId.size === 0) return data;
  let changed = false;
  const pages = data.pages.map((page) => ({
    ...page,
    items: page.items.map((message) => {
      const update = byId.get(message.id);
      if (!update) return message;
      changed = true;
      return update;
    }),
  }));
  return changed ? { ...data, pages } : data;
}

export const ENDED = new Set(["RESOLVED", "AUTO_CLOSED", "CLOSED"]);

/** "Ended" (plan B.0.1): RESOLVED, AUTO_CLOSED or CLOSED. */
export const isEnded = (status: string) => ENDED.has(status);

/**
 * Whether a message can still be sent here. A RESOLVED / AUTO_CLOSED conversation reopens by
 * itself when the customer writes within `reopenUntil` (C5); CLOSED, or past the window, does not:
 * the customer must reopen it (C9).
 */
export function acceptsMessages(conversation: ChatConversation, now: Date = new Date()): boolean {
  if (conversation.status === "CLOSED") return false;
  if (!isEnded(conversation.status)) return true;
  return conversation.reopenUntil ? new Date(conversation.reopenUntil) > now : false;
}

/** A quote whose `validUntil` has passed: the payload may still say SENT until the expiry job runs. */
export function isPastValidity(validUntil: string | null | undefined, now: Date = new Date()) {
  return Boolean(validUntil) && new Date(validUntil as string) <= now;
}

export type QuoteAction = "ACCEPT" | "REQUEST_CHANGES";

/**
 * The quote buttons to draw: exactly the card's `customerActions` (never `staffActions`), each
 * disabled once the quote's validity has passed (plan D.8).
 */
export function quoteButtonsOf(
  card: ChatCard,
  validUntil: string | null | undefined,
  now: Date = new Date(),
): Array<{ action: QuoteAction; disabled: boolean }> {
  const expired = isPastValidity(validUntil, now);
  return card.customerActions
    .filter((action): action is QuoteAction => action === "ACCEPT" || action === "REQUEST_CHANGES")
    .map((action) => ({ action, disabled: expired }));
}

/** The order page's contract section (sf-orders' `id="hop-dong"` on the order detail page). */
export const ORDER_CONTRACT_ANCHOR = "hop-dong";
