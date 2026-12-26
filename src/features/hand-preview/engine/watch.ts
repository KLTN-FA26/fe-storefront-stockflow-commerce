import { grainOn, USUAL, type Grain } from "./grain";

import type { SmallPicture } from "./room";

/**
 * What the camera does by itself from one picture to the next: it makes the whole of it brighter or darker, it covers it with
 * grain, both of which are read off the places that stand still, and it is more or less sharp.
 */

/** Three numbers, for red, green and blue. */
export type Gain = readonly [number, number, number];
const SAME: Gain = [1, 1, 1];

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
/** Every how many pixels of the small picture one is looked at, and how far beside it, to see whether it is flat there. */
const STEP = 5;
const BESIDE = 2;
/** A change smaller than this is not followed at once. */
const NOTICED = 0.012;
/** After this long, seconds, even a small change is taken over. */
const OFTEN = 3;
/** Only something this bright tells of the grain: the dark is blackened, the light burnt out; of 255. */
const GREY = { from: 50, to: 185 } as const;
/** So large a share of the places is told by, the flattest: what has a pattern of its own changes more, most of all if it moves. */
const FLATTEST = 0.25;
/** The weakest and the strongest that is believed, against the usual one. */
const BELIEVED = { least: 0.3, most: 4 } as const;
const believed = (value: number) => Math.min(Math.max(value, BELIEVED.least), BELIEVED.most);

/** The part of the picture to leave out: left, bottom, right, top, as shares of the mirrored picture. */
type Rect = { x: number; y: number; z: number; w: number };

/** How far a camera spreads a point, in pixels: the usual, the least and the most that is believed, and how fast it is followed, seconds. */
const SPREAD = { usual: 1.3, least: 0.7, most: 2.3, followed: 1.2 } as const;

export class CameraWatch {
  /** How far it spreads a point where the hand is, pixels. */
  spread: number = SPREAD.usual;
  private told = 0;
  private felt = 0;
  readonly grain: Grain = { sand: 1, soft: 1, colour: 1 };
  private known: SmallPicture | undefined;
  private last: SmallPicture | undefined;
  private age = 0;

  /** How much brighter the camera shows the same thing since this last answered anything but ones. */
  see(small: SmallPicture, hand: Rect, dt: number): Gain {
    const { known, last } = this;
    this.last = small;
    if (!known || !last || known.width !== small.width || known.height !== small.height) {
      this.known = small;
      return SAME;
    }
    const places = placesOf(small, hand);
    this.listen(last, small, places, dt);
    this.age += dt;
    const gain = gainOf(known, small, places);
    if (!gain) return SAME;
    if (this.age < OFTEN && gain.every((one) => Math.abs(one - 1) < NOTICED)) return SAME;
    this.known = small;
    this.age = 0;
    return gain;
  }

  /** What was read off the picture round the hand (see focus.ts), `dt` seconds after the last one. */
  focus({ spread, sand }: { spread?: number | undefined; sand?: number | undefined }, dt: number) {
    // the first few are taken as they come, or it would stay on a guess for a second
    const share = (told: number) => Math.max(1 - Math.exp(-dt / SPREAD.followed), 1 / told);
    if (spread) {
      const value = Math.min(Math.max(spread, SPREAD.least), SPREAD.most);
      this.spread += (value - this.spread) * share(++this.told);
    }
    if (sand) {
      const off = believed(sand / USUAL.sand) - this.grain.sand;
      // a place that is not flat can only seem to have more of it
      this.grain.sand += off * share(++this.felt) * (off > 0 && this.felt > 3 ? 0.1 : 1);
    }
  }

  private listen(last: SmallPicture, small: SmallPicture, places: Uint32Array, dt: number) {
    const found: { rough: number; bright: number; red: number }[] = [];
    for (const o of places) {
      const [y, was] = [lumaAt(small, o), lumaAt(last, o)];
      if (y < GREY.from || y > GREY.to) continue;
      const usual = grainOn(y / 255);
      found.push({
        rough: roughAt(small, o, y),
        bright: Math.abs(y - was) / usual,
        red: Math.abs(small.data[o]! - y - last.data[o]! + was) / usual,
      });
    }
    if (found.length < 150) return;
    const flat = found
      .sort((a, b) => a.rough - b.rough)
      .slice(0, Math.ceil(found.length * FLATTEST));
    // of the steps from one picture to the next half are smaller than this many times the grain
    const strong = (of: "bright" | "red") =>
      middleOf(flat.map((place) => place[of]))! / (0.6745 * Math.SQRT2);
    const share = 1 - Math.exp(-dt / 2);
    const { grain } = this;
    grain.soft += (believed(strong("bright") / USUAL.soft) - grain.soft) * share;
    grain.colour += (believed(strong("red") / USUAL.colour) - grain.colour) * share;
  }

  forget() {
    this.known = this.last = undefined;
    this.age = this.told = this.felt = 0;
  }
}

const lumaAt = ({ data }: SmallPicture, o: number) =>
  0.299 * data[o]! + 0.587 * data[o + 1]! + 0.114 * data[o + 2]!;

/** How far something this bright is from being flat: how much brighter or darker it is `BESIDE` pixels off. */
function roughAt(small: SmallPicture, o: number, bright: number): number {
  const [across, down] = [4 * BESIDE, 4 * BESIDE * small.width];
  const off = (by: number) => Math.abs(lumaAt(small, o + by) - bright);
  return Math.max(off(-across), off(across), off(-down), off(down));
}

/** Places all over the picture but for the hand, each with `BESIDE` pixels to every side. */
function placesOf({ width, height }: SmallPicture, { x, y, z, w }: Rect): Uint32Array {
  const places = new Uint32Array(Math.ceil(width / STEP) * Math.ceil(height / STEP));
  let count = 0;
  for (let row = BESIDE; row < height - BESIDE; row += STEP)
    for (let col = BESIDE; col < width - BESIDE; col += STEP) {
      // the small copy is not mirrored, and its first row is on top
      const [across, up] = [1 - (col + 0.5) / width, 1 - (row + 0.5) / height];
      if (across > x && across < z && up > y && up < w) continue;
      places[count++] = 4 * (row * width + col);
    }
  return places.subarray(0, count);
}

/** The gain most places agree on; nothing when they do not. */
function gainOf(from: SmallPicture, to: SmallPicture, places: Uint32Array): Gain | undefined {
  const [a, b] = [from.data, to.data];
  const green: number[] = [];
  for (const o of places) {
    if (usable(a[o + 1]!) && usable(b[o + 1]!)) green.push(LINEAR[b[o + 1]!]! / LINEAR[a[o + 1]!]!);
  }
  const middle = middleOf(green);
  if (green.length < 120 || !middle) return undefined;
  const agree = (one: number) => Math.abs(one / middle - 1) < 0.05;
  if (green.filter(agree).length < green.length * 0.35) return undefined;
  const of = (k: 0 | 2) => {
    const list: number[] = [];
    for (const o of places) {
      if (!usable(a[o + k]!) || !usable(b[o + k]!)) continue;
      const one = LINEAR[b[o + k]!]! / LINEAR[a[o + k]!]!;
      if (agree(one)) list.push(one);
    }
    return list.length > 80 ? middleOf(list)! : middle;
  };
  return [of(0), middle, of(2)];
}

/** Neither lost in the dark nor burnt out. */
const usable = (value: number) => value > 45 && value < 238;

function middleOf(list: number[]): number | undefined {
  return list.sort((a, b) => a - b)[list.length >> 1];
}
