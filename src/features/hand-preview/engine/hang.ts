import { type Quaternion, Vector3 } from "three";

import { tightLoop } from "./cords";
import { FINGERS, limbsOf, THICKNESS, type Limb } from "./hand";
import { standing, type Body } from "./grip";
import { smooth, UP } from "./upright";

import type { HandPose } from "./pose";
import type { Cords } from "./things";

/** A bag held by its cords: they are drawn tight by its weight, and it hangs straight down and swings a little. */

/**
 * How steep the line of the fingers is, as its sine: up to here the cords lie side by side over them, and from there on they
 * are gathered in the fist and leave it below.
 */
const STEEP = { from: 0.5, to: 0.82 } as const;
/** Half a cord's thickness, millimetres. */
const CORD = 2.5;
const GRAVITY = 9810;
/** How much of the hand's pull a light bag answers, and how fast paper and air calm its swing, a second. */
const PULLED = 0.6;
const DAMPED = 3.4;

/** The bag on its cords as a pendulum in two directions, with the damping of paper and air. */
export class Swing {
  /** How high over the bag's foot it is held. */
  high = 0;
  /** Which way the bag's front looks, and how far its cords are gathered in the hand, 0 to 1. */
  readonly front = new Vector3(0, 0, 1);
  gathered = 0;
  private readonly lean = new Vector3();
  private readonly speed = new Vector3();
  private readonly hook = new Vector3();
  private readonly pull = new Vector3();
  private readonly drag = new Vector3();
  private readonly long: number;
  private known = false;

  constructor(
    private readonly cords: Cords,
    height: number,
  ) {
    // from the hand to the middle of the bag's weight
    this.long = tightLoop(cords, 0) + height * 0.55;
  }

  forget() {
    this.known = false;
  }

  /**
   * Hangs the bag on the hand of this picture.
   * @param held Which way its front looks if it turns with the hand.
   */
  hang(pose: HandPose, held: Vector3, dt: number) {
    const { at: hook, gathered } = hookOf(pose, this.known ? this.gathered : undefined, dt);
    this.gathered = gathered;
    if (!this.known) {
      this.known = true;
      this.hook.copy(hook);
      this.lean.set(0, 0, 0);
      this.speed.set(0, 0, 0);
      this.pull.set(0, 0, 0);
      this.front.copy(held);
    }
    this.face(pose, held, dt);
    if (dt > 0) {
      const moved = hook.clone().sub(this.hook).divideScalar(dt);
      const push = moved.clone().sub(this.drag).divideScalar(dt).clampLength(0, 12000);
      this.drag.copy(moved);
      this.pull.lerp(push, 0.35);
      const steps = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (const axis of ["x", "z"] as const) {
          const force =
            -(GRAVITY / this.long) * this.lean[axis] - (this.pull[axis] / this.long) * PULLED;
          this.speed[axis] += (force - DAMPED * this.speed[axis]) * h;
          this.lean[axis] += this.speed[axis] * h;
        }
      }
      this.lean.clampLength(0, 0.5);
    }
    this.hook.copy(hook);
    const up = new Vector3(-this.lean.x, 1, -this.lean.z).normalize();
    const turn = standing(up, this.front);
    this.high = this.cords.mouth + tightLoop(this.cords, gathered);
    return { position: hook.sub(new Vector3(0, this.high, 0).applyQuaternion(turn)), turn };
  }

  /** Cords over the fingers lay the bag's broad side along them; gathered in the fist they turn it with the hand. */
  private face({ points }: HandPose, held: Vector3, dt: number) {
    const line = points[5]!.clone().sub(points[17]!);
    line.y = 0;
    const front = line.lengthSq() > 200 ? line.normalize().cross(UP) : this.front.clone();
    // of its two sides the one shown stays shown
    if (front.dot(this.front) < 0) front.negate();
    front.lerp(held, this.gathered);
    if (front.lengthSq() > 0.05)
      this.front.lerp(front.normalize(), 1 - Math.exp(-dt / 0.12)).normalize();
  }
}

/** Where the hand has the cords: in the crook of level fingers, or below the lowest finger of an upright fist. */
function hookOf({ points, palm, scale }: HandPose, before: number | undefined, dt: number) {
  const across = new Vector3(1, 0, 0).applyQuaternion(palm.turn);
  const places = FINGERS.map(([, b, c]) => {
    const bone = points[c]!.clone().sub(points[b]!).normalize();
    const inside = across.clone().cross(bone).normalize();
    const thick = ((THICKNESS[b]! + THICKNESS[c]!) / 2) * scale + CORD;
    return points[b]!.clone().lerp(points[c]!, 0.5).addScaledVector(inside, thick);
  });
  const line = places[0]!.clone().sub(places[3]!);
  const steep = smooth(Math.abs(line.y) / Math.max(line.length(), 1), STEEP.from, STEEP.to);
  const gathered =
    before === undefined ? steep : before + (steep - before) * (1 - Math.exp(-dt / 0.2));
  const lowest = places[line.y > 0 ? 3 : 0]!;
  const at = places.reduce((sum, p) => sum.add(p), new Vector3()).multiplyScalar(0.25);
  return { at: at.lerp(lowest, gathered), gathered };
}

/** The points of the palm's end, which the cords pass. */
const HEEL: readonly number[] = [0, 1];
/** From so far below the place where the cords are held on they count as beside them, millimetres. */
const PAST = { from: 25, to: 65 } as const;

/**
 * The limbs of a hand from which a bag hangs. Its cords run between the fingers and the palm: what of the palm and of the arm
 * reaches down past them lies behind them and behind the bag, wherever the tracker guesses it to be. Moved away along the
 * lines of sight it keeps its place in the picture.
 */
export function limbsWithBag(
  { points, scale }: HandPose,
  bag: { position: Vector3; turn: Quaternion },
  body: Body,
  high: number,
): Limb[] {
  const up = UP.clone().applyQuaternion(bag.turn);
  const reach = body.kind === "square" ? Math.hypot(body.width, body.depth) / 2 : body.top;
  const middle = bag.position.clone().addScaledVector(up, high / 2);
  const behind = middle.length() + reach + 30;
  const further = (p: Vector3, share: number) => 1 + share * Math.max(behind / p.length() - 1, 0);
  const placed = points.map((p, i) => {
    if (!HEEL.includes(i)) return p;
    const below = high - p.clone().sub(bag.position).dot(up);
    return p.clone().multiplyScalar(further(p, smooth(below, PAST.from, PAST.to)));
  });
  const limbs = limbsOf(points, scale);
  const arm = limbs.pop()!;
  const [a, b] = [further(arm.from, 1), further(arm.to, 1)];
  return [
    ...limbsOf(placed, scale).slice(0, -1),
    {
      from: arm.from.clone().multiplyScalar(a),
      to: arm.to.clone().multiplyScalar(b),
      fromRadius: arm.fromRadius * a,
      toRadius: arm.toRadius * b,
    },
  ];
}
