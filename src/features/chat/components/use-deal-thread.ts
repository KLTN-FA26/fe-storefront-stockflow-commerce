"use client";

import { useQueryClient } from "@tanstack/react-query";
import { parseAsString, useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { refreshDeals, useConversationDeals, useDealMessages } from "../deal-api";
import { dealTimelineOf, isKnownFilter } from "../deal-selectors";
import { timelineOf, type MessagePages } from "../message-selectors";

import { messageElementId } from "./thread-log";

import type { ChatMessage, ChatMessagePage } from "../types";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";

type Pages = UseInfiniteQueryResult<InfiniteData<ChatMessagePage, unknown>, Error>;

/** A jump loads at most this many older pages looking for the quoted message. */
const MAX_JUMP_PAGES = 20;
const FLASH_MS = 1_600;

/** Resolves once the element is in the page (a few frames after a filter change or a page load), else null. */
function elementOnScreen(id: string, frames = 30): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    const look = (left: number) => {
      const element = document.getElementById(id);
      if (element || left <= 0 || typeof requestAnimationFrame === "undefined") {
        resolve(element);
        return;
      }
      requestAnimationFrame(() => look(left - 1));
    };
    look(frames);
  });
}

/** A message in the middle of the talk; a paper taller than the talk's window from its head. */
function bringIntoView(message: HTMLElement) {
  const tall = message.offsetHeight > (message.closest("[role=log]")?.clientHeight ?? Infinity);
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  message.scrollIntoView?.({
    block: tall ? "start" : "center",
    behavior: still ? "auto" : "smooth",
  });
}

/**
 * Chat by deal, option A, for the open thread: the filter (`?deal=` in the URL, so a link opens the same view), the
 * deals, the thread under the filter, "Trả lời" and the deal the next message belongs to, and the jump to a message.
 *
 * A filter the customer may not use (a deal not, or no longer, theirs to see) reads as "Tất cả" rather than a 404.
 */
export function useDealThread(
  conversationId: string,
  whole: readonly ChatMessage[],
  messages: Pages,
) {
  const client = useQueryClient();
  const deals = useConversationDeals(conversationId);
  const [asked, setAsked] = useQueryState("deal", parseAsString);
  // Nothing is fetched under `?deal=` before the deals are known: a stale key would flash a load error.
  const filter = asked && deals.data && isKnownFilter(deals.data, asked) ? asked : null;
  // A key the deals do not know (an old link, a deal no longer theirs) goes back to "Tất cả" in the URL too.
  const unknown = !!asked && !!deals.data && !isKnownFilter(deals.data, asked);
  useEffect(() => {
    if (unknown) void setAsked(null);
  }, [unknown, setAsked]);
  const dealMessages = useDealMessages(conversationId, filter);
  const timeline = useMemo(
    () => (filter ? dealTimelineOf(dealMessages.data, whole, filter) : [...whole]),
    [filter, dealMessages.data, whole],
  );

  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  // The "Gắn: <deal> ×" chip was removed for this filter; choosing another filter brings it back.
  const [detachedFrom, setDetachedFrom] = useState<string | null>(null);
  const detached = filter !== null && detachedFrom === filter;

  const setFilter = useCallback((key: string | null) => void setAsked(key), [setAsked]);

  const [flashId, setFlashId] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );
  const reveal = useCallback(async (id: string) => {
    const element = await elementOnScreen(messageElementId(id));
    if (!element) return;
    // The keyboard goes along, so that the next Tab reaches the first button of the paper.
    element.tabIndex = -1;
    element.focus({ preventScroll: true });
    bringIntoView(element);
    setFlashId(id);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashId(null), FLASH_MS);
  }, []);

  // The newest copies, read when a jump starts (the closure of a click is older than the last render).
  const latest = useRef({ timeline, filter, messages });
  useEffect(() => {
    latest.current = { timeline, filter, messages };
  });

  /**
   * To the quoted message: where it is on screen; a quote of a message outside the filter goes back to "Tất cả";
   * one further back loads older pages until its `seq` is in (contract §2).
   */
  const jumpTo = useCallback(
    async (target: { id: string; seq: number }) => {
      const now = latest.current;
      if (now.timeline.some((message) => message.id === target.id)) return reveal(target.id);
      if (now.filter) await setAsked(null);
      let data: MessagePages | undefined = now.messages.data;
      let more = now.messages.hasNextPage;
      for (let round = 0; round < MAX_JUMP_PAGES; round += 1) {
        if (timelineOf(data).some((message) => message.id === target.id) || !more) break;
        const page = await now.messages.fetchNextPage();
        data = page.data;
        more = page.hasNextPage;
      }
      if (timelineOf(data).some((message) => message.id === target.id)) await reveal(target.id);
    },
    [reveal, setAsked],
  );

  return {
    deals,
    filter,
    setFilter,
    timeline,
    /** The pages the screen pages back through and shows the state of: the filter's, or the whole thread's. */
    pages: filter ? (dealMessages as Pages) : messages,
    replyTo,
    setReplyTo,
    detached,
    detach: () => setDetachedFrom(filter),
    /** The message typed was sent: its reply and the chip's "×" were for it only (as the back office resets them). */
    sent: () => {
      setReplyTo(null);
      setDetachedFrom(null);
    },
    /** A send refused for its tag: drop the reply and the chip, and read the deals again (the filter may be gone). */
    dropTag: () => {
      setReplyTo(null);
      setDetachedFrom(filter);
      refreshDeals(client, conversationId);
    },
    jumpTo,
    flashId,
  };
}
