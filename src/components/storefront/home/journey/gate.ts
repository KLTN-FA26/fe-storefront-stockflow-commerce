/** What the page's scrolling (landing-stops.tsx) and the film have to know of each other. */
export const gate: {
  /**
   * How far down the page the film can be followed that way, with the pictures that are here; null: as far
   * as it goes. */
  reach: ((way: number) => number | null) | null;
  /** The page is set to another place: whatever travel is under way is over. */
  still: (() => void) | null;
} = { reach: null, still: null };
