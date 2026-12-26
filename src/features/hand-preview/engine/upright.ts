import { Quaternion, Vector3 } from "three";

import { turned } from "./steady";

/**
 * How a held thing stands. Whoever holds a cup keeps it upright, whatever way the fingers run round it: filmed beside a real
 * one, a cup that follows the fingers leans by twenty degrees where the real one stands straight. So a thing is taken up
 * upright and turns with the hand from then on, and what little it comes to lean is the tracker's error, not meant.
 */

/** Up in the camera's space: a webcam stands about level. */
export const UP: Readonly<Vector3> = new Vector3(0, 1, 0);

/** A lean of this much, radians, is taken to be meant by two thirds: in the picture, and towards the viewer, where it is hardly told. */
const MEANT = { roll: 0.35, pitch: 0.5 } as const;
/** Up to about this lean, radians, a thing is set upright again in the hand, within so many seconds. */
const SMALL = 0.2;
const RIGHTED = 0.6;
/** A larger one goes too, more slowly, while the hand itself is near to how a hand holds an upright thing. */
const RIGHTED_LATER = 3;
const SLANT = { usual: 0.5, meant: 0.9 } as const;
/** A hand that tilts faster than this, radians a second, means it. */
const TILTING = 0.35;
/** A thing that rests on the hand turns round only when the hand has turned by more than its tremble, radians. */
const PLAY = 0.12;

/** From 0 at `low` to 1 at `high`, without a corner. */
export function smooth(value: number, low: number, high: number): number {
  const t = Math.min(Math.max((value - low) / (high - low), 0), 1);
  return t * t * (3 - 2 * t);
}

/** The turn that tilts something from upright to where it points: a level axis scaled by the angle. x tips it to the viewer. */
export function leaning(up: Vector3): Vector3 {
  const axis = UP.clone().cross(up);
  const sin = axis.length();
  return sin < 1e-6 ? axis.set(0, 0, 0) : axis.multiplyScalar(Math.atan2(sin, up.y) / sin);
}
const leanOf = (turn: Quaternion) => leaning(UP.clone().applyQuaternion(turn));

/** Which way an upright thing looks: 0 straight at the camera's plane, growing to the right. */
function wayOf(upright: Quaternion): number {
  const front = new Vector3(0, 0, 1).applyQuaternion(upright);
  return Math.atan2(front.x, front.z);
}
const wrap = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/**
 * What stands on an open hand leans with the bed it lies on, but by little: whoever carries a bowl keeps it level, and one
 * that slopes as an empty hand happens to looks crooked. Of a bed that slopes by less than about `slight`, radians, nothing
 * is shown, for the tracker errs by as much; then a little; and more only of one that is clearly tilted.
 */
const SLOPES = { slight: 0.09, little: 0.33, tilted: { from: 0.3, to: 0.65 }, more: 0.75 } as const;
/** A thing that leaned by more than this, radians, would slide off. */
const STEEPEST = 0.42;
/** A hand must have been about this level, radians, before its slope is taken for a tilt of what stands on it. */
const LEVEL = 0.5;
/** A change of the slope is taken in within so many seconds: a small one, radians, is mostly the tracker's and may take longer. */
const SLOPING = { small: 0.34, large: 0.12 } as const;
const CHANGE = { small: 0.04, large: 0.25 } as const;

/** Which share of its bed's slope a thing leans by. */
function shareOf(slope: number): number {
  const { slight, little, tilted, more } = SLOPES;
  const share = little + (more - little) * smooth(slope, tilted.from, tilted.to);
  const lean = share * slope * (1 - Math.exp(-((slope / slight) ** 2)));
  return slope && (STEEPEST * Math.tanh(lean / STEEPEST)) / slope;
}

export class Upright {
  /** The thing's turn in the palm's axes, for one that is gripped. */
  private readonly own = new Quaternion();
  private readonly lean = new Vector3();
  private readonly tilting = new Vector3();
  /** Which way it looks, and which way it would if it followed the hand's every tremble. */
  private way = 0;
  private wayHeld = 0;
  private readonly before = new Quaternion();
  private level = false;

  /** The thing is (still) being taken up: it stands upright and looks this way, whatever the hand does. */
  take(palm: Quaternion, way: number): Quaternion {
    this.way = this.wayHeld = way;
    return this.hold(palm);
  }

  /** What stood on the hand is gripped from now on: upright, and looking the way it looked. */
  hold(palm: Quaternion): Quaternion {
    const turn = new Quaternion().setFromAxisAngle(UP, this.way);
    this.own.copy(palm).invert().multiply(turn);
    this.before.copy(palm);
    this.lean.set(0, 0, 0);
    this.tilting.set(0, 0, 0);
    this.level = false;
    return turn;
  }

  /**
   * The next picture of a thing in the fingers.
   * @param slant How far the hand itself is from the way it holds an upright thing, radians.
   */
  gripped(palm: Quaternion, dt: number, slant: number): Quaternion {
    const turn = palm.clone().multiply(this.own);
    const lean = leanOf(turn);
    if (dt > 0) {
      const pace = lean.clone().sub(this.lean).divideScalar(dt);
      this.tilting.lerp(pace, 1 - Math.exp(-dt / 0.12));
      const still = 1 / (1 + (this.tilting.length() / TILTING) ** 2);
      const rate =
        Math.exp(-((lean.length() / SMALL) ** 2)) / RIGHTED +
        (1 - smooth(slant, SLANT.usual, SLANT.meant)) / RIGHTED_LATER;
      const righted = 1 - Math.exp(-dt * rate * still);
      turned(turn, lean.clone().negate(), righted);
      lean.multiplyScalar(1 - righted);
      this.own.copy(palm).invert().multiply(turn);
    }
    this.lean.copy(lean);
    this.before.copy(palm);
    this.way = this.wayHeld = wayOf(turned(turn, lean.clone().negate()));
    return this.shown(1 - Math.exp(-((lean.z / MEANT.roll) ** 2 + (lean.x / MEANT.pitch) ** 2)));
  }

  /**
   * The next picture of a thing that stands on the hand: it leans as the palm slopes and turns round with the hand.
   * @param slope How the palm leans from level (see `leaning`); nothing for a thing on the edge of a closed hand.
   */
  carried(palm: Quaternion, dt: number, slope?: Vector3): Quaternion {
    const step = palm.clone().multiply(this.before.invert());
    this.before.copy(palm);
    this.wayHeld += wrap(2 * Math.atan2(step.y, step.w));
    const off = wrap(this.wayHeld - this.way);
    this.way += off * (1 - Math.exp(-dt / (0.06 + 1.5 * Math.exp(-((off / PLAY) ** 2)))));
    // a hand that opens under a thing or closes does not tip it over
    this.level = !!slope && (this.level || slope.length() < LEVEL);
    const to = this.level ? slope! : new Vector3();
    const large = smooth(to.distanceTo(this.lean), CHANGE.small, CHANGE.large);
    const within = SLOPING.small + (SLOPING.large - SLOPING.small) * large;
    this.lean.lerp(to, 1 - Math.exp(-dt / within));
    return this.shown(shareOf(this.lean.length()));
  }

  /** Upright, looking its way, and leaning by this share of its lean. */
  private shown(meant: number): Quaternion {
    return turned(new Quaternion().setFromAxisAngle(UP, this.way), this.lean, meant);
  }
}
