import { Vector3 } from "three";

import { FINGERS, THICKNESS, THUMB } from "./hand";
import { inverse } from "./motion";
import { smooth } from "./upright";

import type { Body } from "./grip";
import type { HandPose } from "./pose";

/**
 * Where a round thing lies in the fingers, once it is settled how it stands (see upright.ts): the place its axis passes,
 * looked for so that its wall touches the pads of the fingers and the thumb.
 *
 * A camera sees the sides of the fingers to a millimetre or two and their depth to a centimetre, so each finger is believed
 * across the line of sight and doubted along it. As the hand turns, other fingers show their sides: what was learned from
 * one side is kept, in the palm's own axes, while the hand is seen from the next.
 */

type Round = Extract<Body, { kind: "round" }>;
type Seen = Pick<HandPose, "local" | "scale" | "palm">;

/** Where the hand touches: a point, or a place between two points, and how much it counts. */
const PADS: readonly (readonly [number, number, number, number])[] = [
  ...FINGERS.flatMap(([a, b, c, d], i) => {
    const much = [1, 1, 0.9, 0.7][i]!;
    return [
      [a, b, 0.6, 0.4 * much],
      [b, b, 0, 0.7 * much],
      [b, c, 0.5, 0.9 * much],
      [c, c, 0, 0.9 * much],
      [c, d, 0.6, much],
      [d, d, 0, 0.8 * much],
    ] as const;
  }),
  // one thumb holds against four fingers
  [THUMB[1], THUMB[1], 0, 1.6],
  [THUMB[1], THUMB[2], 0.5, 2.4],
  [THUMB[2], THUMB[2], 0, 2.6],
  [THUMB[2], THUMB[3], 0.6, 2.6],
  [THUMB[3], THUMB[3], 0, 2],
];
/** The pads give way a little, and the point of the tracker lies nearer to the pad than to the nail. */
const PAD = 0.86;
/** One sigma of a finger's side across the line of sight and of its depth along it, millimetres. */
const ASIDE = 3.5;
const DEEP = 13;
/** What lies behind other fingers is only guessed at by the tracker. */
const GUESSED = 14;
/** In sigmas: a finger further off than this does not hold the thing, one deeper in it than this pushes no harder. */
const LOOSE = 2.2;
const PUSHED = 2;
/** The errors of one picture are those of the next, so a picture counts for less than it says. */
const ALIKE = 8;
/** One sigma of where the axis usually passes and of how high up the hand is, how fast that changes by itself, millimetres. */
const USUAL = 9.5;
const HEIGHT = 4;
const FIRST = 24;
const DRIFT = 2.5;
const STEP = 0.5;
/** The hand closes a little under the middle of the height, and from above this far under the rim. */
const MIDDLE = 0.47;
const UNDER_RIM = 38;
/** From here on, as the sine of the angle, the palm lies over or under the thing instead of beside it. */
const OVER = { from: 0.45, to: 0.8 } as const;

/** A finger that lies in the thing pushes for as long as it does; one that is off pulls only while it is near. */
const push = (r: number) =>
  -r > PUSHED ? -Math.sqrt(2 * PUSHED * -r - PUSHED ** 2) : r < 0 ? r : pull(r);
const pull = (r: number) => LOOSE * Math.sqrt(Math.log(1 + (r / LOOSE) ** 2));
/** A thumb far from the wall, on either side of it, is not holding the thing: it is stretched out, or lies on the fingers. */
const thumbs = (r: number) => Math.sign(r) * LOOSE * Math.sqrt(1 - Math.exp(-((r / LOOSE) ** 2)));
/** The palm is a wall: its bones are known in its own axes, wherever the camera is. One sigma, millimetres. */
const PALM_WALL = 3;

const mean = (points: readonly Vector3[], of: readonly number[]) =>
  of.reduce((sum, i) => sum.addScaledVector(points[i]!, 1 / of.length), new Vector3());
const PALM = [0, 5, 9, 13, 17] as const;
const TIPS = [8, 12, 16, 20] as const;

export class RoundGrip {
  /** Where the axis passes, in the palm's axes, and how sure that is. */
  private hub: Vector3 | undefined;
  private sure = new Float64Array(9);
  /** The fingers as they were, to know how much they have moved in the palm; and which way was up. */
  private before: Vector3[] = [];
  private stood = new Vector3();
  /** How far the fingers are from the wall, millimetres, for measuring. */
  gap = 0;

  forget() {
    this.hub = undefined;
  }

  /** @param up The thing's axis in the palm's axes. */
  step(hand: Seen, body: Round, up: Vector3, dt: number): { hub: Vector3; high: number } {
    const { local, scale } = hand;
    const high = body.height * MIDDLE;
    const slope = (body.top - body.bottom) / body.height;
    const usual = this.usual(local, scale, body, up);
    const rows = this.rowsOf(hand, body, high, slope, usual, up);

    const known = this.hub;
    const prior = new Float64Array(9);
    if (known) {
      const moved = local.reduce((sum, p, i) => sum + p.distanceTo(this.before[i]!), 0) / 21;
      const tipped = up.distanceTo(this.stood) * body.top;
      const doubt = inverse(this.sure);
      const loose = DRIFT * Math.sqrt(dt) + 0.6 * moved + 0.5 * tipped;
      if (doubt) for (let k = 0; k < 3; k++) doubt[4 * k]! += loose ** 2;
      prior.set((doubt && inverse(doubt)) ?? prior);
    } else for (let k = 0; k < 3; k++) prior[4 * k] = 1 / FIRST ** 2;
    this.before = local.map((p) => p.clone());
    this.stood.copy(up);

    const between = mean(local, [6, 7, 8, 10, 11, 12, 14, 15, 16])
      .add(mean(local, [2, 3, 4]))
      .divideScalar(2);
    const at = known ?? usual;
    const best = (known ? [known] : [usual, between])
      .map((from) => settle(rows, from, at, prior))
      .reduce((a, b) => (b.cost < a.cost ? b : a));
    this.hub = best.x;
    this.sure = best.sure;
    this.gap = best.off;
    return { hub: best.x.clone(), high };
  }

  /**
   * Before any finger is looked at: in the corner between the palm and the first bones of the fingers; with the palm over or
   * under the thing, in the middle of the fingers.
   */
  private usual(local: readonly Vector3[], scale: number, body: Round, up: Vector3): Vector3 {
    const reach = body.bottom + (body.top - body.bottom) * MIDDLE;
    const bend = FINGERS.reduce((sum, [a, b], i) => {
      const along = local[b]!.clone().sub(local[a]!);
      return sum + Math.atan2(along.z, along.y) * [0.35, 0.35, 0.2, 0.1][i]!;
    }, 0);
    const deep = reach + 12 * scale;
    const back = deep * Math.tan(Math.min(Math.max(bend, 0), 1.5) / 2);
    const corner = new Vector3(0, 6 * scale - back, deep + 2 * scale);
    const caged = mean(local, [7, 11, 15, 19])
      .add(mean(local, [3, 4]))
      .divideScalar(2);
    corner.lerp(caged, smooth(Math.abs(up.z), OVER.from, OVER.to));

    // how high on the hand: its middle, or so far down from the palm that the fingers reach round it
    const palm = mean(local, PALM).dot(up);
    const high = body.height * MIDDLE;
    let level = mean(local, [...FINGERS.flat()]).dot(up);
    const hangs =
      Math.min(mean(local, TIPS).dot(up) + UNDER_RIM * scale, palm - 14 * scale) -
      body.height +
      high;
    level += (hangs - level) * smooth(-up.z, OVER.from, OVER.to);
    level += (palm + 13 * scale + high - level) * smooth(up.z, OVER.from, OVER.to);
    return corner.addScaledVector(up, level - corner.dot(up));
  }

  /** What each part of the hand says of a place for the axis, in sigmas. */
  private rowsOf(
    { local, scale, palm }: Seen,
    body: Round,
    high: number,
    slope: number,
    usual: Vector3,
    up: Vector3,
  ) {
    const eye = palm.position.clone().negate().applyQuaternion(palm.turn.clone().invert());
    const sightAt = (p: Vector3) => p.clone().sub(eye).normalize();
    const reach = body.bottom + slope * high;
    const flat = Math.cos(Math.atan(slope));
    // a finger behind another cannot be seen, and is nearer to where it would usually be than to where it is said to be
    const screens = [...FINGERS.map((chain) => [...chain]), [0, 5], [0, 9], [0, 13], [0, 17]];
    const hidden = (p: Vector3, own: number) =>
      screens.some((chain, k) => k !== own && isBehind(p, chain, local, scale, eye));
    const pads = PADS.map(([a, b, t, weight]) => {
      const at = local[a]!.clone().lerp(local[b]!, t);
      const thick = (THICKNESS[a]! * (1 - t) + THICKNESS[b]! * t) * scale;
      const finger = FINGERS.findIndex((chain) => (chain as readonly number[]).includes(b));
      const aside = hidden(at, finger) ? GUESSED : ASIDE;
      return { at, thick, weight, aside, sight: sightAt(at), shape: finger < 0 ? thumbs : push };
    });
    const beside = 1 - smooth(Math.abs(up.z), OVER.from, OVER.to);
    const knuckles = [5, 9, 13, 17].map((i) => ({
      at: local[i]!,
      thick: THICKNESS[i]! * scale,
      sight: sightAt(local[i]!),
    }));
    const bones = FINGERS.flatMap(([a, b, c, d]) =>
      [
        [a, b],
        [b, c],
        [c, d],
      ].map(([from, to]) => {
        const along = local[to!]!.clone().sub(local[from!]!);
        return { at: local[to!]!, inside: new Vector3(1, 0, 0).cross(along).normalize() };
      }),
    );
    const off = new Vector3();
    const deep = new Vector3(0, 1, 0).cross(up).normalize();
    const across = [deep, up.clone().cross(deep)];
    /** How far a place is from the wall, one sigma of that, and whether there is a wall at its height at all. */
    const wall = (at: Vector3, sight: Vector3, hub: Vector3, aside = ASIDE) => {
      off.copy(at).sub(hub);
      const h = off.dot(up);
      off.addScaledVector(up, -h);
      const away = off.length();
      const along = off.dot(sight) / Math.max(away, 1e-6);
      const there = smooth(Math.min(h + high, body.height - h - high), -8, 2);
      return [(away - (reach + slope * h)) * flat, Math.hypot(aside, DEEP * along), there] as const;
    };
    return (hub: Vector3, out: number[], sigmas?: number[]) => {
      let n = 0;
      const put = (value: number, sigma: number, shape: (r: number) => number, weight = 1) => {
        // a sigma is that of the place one starts from: no step may be liked for making things vaguer
        const fixed = sigmas ? (sigmas[n] ??= sigma) : sigma;
        out[n++] = Math.sqrt(weight) * shape(value / fixed);
      };
      for (const { at, thick, weight, aside, sight, shape } of pads) {
        const [gap, sigma, there] = wall(at, sight, hub, aside);
        put(gap - thick * PAD, sigma, shape, weight * there);
      }
      for (const { at, thick, sight } of knuckles) {
        const [gap, sigma, there] = wall(at, sight, hub);
        const over = gap - thick * 0.95;
        if (over < 0) put(over, PALM_WALL, (r) => r, beside);
        else put(over, 3 * sigma, push, beside * there);
      }
      for (const { at, inside } of bones) {
        off.copy(hub).sub(at);
        off.addScaledVector(up, -off.dot(up));
        put(Math.min(0, off.dot(inside) - reach * 0.6), 5, (r) => r, beside);
      }
      off.copy(hub).sub(usual);
      const level = off.dot(up);
      put(level, HEIGHT / Math.sqrt(ALIKE), (r) => r);
      for (const way of across) put(off.dot(way), USUAL, (r) => r);
      out.length = n;
      return n;
    };
  }
}

/** Whether a place lies behind these bones as seen from `eye`. */
function isBehind(
  p: Vector3,
  chain: readonly number[],
  local: readonly Vector3[],
  scale: number,
  eye: Vector3,
): boolean {
  const sight = p.clone().sub(eye);
  const far = sight.length();
  sight.divideScalar(far);
  return chain.slice(1).some((b, k) => {
    const [from, to] = [local[chain[k]!]!, local[b]!];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const at = from.clone().lerp(to, t).sub(eye);
      const deep = at.dot(sight);
      const r = THICKNESS[b]! * scale;
      if (deep < far - r && at.addScaledVector(sight, -deep).length() < r * 1.1) return true;
    }
    return false;
  });
}

type Rows = ReturnType<RoundGrip["rowsOf"]>;

/** Levenberg and Marquardt over the three numbers of a place, held to `at` by what is known already. */
function settle(rows: Rows, from: Vector3, at: Vector3, prior: Float64Array) {
  let x = from.clone();
  let sigmas: number[] = [];
  let best: number[] = [];
  rows(x, best, sigmas);
  const held = (v: Vector3) => {
    const d = v.clone().sub(at).toArray();
    let sum = 0;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) sum += d[i]! * prior[3 * i + j]! * d[j]!;
    return sum;
  };
  const costOf = (r: readonly number[], v: Vector3) =>
    r.reduce((sum, one) => sum + one * one, 0) / ALIKE + held(v);
  let sure = prior.slice();
  let damp = 0.01;
  for (let round = 0; round < 14; round++) {
    const slopes = [0, 1, 2].map((k) => {
      const moved = x.clone();
      moved.setComponent(k, x.getComponent(k) + STEP);
      const r: number[] = [];
      rows(moved, r, sigmas);
      return r.map((v, i) => (v - best[i]!) / STEP);
    });
    sure = prior.slice();
    const down = [0, 0, 0];
    slopes.forEach((p, i) => {
      slopes.forEach(
        (q, j) => (sure[3 * i + j]! += p.reduce((s, v, n) => s + v * q[n]!, 0) / ALIKE),
      );
      down[i] = -p.reduce((s, v, n) => s + v * best[n]!, 0) / ALIKE;
      for (let j = 0; j < 3; j++)
        down[i]! -= prior[3 * i + j]! * (x.getComponent(j) - at.getComponent(j));
    });
    const over = inverse(sure.map((v, i) => (i % 4 ? v : v * (1 + damp))));
    if (!over) break;
    const tried = x.clone();
    for (let i = 0; i < 3; i++)
      tried.setComponent(
        i,
        down.reduce((s, d, j) => s + over[3 * i + j]! * d, x.getComponent(i)),
      );
    const then: number[] = [];
    rows(tried, then, sigmas);
    if (costOf(then, tried) < costOf(best, x)) {
      const step = tried.distanceTo(x);
      x = tried;
      sigmas = [];
      best = [];
      rows(x, best, sigmas);
      damp = Math.max(damp / 5, 1e-4);
      if (step < 0.05) break;
    } else {
      damp *= 8;
      if (damp > 1e5) break;
    }
  }
  // the pads come first: how far they are off, for measuring
  const off = PADS.reduce((sum, _, i) => sum + Math.abs(best[i]!) * sigmas[i]!, 0) / PADS.length;
  return { x, sure, cost: costOf(best, x), off };
}
