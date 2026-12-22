import { ARRIVES, FILM_LENGTH, JOURNEY_SPAN, leanAt, PLACES, placeFor } from "./reel";

/**
 * Plays the film to the place the scroll asks for. The film runs by the clock, at the pace it was cut to: a wheel's
 * notch starts the camera, it is never dragged by it, and it always arrives. When the scroll is several places ahead
 * the film runs faster; when it is far ahead (a fling, a jump to an anchor, a reload further down) the picture goes
 * down into the dark and comes up at the right place rather than racing through everything between.
 */

/** So many places ahead and the way there is not played. */
const TOO_FAR = 5;

export interface Moment {
  now: number;
  /** Seconds of film a second, signed. */
  rate: number;
  leans: readonly number[];
  /** 0 to 1: the dark over the picture. */
  veil: number;
  /** The film was set to this moment, not played to it. */
  cut: boolean;
}

export function createPlayer({
  scrolled,
  seen,
  loaded,
  show,
}: {
  /** The scroll through the journey, in screens. */
  scrolled: () => number;
  /** Whether any of the journey is in the window. */
  seen: () => boolean;
  /** Whether the way into a place can be shown; the camera waits where it stands until it can. */
  loaded: (place: number) => boolean;
  show: (moment: Moment) => void;
}) {
  let now = 0;
  let rate = 0;
  let asked = 0;
  let veil = 0;
  let hiding = false;
  let calmFor = 0;
  let first = true;
  const leans = PLACES.map(() => 0);
  /** The place whose way or beat the film is in. */
  const at = () => {
    let index = 0;
    while (index < PLACES.length - 1 && now > ARRIVES[index]! + 1e-4) index += 1;
    return index;
  };
  const jump = () => {
    now = ARRIVES[asked]!;
    rate = 0;
  };

  return {
    /** Nothing moves and nothing is about to. */
    calm: () => calmFor > 0.25,
    tick(dt: number) {
      const raw = scrolled();
      const scroll = Math.min(JOURNEY_SPAN, Math.max(0, raw));
      asked = placeFor(scroll, asked);
      const goal = ARRIVES[asked]!;
      let cut = false;
      const before = now;
      if (first || !seen()) {
        cut = first || now !== goal;
        first = false;
        jump();
        // Opened, or come back to, at a place whose picture is not here yet: dark until it is, then it comes up.
        hiding = asked > 0 && !loaded(asked);
        veil = hiding ? 1 : 0;
      } else if (now !== goal) {
        const index = at();
        const onward = goal > now;
        const away = Math.abs(asked - index) + (onward ? 0 : 1);
        if (away >= TOO_FAR) hiding = true;
        if (!hiding) {
          const pace = Math.min(3.4, (onward ? 1 : 1.3) + 0.8 * Math.max(0, away - 1));
          rate += ((onward ? pace : -pace) - rate) * (1 - Math.exp(-dt * 16));
          let next = now + rate * dt;
          if (onward) {
            // The camera does not set off for a picture that is not here yet.
            if (now <= (ARRIVES[index - 1] ?? 0) + 1e-3 && !loaded(index)) next = now;
            else if (next > ARRIVES[index]! && index < asked && !loaded(index + 1))
              next = ARRIVES[index]!;
          }
          if ((onward && next >= goal) || (!onward && next <= goal)) {
            next = goal;
            rate = 0;
          }
          now = Math.min(FILM_LENGTH, Math.max(0, next));
        }
      }
      if (hiding) {
        veil = Math.min(1, veil + dt / 0.22);
        if (veil === 1 && loaded(asked)) {
          cut = true;
          jump();
          hiding = false;
        }
      } else if (veil > 0) veil = Math.max(0, veil - dt / 0.5);
      let leaning = false;
      for (let place = 0; place < leans.length; place += 1) {
        const lean = leanAt(scroll, place);
        const next = cut ? lean : leans[place]! + (lean - leans[place]!) * (1 - Math.exp(-dt * 7));
        const settled = Math.abs(next - lean) < 0.002 ? lean : next;
        if (settled !== leans[place]) leaning = true;
        leans[place] = settled;
      }
      // Waiting for a picture, in the dark or before setting off, is calm too: they are sent up when nothing moves.
      const still = veil === 0 || (hiding && veil === 1);
      calmFor = now === before && !leaning && still ? calmFor + dt : 0;
      // The dock dims only as it leaves the window, so no stop of the wheel lands on a black screen.
      const dark = Math.min(1, Math.max(0, raw - JOURNEY_SPAN)) * 0.6;
      show({ now, rate, leans, veil: Math.max(veil, dark), cut });
    },
  };
}
