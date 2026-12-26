import { JOINTS, type SeenHand } from "./hand";
import { bentOff } from "./skin";

import type { Flow } from "./flow";

/**
 * Which hand is which when two are in front of the camera. The tracker loses a hand as soon as the other one covers it and
 * then finds only that one: taken for the hand that holds, it would have the thing leap over into the hand that strokes it.
 */

/** The points of the palm: they keep their places while the fingers move. */
const PALM = [0, 5, 9, 13, 17] as const;
/**
 * Two hands whose points lie closer together than this share of the larger one, and that are bent alike but for this, metres,
 * are one hand found twice. Measured: at most 0.21 and 0.041 for one found twice; two that cross each other lie 0.33 apart,
 * and where they do not they are bent otherwise by 0.048 and more.
 */
const SAME = 0.27;
const ALIKE = 0.045;
/**
 * From one picture to the next a hand goes less than this share of its size, and its points stay this close to where they
 * were in the hand, metres. Measured: 0.14 and 0.016 in 99 of 100 pictures; between two hands at least 0.5 and 0.04.
 */
const WAY = 0.35;
const BEND = 0.025;
/** The tracker takes a left hand for a right one in 3 of 100 pictures. */
const OTHER_SIDE = 0.5;
/** Less like a hand than this is not that hand. */
const STRANGE = 2.6;
/** What is found where a hand was lost, and is less like it than this, must be found twice: a hand on its way out leaves such. */
const DOUBTED = 2;
/** For this long, seconds, a hand is known by where it was and how it was bent. */
const KNOWN = 0.4;
/** A strange hand of the same side, told with this score, is not the other one: it is the same, turned while it was a blur. */
const SURE = 0.75;
/** After this long, seconds, whatever hand comes is the one that holds; behind the other one a hand may stay longer. */
const GONE = 0.6;
const HIDDEN = 2;
/** For this long, seconds, the other hand is thought to be where a second tracker last found it. */
const BESIDE = 0.45;

type Found = { hand: SeenHand; time: number };
type Known = {
  hand: SeenHand;
  x: number;
  y: number;
  size: number;
  way: [number, number];
  time: number;
};

/** Hands that a second tracker has found in a picture a little older. */
export type HandsBeside = { hands: readonly SeenHand[]; time: number };

export type Told = {
  /** The hand that holds, where it is seen; else, where only its skin was followed. */
  holding?: SeenHand | undefined;
  followed?: SeenHand | undefined;
  /** The other one; `undefined` with `same` still set means that nobody has looked again. */
  other?: Found | undefined;
  /** Nothing new is known of the other hand. */
  same: boolean;
  /** The hand that holds is hidden behind the other one, and still there. */
  hidden: boolean;
  /** How much of the other hand lies over the one that holds, 0 to 1. */
  over: number;
};

const sizeOf = ({ points }: SeenHand) =>
  Math.hypot(points[0]! - points[18]!, points[1]! - points[19]!) +
  Math.hypot(points[10]! - points[34]!, points[11]! - points[35]!);

function placeOf({ points }: SeenHand): [number, number] {
  let [x, y] = [0, 0];
  for (const i of PALM) {
    x += points[2 * i]! / PALM.length;
    y += points[2 * i + 1]! / PALM.length;
  }
  return [x, y];
}

/** From one corner of the hand's outline to the other. */
function breadthOf({ points }: SeenHand): number {
  const along = (axis: 0 | 1) => {
    const all = points.filter((_, i) => i % 2 === axis);
    return Math.max(...all) - Math.min(...all);
  };
  return Math.hypot(along(0), along(1));
}

/** Whether these are two hands, and not one found twice. */
function apart(a: SeenHand, b: SeenHand): boolean {
  let far = 0;
  for (let i = 0; i < 2 * JOINTS; i += 2) {
    far += Math.hypot(a.points[i]! - b.points[i]!, a.points[i + 1]! - b.points[i + 1]!) / JOINTS;
  }
  return far > SAME * Math.max(breadthOf(a), breadthOf(b)) || bentOff(a, b) > ALIKE;
}

/** How little a hand is like one that is known: under 1 it is the same one, over 2 another. */
function unlike(known: Known | undefined, hand: SeenHand, time: number): number {
  if (!known) return STRANGE;
  const [x, y] = placeOf(hand);
  const dt = Math.min((time - known.time) / 1000, 0.1);
  const far = Math.hypot(x - known.x - known.way[0] * dt, y - known.y - known.way[1] * dt);
  return (
    far / known.size / WAY +
    bentOff(known.hand, hand) / BEND +
    (known.hand.right === hand.right ? 0 : OTHER_SIDE)
  );
}

function noted(known: Known | undefined, hand: SeenHand, time: number): Known {
  const [x, y] = placeOf(hand);
  const dt = known ? (time - known.time) / 1000 : 0;
  const way: [number, number] =
    known && dt > 0 && dt < 0.2 ? [(x - known.x) / dt, (y - known.y) / dt] : [0, 0];
  return { hand, x, y, size: sizeOf(hand), way, time };
}

/** How much of the one hand lies over the other: the share of its points within the other's outline. */
function lyingOver(top: SeenHand, under: SeenHand): number {
  const [xs, ys]: [number[], number[]] = [[], []];
  for (let i = 0; i < JOINTS; i++) {
    xs.push(under.points[2 * i]!);
    ys.push(under.points[2 * i + 1]!);
  }
  const room = 0.12 * sizeOf(under);
  const [left, right] = [Math.min(...xs) - room, Math.max(...xs) + room];
  const [high, low] = [Math.min(...ys) - room, Math.max(...ys) + room];
  let within = 0;
  for (let i = 0; i < JOINTS; i++) {
    const [x, y] = [top.points[2 * i]!, top.points[2 * i + 1]!];
    if (x > left && x < right && y > high && y < low) within++;
  }
  return within / JOINTS;
}

/** The bones of a hand in the picture, and half its breadth there as a share of its size. */
const BONES: readonly (readonly [number, number, number])[] = [
  ...[1, 5, 9, 13, 17].flatMap((k) =>
    [k, k + 1, k + 2].map((i) => [i, i + 1, 0.08] as [number, number, number]),
  ),
  ...[1, 5, 9, 13, 17].map((k) => [0, k, 0.16] as [number, number, number]),
];

/** The motion of the skin without what belongs to the other hand, which lies over it. */
export function besides(flow: Flow | undefined, other: SeenHand): Flow | undefined {
  if (!flow) return undefined;
  const { points } = other;
  const size = sizeOf(other);
  const kept: number[] = [];
  for (let i = 0; i < flow.length; i += 4) {
    const [x, y] = [flow[i]!, flow[i + 1]!];
    const under = BONES.some(([a, b, broad]) => {
      const [ax, ay] = [points[2 * a]!, points[2 * a + 1]!];
      const [dx, dy] = [points[2 * b]! - ax, points[2 * b + 1]! - ay];
      const along = ((x - ax) * dx + (y - ay) * dy) / Math.max(dx * dx + dy * dy, 1);
      const h = Math.min(Math.max(along, 0), 1);
      return Math.hypot(x - ax - h * dx, y - ay - h * dy) < broad * size;
    });
    if (!under) kept.push(x, y, flow[i + 2]!, flow[i + 3]!);
  }
  return Float32Array.from(kept);
}

export class TwoHands {
  private holding: Known | undefined;
  private other: Known | undefined;
  /** Whether the two were seen side by side: only a hand known like that can hide the one that holds for long. */
  private met = false;
  /** When the hand that holds was last found, milliseconds. */
  private foundAt = -Infinity;
  /** When, milliseconds, the hand that holds was last hidden: it takes the tracker a while to find it again after that. */
  private hiddenAt = -Infinity;
  /** Found where the hand that holds was lost, but not much like it. */
  private maybe: Known | undefined;
  private lost = false;
  /** Whether a second tracker looks for the other hand, now and then. */
  private helped = false;
  /** Until then, milliseconds, no hand holds: the thing leaves the one before it comes to another. */
  private empty = -Infinity;

  /**
   * Tells the hands of the next picture apart; `time` in milliseconds.
   * @param lost Those that were not found, but whose skin was followed.
   */
  tell(
    hands: readonly SeenHand[],
    time: number,
    beside?: HandsBeside,
    lost: readonly SeenHand[] = [],
  ): Told {
    this.helped ||= Boolean(beside);
    if (this.holding) {
      const long = time - this.foundAt > 1000 * (this.met ? HIDDEN : KNOWN);
      const hid = time - this.hiddenAt < 1000 * KNOWN;
      if (long && hid && this.met) this.empty = time + 1000 * GONE;
      if ((long && hid) || time - Math.max(this.foundAt, this.hiddenAt) > 1000 * GONE) {
        this.holding = undefined;
      }
    }
    if (time < this.empty) return { same: false, hidden: false, over: 0 };
    if (this.other && time - this.other.time > 1000 * BESIDE) this.other = undefined;
    if (!this.other) this.met = false;

    const found = hands.map((hand) => ({ hand, time }));
    for (const hand of beside?.hands ?? []) {
      if (found.every((one) => apart(one.hand, hand))) found.push({ hand, time: beside!.time });
    }
    const [first, other] = this.assign(found, time);
    const holding = first && this.believes(first) ? first : undefined;
    this.lost = !holding;
    const followed = holding ? undefined : this.likest(lost, time);
    if (holding) this.foundAt = holding.time;
    if (holding) this.holding = noted(this.holding, holding.hand, holding.time);
    else if (followed) this.holding = noted(this.holding, followed, time);
    if (other) this.other = noted(this.other, other.hand, other.time);
    else if (!this.helped || beside) this.other = undefined;
    this.met ||= Boolean(holding && other);

    const over = this.other && this.holding ? lyingOver(this.other.hand, this.holding.hand) : 0;
    const hidden = !holding && over > 0;
    if (hidden) this.hiddenAt = time;
    const same = !other && this.helped && !beside;
    return { holding: holding?.hand, followed, other, same, hidden, over };
  }

  /** The one of these that is the hand that holds. */
  private likest(hands: readonly SeenHand[], time: number): SeenHand | undefined {
    const like = (hand: SeenHand) => unlike(this.holding, hand, time);
    const first = [...hands].sort((a, b) => like(a) - like(b))[0];
    return first && like(first) < STRANGE ? first : undefined;
  }

  private believes({ hand, time }: Found): boolean {
    const strange = this.lost && this.holding && unlike(this.holding, hand, time) > DOUBTED;
    const again = this.maybe && unlike(this.maybe, hand, time) < DOUBTED;
    this.maybe = strange && !again ? noted(undefined, hand, time) : undefined;
    return !this.maybe;
  }

  /** The hand that holds and the other one among those found. */
  private assign(found: Found[], time: number): (Found | undefined)[] {
    const known = this.holding && time - this.foundAt < 1000 * KNOWN;
    const like = (one: Found) => unlike(this.holding, one.hand, time);
    const first = [...found].sort((a, b) =>
      this.holding ? like(a) - like(b) : sizeOf(b.hand) - sizeOf(a.hand),
    )[0];
    if (!first) return [undefined];
    const second = found.find((one) => one !== first && apart(one.hand, first.hand));
    if (!this.holding) return [first, second];
    if (second) {
      // each hand is the one it is most like, the two of them taken together
      const straight = like(first) + unlike(this.other, second.hand, time);
      const crossed = like(second) + unlike(this.other, first.hand, time);
      const [one, two] = straight <= crossed ? [first, second] : [second, first];
      return this.other && known && like(one) > STRANGE ? [undefined, two] : [one, two];
    }
    // only one is seen: the hand that holds, or the other one in front of it
    const strange = like(first);
    if (this.other && unlike(this.other, first.hand, time) < strange) return [undefined, first];
    const same = first.hand.right === this.holding.hand.right && first.hand.score > SURE;
    return known && !same && strange > STRANGE + OTHER_SIDE ? [undefined, first] : [first];
  }
}
