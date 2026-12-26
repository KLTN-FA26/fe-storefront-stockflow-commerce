import { Matrix4, Quaternion, Vector3 } from "three";

import { FINGERS, ROWS, THICKNESS, WRIST } from "./hand";
import { smooth } from "./upright";

import type { HandPose } from "./pose";

/**
 * Where a thing sits on the hand that carries it. How it stands is settled before (see upright.ts); here it is put down on
 * what stands highest of the hand under it: the open palm, or the thumb and forefinger of a closed one.
 */

/** The outside of a thing, millimetres. */
export type Body =
  | { kind: "round"; bottom: number; top: number; height: number }
  | { kind: "square"; width: number; depth: number; height: number };

/**
 * How a hand has a thing: the place in the palm's own axes (see pose.ts) where the thing's axis passes `high` millimetres
 * over its foot, and the thing's turn in the same axes. The thing itself stands on y = 0 with its front to +z.
 */
export type Grip = { hub: Vector3; high: number; turn: Quaternion };

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** The turn that stands a thing up along `up` with its front as near to `front` as it can be. */
export function standing(up: Readonly<Vector3>, front: Vector3): Quaternion {
  const y = up.clone().normalize();
  const z = front.clone().addScaledVector(y, -front.dot(y));
  if (z.lengthSq() < 1e-6) z.copy(Math.abs(y.x) < 0.9 ? X : Y).cross(y);
  z.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
}

/** Where a gripped or carried thing is in space. */
export function placed(palm: HandPose["palm"], { hub, high, turn }: Grip) {
  const own = palm.turn.clone().multiply(turn);
  return {
    position: hub
      .clone()
      .applyQuaternion(palm.turn)
      .add(palm.position)
      .addScaledVector(Y.clone().applyQuaternion(own), -high),
    turn: own,
  };
}

/**
 * The balls of the hand's heel stand highest of an open palm, and the tracker has no points for them: each lies between
 * points of it, and so much of the flesh is over it, millimetres. Measured on the upper outline of upturned hands.
 */
const BALLS = [
  { between: { 1: 0.55, 2: 0.25, 9: 0.2 }, over: 11 },
  { between: { 0: 0.45, 17: 0.55 }, over: 16 },
  { between: { 0: 0.8, 17: 0.2 }, over: 14 },
] as const;
/** So much flesh is over the wrist of an upturned hand: its point lies near the skin on that side. */
const WRIST_OVER = 9;
/** The tracker often has one finger wrong: on an open hand none counts for more than this much over the middle ones, millimetres. */
const ASTRAY = 7;
const THUMBS: readonly number[] = [1, 2, 3, 4];
/** Over how many millimetres of height the hand's highest places share the load: flesh gives way, and depths are guessed. */
const SHARED = 5;
/** The same for finding the middle of what stands highest of a closed hand. */
const CROWN = 11;

type Carrying = Pick<HandPose, "points" | "palm" | "scale">;

/** The middle of some numbers in order, of an even count the mean of the middle two. */
function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2;
}

/** The heights of a hand's points, with no finger much higher than the others are at the same joint. */
export function tamed(heights: readonly number[], scale: number): number[] {
  const all = [...heights];
  for (const row of ROWS) {
    const most = middleOf(row.map((i) => heights[i]!)) + ASTRAY * scale;
    for (const i of row) all[i] = Math.min(all[i]!, most);
  }
  return all;
}

/** What may carry a thing that stands along `up`: places of the hand, how high each stands, and how much it counts. */
function topsOf({ points, palm, scale }: Carrying, up: Vector3) {
  const out = Z.clone().applyQuaternion(palm.turn);
  // 1 where the thing stands on the palm, 0 where it stands on the edge of a hand that is closed or held upright
  const open = smooth(out.dot(up), 0.35, 0.7);
  const highs = points.map((p, i) => {
    const over =
      i === WRIST ? THICKNESS[i]! * 0.9 * (1 - open) + WRIST_OVER * open : THICKNESS[i]! * 0.9;
    return p.dot(up) + over * scale;
  });
  tamed(highs, scale).forEach((most, i) => {
    highs[i] = highs[i]! + open * (most - highs[i]!);
  });
  const rest = Math.max(...highs.filter((_, i) => !THUMBS.includes(i)));
  const tops = points.map((p, i) => ({
    p,
    high: highs[i]!,
    // a thumb stands beside what lies on the palm, and nothing stands on a thumb that is stretched up
    share: THUMBS.includes(i)
      ? (1 - open) * (1 - smooth(highs[i]! - rest, 6 * scale, 20 * scale))
      : 1,
  }));
  for (const { between, over } of BALLS) {
    const p = out.clone().multiplyScalar(over * scale);
    for (const [i, share] of Object.entries(between)) p.addScaledVector(points[+i]!, share);
    tops.push({ p, high: p.dot(up), share: open });
  }
  return { tops, open };
}

const upOf = (turn: Quaternion) => Y.clone().applyQuaternion(turn);

/** So much less counts how the knuckles slope when they lie one behind the other. */
const HIDDEN = 0.7;
/** Fingers whose ends stand this far over their roots, millimetres, are bent up round a thing, and the bed they make is not flat. */
const HOLLOW = { from: 14, to: 34 } as const;

/**
 * Straight up from the bed that an upturned hand makes for what lies on it, and how flat it is, 0 to 1: along the hand from
 * the balls of its heel to where the fingers bend, across it along the knuckles. The bones alone tell it wrong: the heel is
 * thicker than the fingers, and those hang a little from an empty hand.
 */
export function bedOf(hand: Carrying): { out: Vector3; flat: number } {
  const { points, palm, scale } = hand;
  const { tops } = topsOf(hand, Y);
  const level = Y.clone().applyQuaternion(palm.turn).setY(0);
  if (level.lengthSq() < 1e-4) return { out: Y.clone(), flat: 0 };
  level.normalize();
  const side = new Vector3().crossVectors(level, Y);
  const place = (row: readonly number[]) => ({
    far: middleOf(row.map((i) => points[i]!.dot(level))),
    high: middleOf(row.map((i) => tops[i]!.high)),
  });
  const [knuckles, bends, , ends] = ROWS.map(place);
  const balls = tops.slice(points.length);
  const mean = (of: (p: Vector3) => number) =>
    balls.reduce((sum, { p }) => sum + of(p), 0) / balls.length;
  const heel = { far: mean((p) => p.dot(level)), high: mean((p) => p.y) };
  const along = Math.atan2(bends!.high - heel.high, Math.max(bends!.far - heel.far, 30 * scale));
  const [first, last] = [points[FINGERS[0][0]]!, points[FINGERS[3][0]]!];
  const width = last.clone().sub(first).dot(side);
  // of a hand seen along its knuckles the tracker only guesses at those behind the first one
  const sight = palm.position.clone().setY(0).normalize().dot(side);
  const across =
    Math.atan2((last.y - first.y) * Math.sign(width), Math.max(Math.abs(width), 25 * scale)) *
    (1 - HIDDEN * sight * sight);
  const a = level.multiplyScalar(Math.cos(along)).addScaledVector(Y, Math.sin(along));
  const b = side.multiplyScalar(Math.cos(across)).addScaledVector(Y, Math.sin(across));
  const hollow = ends!.high - Math.max(knuckles!.high, bends!.high);
  return {
    out: new Vector3().crossVectors(b, a).normalize(),
    flat: 1 - smooth(hollow / scale, HOLLOW.from, HOLLOW.to),
  };
}

/** Over what place of the hand a thing stands, in the camera's space; how high it does there is `footOn`'s to say. */
export function middleOn(hand: Carrying, body: Body, turn: Quaternion): Vector3 {
  const { palm, scale } = hand;
  const { tops, open } = topsOf(hand, upOf(turn));
  const reach = body.kind === "round" ? body.bottom : Math.min(body.width, body.depth) / 2;
  // a thing is balanced near the roots of the fingers, a small one further into the palm
  const onPalm = new Vector3(0, Math.min(-4, reach * 0.35 - 30) * scale, 0)
    .applyQuaternion(palm.turn)
    .add(palm.position);
  const highest = Math.max(...tops.filter(({ share }) => share > 0.5).map(({ high }) => high));
  const middle = new Vector3();
  let all = 0;
  for (const { p, high, share } of tops) {
    const w = share * Math.exp(Math.min(high - highest, 0) / (CROWN * scale));
    middle.addScaledVector(p, w);
    all += w;
  }
  const foot = footOn(hand, body, turn, middle.divideScalar(all).lerp(onPalm, open));
  besideThumb(foot, turn, body, hand);
  return foot;
}

/** What lies beside the thing's foot counts as this much lower, millimetres; what comes under it lifts it little by little. */
const BESIDE = 60;

/** The middle of the thing's foot over that place: down on the highest parts of the hand under it. */
export function footOn(hand: Carrying, body: Body, turn: Quaternion, middle: Vector3): Vector3 {
  const { scale } = hand;
  const up = upOf(turn);
  const [side, deep] = [X.clone().applyQuaternion(turn), Z.clone().applyQuaternion(turn)];
  const { tops } = topsOf(hand, up);
  const under = tops.map(({ p, high, share }) => {
    const [u, w] = [p.clone().sub(middle).dot(side), p.clone().sub(middle).dot(deep)];
    const beyond =
      body.kind === "round"
        ? Math.hypot(u, w) - body.bottom
        : Math.max(Math.abs(u) - body.width / 2, Math.abs(w) - body.depth / 2);
    const part = share * Math.min(Math.max((8 - beyond) / 10, 0), 1);
    return { high: high - BESIDE * scale * (1 - smooth(part, 0.1, 0.4)), part: part + 1e-3 };
  });
  const most = Math.max(...under.map(({ high }) => high));
  let [sum, weights] = [0, 0];
  for (const { high, part } of under) {
    const w = part * Math.exp((high - most) / (SHARED * scale));
    sum += w * high;
    weights += w;
  }
  return middle.clone().addScaledVector(up, sum / weights - middle.dot(up));
}

/** A thumb lying deeper than this across a thing's place, millimetres, carries the thing and is not in its way. */
const ACROSS = { round: 30, square: 45 } as const;

/** A thumb that stands up beside a thing is not in it: the thing makes way, along its own base. */
function besideThumb(
  foot: Vector3,
  turn: Quaternion,
  body: Body,
  { points, scale }: Pick<HandPose, "points" | "scale">,
) {
  const back = turn.clone().invert();
  for (let round = 0; round < 3; round++) {
    let most = 0;
    const push = new Vector3();
    for (const i of [2, 3, 4]) {
      const { x, y, z } = points[i]!.clone().sub(foot).applyQuaternion(back);
      const thick = THICKNESS[i]! * scale * 0.85;
      // the root of a thumb lies as low as the palm
      const stands = smooth(y, 0, 14);
      if (!stands || y > body.height) continue;
      const way = new Vector3();
      let inside: number;
      if (body.kind === "round") {
        const off = Math.hypot(x, z);
        inside = body.bottom + ((body.top - body.bottom) * y) / body.height + thick - off;
        way.set(-x, 0, -z).divideScalar(Math.max(off, 1e-3));
      } else {
        const [u, w] = [body.width / 2 + thick - Math.abs(x), body.depth / 2 + thick - Math.abs(z)];
        inside = Math.min(u, w);
        if (u < w) way.setX(-Math.sign(x));
        else way.setZ(-Math.sign(z));
      }
      if (inside > ACROSS[body.kind]) return;
      if (inside * stands > most) push.copy(way).setLength((most = inside * stands));
    }
    if (!most) return;
    foot.add(push.multiplyScalar(0.7).applyQuaternion(turn));
  }
}
