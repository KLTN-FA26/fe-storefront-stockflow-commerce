/**
 * What the journey tells the products it ends at (product-showcase.tsx): how far the camera still is over the ground
 * they stand on, and when their photographs may be fetched without disturbing a move. Where the journey does not run
 * they stand on their ground from the start.
 */
type Listener = (over: number) => void;
const listeners = new Set<Listener>();
const waiting = new Set<() => void>();
let over = 0;
let asked = false;
let stood = false;

export const shelf = {
  over: () => over,
  come(next: number) {
    if (next === over) return;
    over = next;
    for (const listener of listeners) listener(next);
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
