"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/cn";

import {
  createScrollStops,
  type Glide,
  type ScrollStops,
  type Stop,
  stopsUpTo,
} from "./scroll-stops";

/** When the visitor last went back or forward: such a page opens where it was left. */
let wentBack = -Infinity;
if (typeof window !== "undefined")
  window.addEventListener("popstate", () => {
    wentBack = performance.now();
  });
/** The element an address or a link names; null too for a hash that is no proper text. */
export function namedBy(hash: string): HTMLElement | null {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}
export const isBack = () => performance.now() - wentBack < 5000;

/** Only the page the browser itself opened: is it a new visit, or one it brings back? */
let first = true;
function isOpened() {
  const entry = performance.getEntriesByType("navigation")[0] as
    PerformanceNavigationTiming | undefined;
  const opened = first ? entry?.type !== "reload" && entry?.type !== "back_forward" : !isBack();
  first = false;
  return opened;
}

/** The site's own header is the first on every page; a page's opening may be one too. */
const siteHeader = () => document.querySelector<HTMLElement>("header");
const headerHeight = () => siteHeader()?.offsetHeight ?? 0;
export const roomUnderHeader = () => window.innerHeight - headerHeight();

/** Where an element's top stands right under the header, in pixels down the page. */
export const placeUnderHeader = (element: Element) =>
  element.getBoundingClientRect().top + window.scrollY - headerHeight();

/** The screens marked `data-stop`, wherever they are on the page: one taller than the window is a range. */
export function markedStops(): Stop[] {
  const room = roomUnderHeader();
  return Array.from(document.querySelectorAll<HTMLElement>("[data-stop]"), (section) => {
    const from = Math.max(0, placeUnderHeader(section));
    return { from, to: Math.max(from, from + section.offsetHeight - room) };
  });
}

/**
 * Where the page stands for `target` to be read: its whole screen, or in a longer part the target at the top, even where
 * that is the part's end and shows some of the next screen.
 */
function placeOf(target: Element, stops: readonly Stop[]): number {
  const under = placeUnderHeader(target);
  const stop = stops.findLast(({ from }) => from <= under + 1) ?? stops[0];
  // Its own margin includes the header.
  const air = Math.max(0, parseFloat(getComputedStyle(target).scrollMarginTop) - headerHeight());
  const at = under - (air || 0);
  if (!stop) return at;
  if (stop.to - stop.from <= 1) return stop.from;
  return Math.min(stops.at(-1)!.to, Math.max(stop.from, at));
}

/** What tells that the visitor has taken the page in hand. */
const HANDS = ["wheel", "keydown", "pointerdown", "touchstart"] as const;

/**
 * Stands the page where the element its address names is read. The browser goes there by itself as well, as late as the
 * end of the loading, and knows nothing of whole screens: once it rests the page is put right, unless the visitor has
 * already gone on.
 */
function arriveAt(place: () => number, stood: () => void): () => void {
  const stand = () => window.scrollTo({ top: place(), behavior: "instant" });
  let frame = 0;
  let last = window.scrollY;
  let rests = 0;
  const putRight = () => {
    rests = window.scrollY === last ? rests + 1 : 0;
    last = window.scrollY;
    if (rests < 4) {
      frame = requestAnimationFrame(putRight);
      return;
    }
    leave();
    stand();
    stood();
  };
  const leave = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("load", putRight);
    for (const hand of HANDS) window.removeEventListener(hand, leave);
  };
  stand();
  for (const hand of HANDS) window.addEventListener(hand, leave, { passive: true });
  if (document.readyState === "complete") frame = requestAnimationFrame(putRight);
  else window.addEventListener("load", putRight, { once: true });
  return leave;
}

/** The colour an element stands on: its own, or that of the nearest one around it that has any. */
export function groundOf(element: Element): string {
  for (let at: Element | null = element; at; at = at.parentElement) {
    const { backgroundColor } = getComputedStyle(at);
    if (backgroundColor && !/^transparent$|, 0\)$/.test(backgroundColor)) return backgroundColor;
  }
  return "";
}

/**
 * Has the page it stands on scrolled from one whole screen to the next (scroll-stops.ts), or glide, with links to a section of the page,
 * an address that names one and a footer that grows. A visitor who asked for less motion scrolls freely.
 */
export function ScreenStops({
  screens = markedStops,
  begin,
  rested,
  placed,
  glide,
  dark,
}: {
  /** The page's screens in order; its end is always added. All of these are the same functions as long as it stands. */
  screens?: () => Stop[];
  /** Called with the stops once they run; what it returns is called when they end. */
  begin?: (stops: ScrollStops) => () => void;
  rested?: (y: number) => void;
  placed?: (y: number | null) => void;
  /** The page has no stops: it follows the hand all the way. */
  glide?: Glide;
  /** The colour of the dark a far jump goes through. */
  dark?: string;
}) {
  const cover = useRef<HTMLDivElement>(null);
  const end = useRef<(() => void) | null>(null);
  // Ended before the next page is there: that one opens at its top and nothing scrolls it on.
  useLayoutEffect(
    () => () => {
      end.current?.();
      if (!isBack()) window.scrollTo({ top: 0, behavior: "instant" });
    },
    [],
  );
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const all = () => {
      const some = screens();
      const end = document.documentElement.scrollHeight - window.innerHeight;
      return some.length > 0 ? stopsUpTo(end, some) : [];
    };
    const named = namedBy(window.location.hash);
    const isNamed = isOpened() && named !== null;
    const arrived = isNamed
      ? arriveAt(
          () => placeOf(named, all()),
          () => stops.still(),
        )
      : undefined;
    const stops = createScrollStops({
      stops: all,
      focused: () => {
        const element = document.activeElement;
        if (!element || element === document.body || siteHeader()?.contains(element)) return null;
        if (element.closest("[data-journey]")) return null;
        return placeUnderHeader(element);
      },
      cover: (amount) => {
        if (cover.current) cover.current.style.opacity = String(amount);
      },
      rested,
      placed,
      glide,
    });
    if (isNamed) stops.still();
    const after = begin?.(stops);
    const follow = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href*='#']");
      if (!link || link.pathname !== window.location.pathname) return;
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = namedBy(link.hash);
      if (!target) return;
      // The link itself still hears the click: a table of contents marks the entry chosen.
      event.preventDefault();
      window.history.pushState(null, "", link.hash);
      // A far jump goes through the colour it arrives on, not through a grey of its own.
      if (cover.current) cover.current.style.backgroundColor = groundOf(target);
      stops.visit(placeOf(target, all()));
      // The next Tab goes on from there; once the focus has left it is no place for a pointer to give it back to.
      if (target.tabIndex < 0) {
        target.tabIndex = -1;
        target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
      }
      target.style.outline = "none";
      target.focus({ preventScroll: true });
    };
    document.addEventListener("click", follow, { capture: true });
    // The footer grows when the company's details arrive, and a part of the page when it is opened.
    const size = new ResizeObserver(() => stops.refit());
    size.observe(document.body);
    const finish = () => {
      if (end.current !== finish) return;
      end.current = null;
      arrived?.();
      size.disconnect();
      document.removeEventListener("click", follow, { capture: true });
      after?.();
      stops.dispose();
    };
    end.current = finish;
    return finish;
  }, [screens, begin, rested, placed, glide]);
  return (
    <div
      ref={cover}
      aria-hidden
      className={cn(
        "bg-bg-base pointer-events-none fixed inset-x-0 top-[var(--header-h,0px)] bottom-0 z-5 opacity-0",
        dark,
      )}
    />
  );
}
