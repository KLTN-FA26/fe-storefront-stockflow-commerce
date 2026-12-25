import { ENDS, filmAt, JOURNEY_SPAN, leanAt, PLACES, placeFor, STARTS, STOPS } from "./reel";

/**
 * Shows the moment of the film that belongs to the scroll. The film has no clock of its own: it follows the page,
 * forwards as backwards, at once where that glides after a hand on the wheel (scroll-stops.ts), which is smooth already, and a
 * trifle late where the scrollbar or a finger moves it by jerks. Where a name on the rail was picked the picture
 * goes down into the dark and comes up at the other place rather than racing through everything between.
 */

/** How late the film follows a page moved by jerks, in seconds: after this long it has made good two thirds of the way. */
const LATE = 0.09;
/** The same for what a hand did before the film was there. */
const LATER = 0.28;
/** Seconds into the dark and out of it, and the frames it is held for the new place to be painted. */
const DOWN = 0.22;
const UP = 0.4;
/** Notches the page can only have been set to, not moved. */
const FAR = 9;
const HELD = 3;
/** Notches before the last picture that is here from which on the camera counts as waiting for the next one. */
const SOON = 3;

export interface Moment {
  now: number;
  /** Seconds of film a second, signed. */
  rate: number;
  leans: readonly number[];
  /** 0 to 1: the dark over the picture. */
  veil: number;
  /** The film was set to this moment, not moved to it. */
  cut: boolean;
  /** A picture ahead is not here yet: how far the page may go until it is, in notches. */
  hold: number | null;
}

export function createPlayer({
  scrolled,
  led = () => false,
  opened = false,
  seen,
  loaded,
  show,
}: {
  /** The scroll through the journey, in notches. */
  scrolled: () => number;
  /** The page is moved smoothly: there is nothing left to smooth. */
  led?: () => boolean;
  /** The opening screen has been standing there: a page moved on meanwhile is followed from it, not cut to. */
  opened?: boolean;
  /** Whether any of the journey is in the window. */
  seen: () => boolean;
  /**
   * Whether a place and the way into it can be shown; the camera waits where it stands until they can. `waited`: it is
   * there, or nearly, and not just asked how far the way is free.
   */
  loaded: (place: number, waited: boolean) => boolean;
  show: (moment: Moment) => void;
}) {
  let at = 0;
  let now = 0;
  let veil = 0;
  let hiding = false;
  let dissolving = false;
  let held = 0;
  let calmFor = 0;
  let first = true;
  /** The film makes good what the page did before it was here. */
  let catching = false;
  /** Where the film was to be a frame ago. */
  let due = 0;

  /** How far towards `goal` the film can go with the pictures that are here; it waits for what is within `soon` of it. */
  const within = (goal: number, soon = Infinity) => {
    const way = goal > at ? 1 : -1;
    const to = placeFor(goal);
    for (let place = placeFor(at); (to - place) * way >= 0; place += way) {
      if (place === 0) continue;
      const bound =
        way > 0 ? Math.max(at, ENDS[place - 1]!) : Math.min(at, STARTS[place + 1] ?? JOURNEY_SPAN);
      if (!loaded(place, Math.abs(bound - at) < soon)) return bound;
    }
    return goal;
  };

  return {
    /** How far the film can go that way with the pictures that are here, in notches. */
    reach: (way: number) => within(way > 0 ? JOURNEY_SPAN : 0, SOON),
    /** The place the film is at, or on its way to. */
    place: () => placeFor(at),
    /** Nothing moves and nothing is about to, below the film neither. */
    calm: () => calmFor > 0.25,
    /** The point of the scroll the page has just been set to is dissolved to, however near it is. */
    dissolve() {
      dissolving = true;
    },
    tick(dt: number) {
      const raw = scrolled();
      const goal = Math.min(JOURNEY_SPAN, Math.max(0, raw));
      const before = at;
      let cut = false;
      let hold: number | null = null;
      const leapt = !dissolving && !hiding && Math.abs(goal - at) > FAR;
      if (first || leapt || !seen()) {
        const place = placeFor(goal);
        if (first && opened && goal > 0 && goal < FAR) {
          first = false;
          catching = true;
          return;
        }
        // Moved on from the opening screen before the film was here: that screen is up and stays till there is more.
        const waits = first && place === 1 && !loaded(place, true);
        cut = first || at !== goal;
        first = false;
        due = at = waits ? 0 : goal;
        dissolving = false;
        // Opened, or come back to, at a place whose picture is not here yet: dark until it is, then it comes up.
        hiding = place > 0 && !waits && !loaded(place, true);
        veil = hiding ? 1 : 0;
      } else {
        if (dissolving && filmAt(goal) !== now) hiding = true;
        dissolving = false;
        if (!hiding) {
          const free = within(goal);
          // Led, it only makes good what it was behind before.
          const from = led() ? due : free;
          at = free + (at - from) * Math.exp(-dt / (catching ? LATER : LATE));
          due = free;
          if (Math.abs(free - at) < 0.004) {
            at = free;
            catching = false;
          }
          if (free === goal) {
            // The page never leaves the last place before the film has reached it: the nearer that is, the less the film
            // may be behind.
            const late = PLACES.at(-1)!.stands + (JOURNEY_SPAN - goal);
            at = Math.max(at, goal - late);
          } else {
            const next = placeFor(free + (goal > free ? 0.01 : -0.01));
            const [low, high] = goal > free ? [free, STOPS[next]!] : [STOPS[next]!, free];
            if (raw < low || raw > high) hold = Math.min(high, Math.max(low, raw));
          }
        }
      }
      if (hiding) {
        veil = Math.min(1, veil + dt / DOWN);
        const place = placeFor(goal);
        if (veil === 1 && (place === 0 || loaded(place, true))) {
          cut = true;
          due = at = goal;
          hiding = false;
          held = HELD;
        }
      } else if (held > 0) held -= 1;
      else if (veil > 0) veil = Math.max(0, veil - dt / UP);
      // Waiting for a picture is calm too: they are sent up when nothing moves.
      calmFor =
        at === before && !led() && (veil === 0 || (hiding && veil === 1)) ? calmFor + dt : 0;
      const last = now;
      now = filmAt(at);
      show({
        now,
        rate: cut || dt <= 0 ? 0 : (now - last) / dt,
        leans: PLACES.map((_, place) => leanAt(at, place)),
        veil,
        cut,
        hold,
      });
    },
  };
}
