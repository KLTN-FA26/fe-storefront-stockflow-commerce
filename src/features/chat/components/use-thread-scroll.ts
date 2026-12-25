"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** Within this many pixels of the end the customer counts as reading the newest messages. */
export const NEAR_BOTTOM_PX = 96;

interface Held {
  /** The newest message's seq, and the oldest one's. */
  seq: number;
  oldest: number;
  /** The newest is the customer's own: they just sent it, take them to it. */
  mine: boolean;
}

/** The last thing in the log: a message, or what is asked under the messages. */
const newestIn = (log: HTMLElement) => log.firstElementChild?.lastElementChild ?? null;

/** Between the head of the talk and a paper read from its own head. */
const AIR_PX = 16;
/** Of the last message at least this much is seen under a paper the talk opens at. */
const FIRST_LINE_PX = 56;

/**
 * Where the newest is read from: the end of the log, or, for a paper taller than the window, its head. A transfer that
 * was asked for opens at its amount and its QR code, not at its last line. A talk being opened (`opening`) begins at the
 * head of its last open paper, as long as what was said after it still begins in the window.
 */
function placeOfNewest(log: HTMLElement, opening: boolean): number {
  const end = Math.max(0, log.scrollHeight - log.clientHeight);
  const newest = newestIn(log);
  if (!newest) return end;
  const topOf = (element: Element) =>
    element.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
  // Its first child: the space between two messages is not part of what is read.
  const place = Math.min(end, Math.max(0, topOf(newest.firstElementChild ?? newest) - AIR_PX));
  const paper = opening ? [...log.querySelectorAll("[data-open-paper]")].at(-1) : undefined;
  if (!paper) return place;
  const head = Math.max(0, topOf(paper) - AIR_PX);
  return topOf(newest) + FIRST_LINE_PX <= head + log.clientHeight ? Math.min(place, head) : place;
}

const nearEnd = (log: HTMLElement) =>
  log.scrollHeight - log.scrollTop - log.clientHeight <= NEAR_BOTTOM_PX;

/**
 * Keeps the thread at its newest message only while the customer is there (SF-UX-23). Someone reading an older card
 * stays where they are; what arrives meanwhile is counted for a "Tin nhắn mới ↓" pill instead. The first load and the
 * customer's own message always go to the newest.
 */
export function useThreadScroll(held: Held | null) {
  const scroller = useRef<HTMLDivElement>(null);
  /** What the log keeps to while it grows: nothing while the customer reads further up. */
  const keeps = useRef<"newest" | "end" | null>("newest");
  /** What was the newest when the log was last put in its place, and where that place was. */
  const last = useRef<{ newest: Element | null; top: number }>({ newest: null, top: 0 });
  const atEnd = useRef(true);
  /** Nothing has come and nobody has moved since the talk was opened. */
  const opening = useRef(true);
  const shownSeq = useRef(0);
  const [unseen, setUnseen] = useState(0);

  const put = useCallback((log: HTMLElement) => {
    keeps.current = "newest";
    log.scrollTop = placeOfNewest(log, opening.current);
    last.current = { newest: newestIn(log), top: log.scrollTop };
    atEnd.current = nearEnd(log);
  }, []);

  const toNewest = useCallback(() => {
    opening.current = false;
    if (scroller.current) put(scroller.current);
    setUnseen(0);
  }, [put]);

  const onScroll = useCallback(() => {
    const log = scroller.current;
    if (!log) return;
    // The hook's own doing is told here too, a moment later.
    if (keeps.current === "newest" && Math.abs(log.scrollTop - last.current.top) <= 1) return;
    opening.current = false;
    atEnd.current = nearEnd(log);
    keeps.current = atEnd.current ? "end" : null;
    last.current = { newest: newestIn(log), top: log.scrollTop };
    if (atEnd.current) setUnseen(0);
  }, []);

  const seq = held?.seq ?? 0;
  const mine = held?.mine ?? false;
  const oldest = held?.oldest ?? 0;

  // Older messages came in above. The browser keeps in place what one is reading, except at the very top, where the
  // customer stands who has just asked for them.
  const before = useRef({ oldest: 0, height: 0 });
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const grown = before.current.oldest > 0 && oldest < before.current.oldest;
    if (grown && element.scrollTop < 1) {
      element.scrollTop = element.scrollHeight - before.current.height;
    }
    before.current = { oldest, height: element.scrollHeight };
  });

  useEffect(() => {
    const log = scroller.current;
    if (!log || seq <= shownSeq.current) return;
    const first = shownSeq.current === 0;
    shownSeq.current = seq;
    // `follow` below may have gone to it already.
    const there = keeps.current === "newest" && last.current.newest === newestIn(log);
    if (first) put(log);
    else if (mine || atEnd.current || there) toNewest();
    else setUnseen((count) => count + 1);
  }, [seq, mine, put, toNewest]);

  // A card that fills in below (its quote, its image), or a banner that grows the footer and shrinks the log, would leave
  // the last message half under the edge: while the customer is at the newest, the log follows it (S04-5).
  useEffect(() => {
    const log = scroller.current;
    if (!log) return;
    const follow = () => {
      const { newest } = last.current;
      const same = newest === newestIn(log);
      if (keeps.current === "end" && same) log.scrollTop = log.scrollHeight;
      // What comes in under a tall paper does not take the customer away from its head.
      else if (keeps.current && (same || atEnd.current || !newest?.isConnected)) put(log);
    };
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(follow);
    resize?.observe(log);
    const mutate = typeof MutationObserver === "undefined" ? null : new MutationObserver(follow);
    mutate?.observe(log, { childList: true, subtree: true });
    log.addEventListener("load", follow, true); // an image's load does not bubble: captured
    return () => {
      resize?.disconnect();
      mutate?.disconnect();
      log.removeEventListener("load", follow, true);
    };
  }, [put]);

  return { scroller, onScroll, unseen, toNewest };
}
