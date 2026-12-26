import { Matrix4, Quaternion, Vector3 } from "three";

import {
  ADULT_LENGTH,
  FINGERS,
  JOINTS,
  lengthOf,
  THUMB,
  WRIST,
  fromPicture,
  type Lens,
  type SeenHand,
} from "./hand";
import { turnBetween } from "./steady";

/**
 * Where a hand is and how it is turned, from one picture of it.
 *
 * The tracker answers two things: where each point lies in the picture, which is good to a pixel or two, and a shape of the
 * hand in space, which near the camera does not even agree with its own points. So the pixels are taken at their word: each
 * point lies somewhere on its pixel's line of sight, and what is looked for is how far along it. The hand's bones settle
 * that, for they do not change their length; the shape in space only says which of two bends is meant.
 */

/** The palm's own axes: x across (towards the forefinger of a right-shaped hand), y towards the fingers, z out of the palm. */
export type Palm = { position: Vector3; turn: Quaternion };

export type HandPose = {
  right: boolean;
  /** The hand's size against an adult's of `ADULT_LENGTH`. */
  scale: number;
  /** The middle of the four knuckles, and the palm's axes. */
  palm: Palm;
  /** The points in space, each on the line of sight of its own pixel. */
  points: Vector3[];
  /** The same points in the palm's axes. */
  local: Vector3[];
  /** How far the bones found miss their known lengths, as a share of the hand's length. */
  miss: number;
  /**
   * One sigma of how far away the hand is, millimetres. A palm seen flat shows its size; one seen from its edge hardly does,
   * for then most of its bones run towards the viewer.
   */
  unsure: number;
};

/** The points that hold still against each other: wrist, thumb's root and the four knuckles. */
const PALM = [0, 1, 5, 9, 13, 17] as const;

/**
 * An adult's palm in its own axes and the lengths of the fingers, as shares of the hand's length. Measured on a scan of an
 * open hand; the wrist lies where the tracker puts it, a little lower than the joint.
 */
const USUAL_PALM: Readonly<Record<number, readonly [number, number, number]>> = {
  0: [0, -0.5, 0],
  1: [0.145, -0.33, 0.085],
  5: [0.166, 0.01, 0.01],
  9: [0.053, 0.03, -0.018],
  13: [-0.057, 0.004, -0.012],
  17: [-0.162, -0.044, 0.02],
};
const USUAL_BONES: Readonly<Record<number, number>> = {
  2: 0.19, 3: 0.17, 4: 0.13,
  6: 0.23, 7: 0.13, 8: 0.105,
  10: 0.25, 11: 0.147, 12: 0.105,
  14: 0.228, 15: 0.142, 16: 0.105,
  18: 0.185, 19: 0.107, 20: 0.095,
}; // prettier-ignore

/** The point each point hangs on. */
export const PARENT: readonly number[] = [
  -1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19,
];

/** A length between two points that does not change, as a share of the hand's length. */
type Tie = { a: number; b: number; usual: number; share: number; stiff: number };

function usualTies(): Tie[] {
  const ties: Tie[] = [];
  PALM.forEach((a, i) => {
    for (const b of PALM.slice(i + 1)) {
      const usual = new Vector3(...USUAL_PALM[a]!).distanceTo(new Vector3(...USUAL_PALM[b]!));
      // the thumb's root moves against the palm
      ties.push({ a, b, usual, share: usual, stiff: a === 1 || b === 1 ? 0.6 : 1 });
    }
  });
  for (const [i, usual] of Object.entries(USUAL_BONES)) {
    ties.push({ a: PARENT[Number(i)]!, b: Number(i), usual, share: usual, stiff: 0.8 });
  }
  return ties;
}

/** How fast the learned lengths follow, seconds, and how far they may stray from the usual ones. */
const LEARNING = 4;
const STRAY = 0.2;
/** One sigma of a length, and of a depth the tracker's shape claims, as shares of the hand's length. */
const LENGTH_ERROR = 0.018;
const CLAIM_ERROR = 0.09;
const ROUNDS = 9;
/** What it costs a hand held out flat to look down: such a hand is mostly there to bear something. */
const LOOKS_DOWN = 30;
/**
 * A picture tells what lies nearer from what lies further only by a little. So near and far may change places against what
 * the tracker claims; but that costs, and so does a hand that turned over within one picture or a finger bent backwards.
 */
const CONTRARY = 14;
const TURNED_OVER = 36;
const TURN_FREE = 0.7;
const BACKWARDS = 20;
/** For this long, seconds, a hand may be held to be the way it was while the picture speaks for the other. */
const STUBBORN = 0.45;

const at = (flat: Float32Array, i: number, into = new Vector3()) =>
  into.set(flat[3 * i]!, flat[3 * i + 1]!, flat[3 * i + 2]!);

/** The palm's axes from its points. */
export function axesOf(points: readonly Vector3[], right: boolean): Quaternion {
  const knuckles = points[5]!.clone().add(points[9]!).add(points[13]!).add(points[17]!);
  const along = knuckles.multiplyScalar(0.25).sub(points[WRIST]!).normalize();
  const across = points[5]!
    .clone()
    .sub(points[17]!)
    .multiplyScalar(right ? 1 : -1);
  const out = across.cross(along).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(along.clone().cross(out), along, out),
  );
}

/** Solves a symmetric positive system in place (Cholesky); answers false where there is no solution. */
function solve(a: Float64Array, b: Float64Array, n: number): boolean {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = a[i * n + j]!;
      for (let k = 0; k < j; k++) sum -= a[i * n + k]! * a[j * n + k]!;
      if (i === j) {
        if (sum <= 1e-12) return false;
        a[i * n + i] = Math.sqrt(sum);
      } else a[i * n + j] = sum / a[j * n + j]!;
    }
  }
  for (let i = 0; i < n; i++) {
    let sum = b[i]!;
    for (let k = 0; k < i; k++) sum -= a[i * n + k]! * b[k]!;
    b[i] = sum / a[i * n + i]!;
  }
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i]!;
    for (let k = i + 1; k < n; k++) sum -= a[k * n + i]! * b[k]!;
    b[i] = sum / a[i * n + i]!;
  }
  return true;
}

type Last = { depths: Float64Array; right: boolean; turn: Quaternion; flipped: boolean };

export class HandPoser {
  private ties = usualTies();
  /** The depths found last, with the side of the hand they were found for. */
  private last: Last | undefined;
  /** For how long the picture has spoken against what was held to be so. */
  private against = 0;

  /** The lengths as learned so far: pairs of points and shares of the hand's length. */
  get lengths() {
    return this.ties.map(({ a, b, share }) => [a, b, share] as const);
  }

  /** The hand is gone; the next one may be somewhere else, but its bones are kept. */
  lose() {
    this.last = undefined;
    this.against = 0;
  }

  /**
   * @param size The person's hand against an adult's.
   * @param dt Seconds since the last picture, for the learning.
   * @param open The hand is held out flat. Seen from its edge it looks the same with the palm up and down, and the tracker
   *   takes the one for the other.
   * @param free Nothing speaks for how the hand was just now.
   */
  pose(seen: SeenHand, lens: Lens, size: number, dt: number, open = false, free = false): HandPose {
    const mm = ADULT_LENGTH * size;
    const rays = Array.from({ length: JOINTS }, (_, i) =>
      fromPicture(seen.points[2 * i]!, seen.points[2 * i + 1]!, 1, lens),
    );
    if (free) this.lose();
    const { depths, miss, unsure, turn, flipped } = this.search(rays, seen, mm, open, dt);
    this.last = { depths, right: seen.right, turn, flipped };
    const points = rays.map((ray, i) => ray.multiplyScalar(depths[i]!));
    if (dt > 0 && seen.score > 0.8 && miss < 0.05) this.learn(points, mm, Math.min(dt, 0.1));

    const position = points[5]!.clone().add(points[9]!).add(points[13]!).add(points[17]!);
    position.multiplyScalar(0.25);
    const back = turn.clone().invert();
    const local = points.map((p) => p.clone().sub(position).applyQuaternion(back));
    return {
      right: seen.right,
      scale: size,
      palm: { position, turn },
      points,
      local,
      miss,
      unsure,
    };
  }

  /** Looks for the depth of each point, from the tracker's claim and from where the points were just now. */
  private search(
    rays: readonly Vector3[],
    seen: SeenHand,
    mm: number,
    open: boolean,
    dt: number,
  ): Last & { miss: number; unsure: number } {
    // the tracker only ever sees a cut-out with the hand in its middle and takes it to be straight ahead: turned back here
    const aside = new Quaternion().setFromUnitVectors(
      new Vector3(0, 0, -1),
      PALM.reduce((sum, i) => sum.add(rays[i]!), new Vector3()).normalize(),
    );
    const shape = Array.from({ length: JOINTS }, (_, i) =>
      at(seen.shape, i).applyQuaternion(aside),
    );
    const grow =
      mm / 1000 / Math.max(lengthOf(shape.map((p) => p.clone().multiplyScalar(1000))) / 1000, 0.05);
    // how deep the tracker says each point lies against the hand's middle, millimetres away from the viewer
    const claim = shape.map((p) => -p.z * 1000 * grow);
    const last = this.last?.right === seen.right ? this.last : undefined;

    const found = [false, true].flatMap((flipped) => {
      const way = flipped ? claim.map((deep) => -deep) : claim;
      const starts = [this.guess(rays, way, mm)];
      if (last?.flipped === flipped) starts.push(last.depths.slice());
      return starts.map((depths) => {
        const { cost, miss, unsure } = this.settle(rays, depths, way, mm);
        const { turn, wrong } = this.anatomy(rays, depths, seen.right, mm);
        const up = new Vector3(0, 0, 1).applyQuaternion(turn).y;
        const down = Math.min(Math.max(0.15 - up, 0) / 0.3, 1);
        const against = open ? LOOKS_DOWN * down : flipped ? CONTRARY : 0;
        const over = last
          ? Math.min((turnBetween(last.turn, turn).length() / TURN_FREE) ** 2, 1)
          : 0;
        return { depths, miss, unsure, turn, flipped, own: cost + wrong + against, over };
      });
    });
    type Found = (typeof found)[number];
    const least = (of: (one: Found) => number) => found.reduce((a, b) => (of(b) < of(a) ? b : a));
    const now = least((one) => one.own);
    let best = least((one) => one.own + one.over * TURNED_OVER);
    this.against = best.over < now.over && best.own > now.own ? this.against + dt : 0;
    if (this.against > STUBBORN) {
      this.against = 0;
      best = now;
    }
    return { ...best, right: seen.right };
  }

  /** The palm's axes for these depths, and what speaks against them: fingers do not bend backwards. */
  private anatomy(rays: readonly Vector3[], depths: Float64Array, right: boolean, mm: number) {
    const points = rays.map((ray, i) => ray.clone().multiplyScalar(depths[i]!));
    const turn = axesOf(points, right);
    const out = new Vector3(0, 0, 1).applyQuaternion(turn);
    let wrong = 0;
    for (const [root, , , tip] of FINGERS) {
      const bent = points[tip!]!.clone().sub(points[root!]!).dot(out) / mm;
      wrong += Math.min(Math.max(0, -0.05 - bent) / 0.08, 1) * BACKWARDS;
    }
    return { turn, wrong: wrong / FINGERS.length };
  }

  /** One distance for the whole hand, by how large its palm looks, and the tracker's depths round it. */
  private guess(rays: readonly Vector3[], claim: readonly number[], mm: number): Float64Array {
    let [seen, known] = [0, 0];
    for (const { a, b, share } of this.ties) {
      const deep = (claim[a]! - claim[b]!) / mm;
      const flat = Math.sqrt(Math.max(share * share - deep * deep, 0.05 * share * share));
      seen += Math.hypot(rays[a]!.x - rays[b]!.x, rays[a]!.y - rays[b]!.y);
      known += flat * mm;
    }
    const middle = known / Math.max(seen, 1e-6);
    return Float64Array.from(claim, (deep) => Math.max(middle + deep, 60));
  }

  /** Gauss-Newton over the 21 depths: the ties keep their length, the depths stay near what the tracker claims. */
  private settle(
    rays: readonly Vector3[],
    depths: Float64Array,
    claim: readonly number[],
    mm: number,
  ) {
    const n = JOINTS;
    const a = new Float64Array(n * n);
    const b = new Float64Array(n);
    /** How firmly each depth is fixed, before `a` is used up in solving. */
    const firm = new Float64Array(n * n);
    const between = new Vector3();
    let cost = 0;
    let miss = 0;
    for (let round = 0; round <= ROUNDS; round++) {
      a.fill(0);
      b.fill(0);
      cost = 0;
      miss = 0;
      const add = (i: number, j: number, ji: number, jj: number, r: number, w: number) => {
        a[i * n + i]! += w * ji * ji;
        a[j * n + j]! += w * jj * jj;
        const [low, high] = i > j ? [i, j] : [j, i];
        a[low * n + high]! += w * ji * jj;
        b[i]! -= w * ji * r;
        b[j]! -= w * jj * r;
        cost += w * r * r;
      };
      for (const tie of this.ties) {
        const [i, j] = [tie.a, tie.b];
        between.copy(rays[i]!).multiplyScalar(depths[i]!).addScaledVector(rays[j]!, -depths[j]!);
        const long = Math.max(between.length(), 1e-6);
        const r = long / mm - tie.share;
        miss += Math.abs(r) / this.ties.length;
        const off = Math.abs(r * tie.stiff) / LENGTH_ERROR;
        // a point the tracker only guessed at must not bend the whole hand
        const w = ((off < 2.5 ? 1 : 2.5 / off) * tie.stiff ** 2) / LENGTH_ERROR ** 2;
        add(i, j, between.dot(rays[i]!) / long / mm, -between.dot(rays[j]!) / long / mm, r, w);
      }
      for (let i = 1; i < n; i++) {
        const j = PARENT[i]!;
        const r = (depths[i]! - depths[j]! - (claim[i]! - claim[j]!)) / mm;
        const off = Math.abs(r) / CLAIM_ERROR;
        add(i, j, 1 / mm, -1 / mm, r, (off < 1 ? 1 : 1 / off) / CLAIM_ERROR ** 2);
      }
      for (let i = 0; i < n; i++) a[i * n + i]! += 1e-4 / (mm * mm);
      firm.set(a);
      if (round === ROUNDS || !solve(a, b, n)) break;
      let step = 0;
      for (let i = 0; i < n; i++) step = Math.max(step, Math.abs(b[i]!));
      const share = Math.min(1, (0.35 * mm) / Math.max(step, 1e-9));
      for (let i = 0; i < n; i++) depths[i] = Math.max(depths[i]! + share * b[i]!, 60);
      if (step < 0.02) break;
    }
    // what the lengths and the claims leave open of the middle of all depths
    const ones = new Float64Array(n).fill(1);
    const unsure = solve(firm, ones, n) ? Math.sqrt(ones.reduce((sum, v) => sum + v, 0)) / n : mm;
    return { cost, miss, unsure };
  }

  /** The bones drift towards the lengths that were found; the whole keeps its size. */
  private learn(points: readonly Vector3[], mm: number, dt: number) {
    const rate = 1 - Math.exp(-dt / LEARNING);
    for (const tie of this.ties) {
      const now = points[tie.a]!.distanceTo(points[tie.b]!) / mm;
      const kept = Math.min(Math.max(now, tie.usual * (1 - STRAY)), tie.usual * (1 + STRAY));
      tie.share += (kept - tie.share) * rate;
    }
    const share = (b: number) => this.ties.find((tie) => tie.b === b && tie.a === PARENT[b])!.share;
    const usual = USUAL_BONES[10]! + USUAL_BONES[11]! + USUAL_BONES[12]!;
    const palm = this.ties.find((tie) => tie.a === 0 && tie.b === 9)!;
    const grown = (palm.share + share(10) + share(11) + share(12)) / (palm.usual + usual);
    for (const tie of this.ties) tie.share /= grown;
  }
}

/** The chains of the hand from its root to the tip, thumb first. */
export const CHAINS = [THUMB, ...FINGERS] as const;
