import { Quaternion, Vector3 } from "three";

import { tamed, type Body } from "./grip";
import { JOINTS, limbsOf, THICKNESS, THUMB, FINGERS, WRIST, type Limb } from "./hand";
import { smooth } from "./upright";

import type { HandPose } from "./pose";

/**
 * The limbs of the hand round the thing they hold. The points of a finger are good to about a centimetre in depth, and a
 * hand that holds nothing is never as open as one that holds a cup, so its fingers run through the paper. Each such point
 * is moved along its own line of sight, and so stays on its place in the picture, to the wall in front or the wall behind.
 *
 * Which of the two is settled for a whole finger at once: its bones keep their length, so it can only come from behind to
 * the front round the thing's edge, never through its middle.
 */

/** A pad gives way a little where it lies on the paper. */
const SINK = 0.88;
/** What it costs a point to change the wall it was last seen on. */
const KEEP = 0.9;
/**
 * What counts as one: millimetres a point is moved, radians it lies off its usual place, millimetres a bone is stretched,
 * millimetres a point beside the thing is in its wall.
 */
const MOVED = 26;
const OFF = 0.35;
const STRETCHED = 9;
const GRAZED = 8;
const DEG = Math.PI / 180;
/** A finger takes so long to come round the outline of the thing, seconds, or to go back: in one picture it would pop. */
const COMES = 0.12;
/** So far under the paper nothing of a finger shows, millimetres. */
const COVERED = 2;
/** The knuckle of the little finger: from there to the wrist runs the heel of the hand, along the foot of what it holds. */
const LITTLE = FINGERS[3][0];
/**
 * The heel is soft and swells round what it is pressed to. A lower corner of the thing of which it leaves little to be seen,
 * less by this many millimetres than it hides, would stick out of it like a fin: it covers all of that. So fast, seconds.
 */
const HEEL = { from: 7, to: 12, takes: 0.12 } as const;
/** What may stand up beside a thing that the hand bears. */
const BESIDE_IT: readonly number[] = THUMB;
/** A finger lies under what the hand bears as long as it does not stand up before it by more than this, millimetres. */
const LIES_UNDER = 10;
/** So far behind the front of the thing nothing of a finger shows any more, millimetres. */
const CLEARLY = 8;
/** Each finger from its root on, and what is left of the hand point by point. */
const CHAINS: readonly (readonly number[])[] = [...FINGERS, THUMB, [WRIST]];

type At = { position: Vector3; turn: Quaternion };

const wrap = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/** The size of a thing's outside at a height, square to its axis: as a round, or as a box. */
function wallAt(body: Body, y: number): { round: number } | { x: number; z: number } {
  if (body.kind === "square") return { x: body.width / 2, z: body.depth / 2 };
  const h = Math.min(Math.max(y, 0), body.height);
  return { round: body.bottom + ((body.top - body.bottom) / body.height) * h };
}

/** Half the width of a thing at a height; of a box, on its narrow side. */
function wideAt(body: Body, y: number): number {
  const wall = wallAt(body, y);
  return "round" in wall ? wall.round : Math.min(wall.x, wall.z);
}

/**
 * Where a line of sight goes into the thing and where it comes out of it, `more` millimetres further out. The thing counts as
 * solid: a finger is never in a cup, not even where one looks into its mouth.
 */
function through(body: Body, eye: Vector3, sight: Vector3, more: number) {
  let [near, far] = [-Infinity, Infinity];
  const between = (from: number, way: number, low: number, high: number) => {
    if (Math.abs(way) < 1e-6) {
      if (from < low || from > high) far = -Infinity;
      return;
    }
    const [p, q] = [(low - from) / way, (high - from) / way];
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  };
  between(eye.y, sight.y, -more, body.height + more);
  if (body.kind === "square") {
    between(eye.x, sight.x, -body.width / 2 - more, body.width / 2 + more);
    between(eye.z, sight.z, -body.depth / 2 - more, body.depth / 2 + more);
  } else {
    // a cone; along its own slant it would never end
    const flat = sight.x ** 2 + sight.z ** 2;
    const slope = flat > 0.05 ? (body.top - body.bottom) / body.height : 0;
    const wide = slope
      ? body.bottom + slope * eye.y + more
      : Math.max(body.bottom, body.top) + more;
    const a = flat - (slope * sight.y) ** 2;
    const b = eye.x * sight.x + eye.z * sight.z - slope * sight.y * wide;
    const root = b * b - a * (eye.x ** 2 + eye.z ** 2 - wide * wide);
    if (root <= 0 || a < 1e-6) return undefined;
    near = Math.max(near, (-b - Math.sqrt(root)) / a);
    far = Math.min(far, (-b + Math.sqrt(root)) / a);
  }
  return near < far ? ([near, far] as const) : undefined;
}

/** A point beside the thing, brought along its line of sight to where that passes the thing, and half a finger nearer. */
function beside(eye: Vector3, point: Vector3, body: Body, thick: number): Vector3 {
  if (point.y < 0 || point.y > body.height) return point;
  const sight = point.clone().sub(eye);
  const away = sight.length();
  sight.divideScalar(away);
  const passes = -(eye.x * sight.x + eye.z * sight.z) / (sight.x ** 2 + sight.z ** 2);
  const near = passes - thick / 2;
  return near < away ? eye.clone().addScaledVector(sight, near) : point;
}

/** A finger under the thing that seems to lie before it, put right behind the thing's front, which hides it there. */
function under(eye: Vector3, point: Vector3, height: number, body: Body, thick: number): Vector3 {
  if (height > LIES_UNDER) return point;
  const sight = point.clone().sub(eye);
  const away = sight.length();
  const front = through(body, eye, sight.divideScalar(away), 0)?.[0];
  if (front === undefined || away > front + thick + CLEARLY) return point;
  return eye.clone().addScaledVector(sight, front + thick + CLEARLY);
}

/**
 * One place a point may have: where on its line of sight, on which side of the thing, and what speaks against it; for one in
 * front how far it is from there to right under the paper.
 */
type Place = { at: Vector3; side: -1 | 0 | 1; cost: number; under?: number };

export class Cover {
  /** The wall each point was last put on: -1 in front, 1 behind, 0 not known. */
  private readonly side = new Int8Array(JOINTS);
  /** How far round the thing each point has come: 1 for one in front, 0 for one behind; not known of one beside the thing. */
  private readonly come = new Array<number | undefined>(JOINTS).fill(undefined);
  /** How far the heel of the hand has come over the thing's lower corner. */
  private heel: number | undefined;

  forget() {
    this.side.fill(0);
    this.come.fill(undefined);
    this.heel = undefined;
  }

  /** The hand's limbs with every point outside the thing; `wraps` when the hand is closed round it. */
  limbs(pose: HandPose, body: Body, at: At, wraps: boolean, dt: number): Limb[] {
    const back = at.turn.clone().invert();
    const eye = at.position.clone().negate().applyQuaternion(back);
    const own = pose.points.map((p) => p.clone().sub(at.position).applyQuaternion(back));
    const round = wraps ? this.ways(pose, own, body, at) : undefined;
    const heights = tamed(
      own.map((p) => p.y),
      pose.scale,
    );
    const moved = pose.points.map((point) => point);
    const swells = wraps ? swelling(own, eye, body, pose.scale) : 0;
    this.heel ??= swells;
    this.heel += (swells - this.heel) * (1 - Math.exp(-dt / HEEL.takes));
    const thickOf = (i: number) => THICKNESS[i]! * pose.scale * SINK;
    const places = (i: number): Place[] => {
      const p = own[i]!;
      const thick = thickOf(i);
      // what a hand bears lies on its fingers: one that seems to be in it is under it, and its front hides it as it is
      if (!wraps && !BESIDE_IT.includes(i))
        return [{ at: under(eye, p, heights[i]!, body, thick / SINK), side: 0, cost: 0 }];
      const stay: Place[] = [{ at: p, side: 0, cost: 0 }];
      // what is above the rim or below the foot touches no wall
      if (p.y < -thick * 0.5 || p.y > body.height + thick * 0.5) return stay;
      const sight = p.clone().sub(eye);
      const away = sight.length();
      sight.divideScalar(away);
      const walls = through(body, eye, sight, thick);
      if (!walls) return stay;
      // behind the paper nothing gives way: it would show in the mouth of a cup
      const behind = through(body, eye, sight, (thick / SINK) * 1.1 + 1)?.[1] ?? walls[1];
      const offOf = (here: Vector3) =>
        round ? Math.abs(wrap(round.angleOf(here) - round.usual[i]!)) / OFF : 0;
      const sides = [walls[0], behind].map((wall, k): Place => {
        const side = k ? 1 : -1;
        // one that is clear of the thing on this side stays where it is
        const far = side < 0 ? Math.min(away, wall) : Math.max(away, wall);
        const under = wall - far + thick + thick / SINK + COVERED;
        const here = eye.clone().addScaledVector(sight, far);
        const kept = this.side[i] === -side ? KEEP : 0;
        // a thumb deep in a thing that stands on the hand is hidden by it
        const deep = !wraps && side < 0 ? Math.max(away - wall - 12, 0) / 6 : 0;
        const cost = Math.abs(far - away) / MOVED + offOf(here) + kept + deep;
        return { at: here, side, cost, under };
      });
      // one that only grazes the wall lies beside the thing, neither before nor behind it
      const wall = wallAt(body, p.y);
      const short = "round" in wall ? wall.round + thick - Math.hypot(p.x, p.z) : thick;
      return short < thick * 0.9
        ? [{ at: p, side: 0, cost: short / GRAZED + offOf(p) }, ...sides]
        : sides;
    };
    for (const chain of CHAINS) {
      const choices = chain.map(places);
      const best = cheapest(
        choices,
        chain.slice(1).map((i, k) => own[i]!.distanceTo(own[chain[k]!]!)),
      );
      // a thumb comes round as a whole: with its tip before the thing and the joint next to it behind, a piece of it would
      // lie on the paper all by itself
      const [last, tip] = [best.length - 2, best.length - 1];
      if (wraps && chain === THUMB && best[last]!.side > 0)
        best[tip] = choices[tip]!.find(({ side }) => side > 0) ?? best[tip]!;
      this.turn(chain, best, dt);
      // so far in from the outline of the thing the finger reaches, millimetres
      const reaches = Math.max(
        ...chain.map((i) => (this.come[i] ? inFrom(eye, own[i]!, body) + thickOf(i) : 0)),
      );
      best.forEach((place, k) => {
        const i = chain[k]!;
        this.side[i] = place.side;
        const come = this.come[i] ?? this.nextTo(chain, k) ?? 0;
        let goes = place.at;
        // a finger goes on in front as far as the thing's outline: a joint beside it is not further away than the thing there
        const bulges = i === WRIST ? this.heel! : Math.min(4 * come, 1);
        if (wraps && !place.side && bulges)
          goes = own[i]!.clone().lerp(beside(eye, own[i]!, body, thickOf(i)), bulges);
        // one that belongs behind stays before the thing until it has gone back
        const front = come && place.side ? choices[k]!.find(({ side }) => side < 0) : undefined;
        if (front) goes = front.at;
        // round a cup it comes from the outline on, out of what lies on the hand it rises
        if (come && come < 1 && wraps)
          goes = coming(eye, goes, wideAt(body, goes.y), come * reaches, thickOf(i));
        else if (front)
          goes = eye.clone().lerp(goes, 1 + ((1 - come) * front.under!) / goes.distanceTo(eye));
        if (goes !== own[i]) moved[i] = goes.clone().applyQuaternion(at.turn).add(at.position);
      });
    }
    const further = moved.map((p, i) => Math.max(p.length() / pose.points[i]!.length(), 1));
    return limbsOf(moved, pose.scale, further);
  }

  /** Lets the joints of a finger that belong before the thing come round it, and those that belong behind it go back. */
  private turn(chain: readonly number[], best: readonly Place[], dt: number) {
    const to = best.map(({ side }) => (side < 0 ? 1 : 0));
    // one that was beside the thing had come as far as those next to it
    const was = chain.map((i, k) => this.come[i] ?? this.nextTo(chain, k) ?? to[k]!);
    chain.forEach((i, k) => {
      const now = was[k]! + ((to[k] ? 1 : -1) * dt) / COMES;
      this.come[i] = best[k]!.side ? Math.min(Math.max(now, 0), 1) : undefined;
    });
  }

  /** How far the joints next to one of the finger have come. */
  private nextTo(chain: readonly number[], k: number): number | undefined {
    const known = [chain[k - 1], chain[k + 1]].flatMap((i) => this.come[i ?? -1] ?? []);
    return known.length ? Math.max(...known) : undefined;
  }

  /** The angle round the thing's axis, from the palm on towards the fingers, and where on it each point would usually lie. */
  private ways(pose: HandPose, own: readonly Vector3[], body: Body, at: At) {
    const back = at.turn.clone().invert();
    const palm = pose.palm.position
      .clone()
      .sub(at.position)
      .applyQuaternion(back)
      .setY(0)
      .normalize();
    const fingers = new Vector3(0, 1, 0)
      .applyQuaternion(pose.palm.turn)
      .applyQuaternion(back)
      .setY(0);
    fingers.addScaledVector(palm, -fingers.dot(palm)).normalize();
    const angleOf = (p: Vector3) =>
      Math.atan2(p.x * fingers.x + p.z * fingers.z, p.x * palm.x + p.z * palm.z);
    const usual = own.map((p) => Math.min(Math.max(angleOf(p), -60 * DEG), 60 * DEG));
    const go = (
      chain: readonly number[],
      way: 1 | -1,
      low: number,
      high: number,
      slant: number,
    ) => {
      let angle = Math.min(Math.max(angleOf(own[chain[0]!]!), low * DEG), high * DEG);
      usual[chain[0]!] = angle;
      chain.slice(1).forEach((i, k) => {
        const wall = wallAt(body, own[i]!.y);
        const r =
          ("round" in wall ? wall.round : Math.min(wall.x, wall.z)) + THICKNESS[i]! * pose.scale;
        const bone = own[i]!.distanceTo(own[chain[k]!]!) * slant;
        angle += way * 2 * Math.asin(Math.min(0.95, bone / (2 * r)));
        usual[i] = angle;
      });
    };
    FINGERS.forEach((chain) => go(chain, 1, -20, 80, 1));
    // the thumb lies across, so it does not get round as far
    go(THUMB, -1, -100, 0, 0.8);
    return { angleOf, usual };
  }
}

/** How much of the thing's lower corner the heel of the hand hides, where it goes round behind the thing: 0 to 1. */
function swelling(own: readonly Vector3[], eye: Vector3, body: Body, scale: number): number {
  const near = eye.clone().setY(0).normalize();
  const [wrist, little] = [own[WRIST]!, own[LITTLE]!];
  const [behind, before] = [-wrist.dot(near), little.dot(near)];
  if (behind <= 0 || before <= 0) return 0;
  // where it passes the thing's outline
  const share = behind / (behind + before);
  const at = wrist.clone().lerp(little, share);
  const thick = (THICKNESS[WRIST]! * (1 - share) + THICKNESS[LITTLE]! * share) * scale;
  const wall = wallAt(body, at.y);
  const wide = "round" in wall ? wall.round : Math.min(wall.x, wall.z);
  const hides = wide + thick - Math.abs(at.x * near.z - at.z * near.x);
  const leaves = at.y - thick;
  return smooth(hides - leaves, HEEL.from, HEEL.to);
}

/** How far in from the outline of the thing the viewer sees a point, millimetres. */
function inFrom(eye: Vector3, point: Vector3, body: Body): number {
  const sight = point.clone().sub(eye);
  const beside = Math.abs(eye.x * sight.z - eye.z * sight.x) / Math.hypot(sight.x, sight.z);
  return Math.max(wideAt(body, point.y) - beside, 0);
}

/**
 * A joint of a finger that comes round a cup and shows so far in from its outline, millimetres: it is no nearer to the viewer
 * than the paper there, and that hides the rest of it.
 */
function coming(eye: Vector3, at: Vector3, wide: number, shows: number, thick: number): Vector3 {
  const out = Math.sqrt(wide ** 2 - Math.max(wide - shows, 0) ** 2) - thick;
  const near = eye.clone().setY(0).normalize();
  const sight = at.clone().sub(eye);
  const share = (out - eye.dot(near)) / sight.dot(near);
  return share > 1 ? eye.clone().addScaledVector(sight, share) : at;
}

/** The row of places, one for each point, that costs least with the bones between them stretched least. */
function cheapest(choices: readonly Place[][], bones: readonly number[]): Place[] {
  let rows = choices[0]!.map((place) => ({ cost: place.cost, row: [place] }));
  choices.slice(1).forEach((next, k) => {
    rows = next.map((place) => {
      const ways = rows.map(({ cost, row }) => {
        const long = row.at(-1)!.at.distanceTo(place.at);
        return { cost: cost + Math.abs(long - bones[k]!) / STRETCHED, row };
      });
      const best = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
      return { cost: best.cost + place.cost, row: [...best.row, place] };
    });
  });
  return rows.reduce((a, b) => (b.cost < a.cost ? b : a)).row;
}
