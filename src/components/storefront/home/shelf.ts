/**
 * What the journey tells the products it ends at (product-showcase.tsx): how far the camera still is over the ground
 * they stand on, how far it has then gone on into the one in front, and when their photographs may be fetched without
 * disturbing a move. Where the journey does not run they stand on their ground from the start.
 */
type Listener = (at: number) => void;
const listeners = new Set<Listener>();
const followers = new Set<Listener>();
const waiting = new Set<() => void>();
let over = 0;
let into = 0;
let asked = false;
let stood = false;
let still: (() => boolean) | null = null;

export const shelf = {
  over: () => over,
  come(next: number) {
    if (next === over) return;
    over = next;
    for (const listener of listeners) listener(next);
  },
  /** 0: the camera stands before the shelf. 1: it is so near the front product that its ink fills the window. */
  into: () => into,
  go(next: number) {
    if (next === into) return;
    into = next;
    for (const listener of followers) listener(next);
  },
  /** Follows the camera into the front product. */
  follow(moved: Listener) {
    followers.add(moved);
    return () => {
      followers.delete(moved);
    };
  },
  /** Nothing moves, neither the page nor the film: the moment for a slice of work. */
  calm: () => still?.() ?? true,
  /** The journey says when; null where it does not run. */
  heed(calm: (() => boolean) | null) {
    still = calm;
  },
  /** Whether every photograph that is to come is there and printed. */
  stands: () => stood,
  stand() {
    stood = true;
  },
  fetch() {
    if (asked) return;
    asked = true;
    for (const start of waiting) start();
  },
  watch(moved: Listener, fetch: () => void) {
    listeners.add(moved);
    waiting.add(fetch);
    if (asked) fetch();
    return () => {
      listeners.delete(moved);
      waiting.delete(fetch);
    };
  },
};
