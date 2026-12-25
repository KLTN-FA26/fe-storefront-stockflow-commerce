/** What the page's scrolling (landing-glide.tsx) and the film have to know of each other. */
export const gate: {
  /**
   * How far down the page the film can be followed that way, with the pictures that are here; null: as far
   * as it goes. */
  reach: ((way: number) => number | null) | null;
  /** The page is set to another place: whatever travel is under way is over. */
  still: (() => void) | null;
  /**
   * Where exactly the page is while a hand on the wheel or a key moves it, to a fraction of a pixel; null when it is not. The page can
   * only stand on whole pixels, and a scene is no more than a few hundred of them.
   */
  at: number | null;
  /** Where the page was left, for a visitor who comes back to it by the browser's own button. */
  left: number;
} = { reach: null, still: null, at: null, left: 0 };

const waiting = new Set<() => void>();
let open = false;

/** Whether the page can be moved: the film has it in hand, or there is none (set-up.ts). The page glides only then. */
export const ready = {
  now: () => open,
  /** Said to whoever waits for it; that it is over is not, for they go with the page. */
  set(next: boolean) {
    open = next;
    if (next) for (const each of waiting) each();
  },
  watch(told: () => void) {
    waiting.add(told);
    return () => {
      waiting.delete(told);
    };
  },
};
