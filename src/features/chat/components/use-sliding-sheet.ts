import { useEffect, useLayoutEffect, useRef } from "react";

const SLIDE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
/** What the customer does to move about in the list. */
const MOVES = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
/** The blank foot of a row, in pixels: it may stay in sight above the first one, whose tab bends into it. */
const FOOT = 12;

/**
 * The row of what is on screen beside the list stays in sight until the customer moves the list: it may lie far down, in
 * a fold just opened, and rows above it still come in.
 */
function keepInSight(list: HTMLElement, held: { current: string | null }, moved: boolean) {
  const row = list.querySelector<HTMLElement>("[aria-current=page]");
  const address = row?.getAttribute("href") ?? null;
  if (address === held.current && moved) return false;
  held.current = address;
  row?.scrollIntoView?.({ block: "nearest" });
  return true;
}

/** Scrolled down to the open row, the list begins with a whole row: none is cut through under the search. */
function beginWhole(list: HTMLElement) {
  const edge = list.getBoundingClientRect().top;
  for (const row of list.querySelectorAll("a, button")) {
    const { top, bottom } = row.getBoundingClientRect();
    if (top < edge - 1 && bottom > edge + FOOT + 1) {
      list.scrollTop += bottom - edge - FOOT;
      return;
    }
  }
}

/**
 * The tab of the open sheet slides from the row it was on to the one just chosen, so the eye follows the paper instead of
 * looking for it. Measured after every render of the list: the row may also move because a message came in.
 */
export function useSlidingSheet() {
  const list = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);
  const held = useRef<string | null>(null);
  const moved = useRef(false);
  /** The customer has laid a hand on the list: from then on it stands where they put it. */
  const touched = useRef(false);
  useEffect(() => {
    const node = list.current;
    if (!node) return;
    const release = () => {
      moved.current = true;
      touched.current = true;
    };
    MOVES.forEach((move) => node.addEventListener(move, release, { passive: true }));
    return () => MOVES.forEach((move) => node.removeEventListener(move, release));
  }, []);
  useLayoutEffect(() => {
    if (!list.current) return;
    if (keepInSight(list.current, held, moved.current)) {
      moved.current = false;
      if (!touched.current) beginWhole(list.current);
    }
    const sheet = list.current.querySelector<HTMLElement>("[data-open-sheet]");
    if (!sheet) {
      last.current = null;
      return;
    }
    // Within the list, so its own scrolling is no movement of the sheet.
    const top =
      sheet.getBoundingClientRect().top -
      list.current.getBoundingClientRect().top +
      list.current.scrollTop;
    const from = last.current;
    last.current = top;
    if (from === null || Math.abs(from - top) < 1) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    sheet.animate?.([{ transform: `translateY(${from - top}px)` }, { transform: "none" }], SLIDE);
  });
  return list;
}
