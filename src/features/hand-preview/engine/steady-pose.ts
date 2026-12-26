import { Quaternion, Vector3 } from "three";

import { inverse, type Motion } from "./motion";
import { turnBetween, turned } from "./steady";

import type { Palm } from "./pose";

/**
 * Where the hand is, from two witnesses. The skin's own motion says very exactly how the hand went since the last picture,
 * but a sum of small steps drifts; the tracker says where it is, but trembles by degrees. Each is believed as far as it is
 * sure, in each direction by itself (a Kalman filter over the turn and the place).
 */

/** One sigma of the tracker: turns across and round the line of sight, radians; places across and along it. */
const TURN = 0.06;
const ROLL = 0.025;
/** In pixels. */
const ASIDE = 1.8;
/** The tracker errs the same way for a few pictures running, so one picture of it counts for less. */
const ALIKE = 3;
/** What the skin's motion misses by itself, a picture: a hand is not one stiff piece. */
const SOFT_TURN = 0.0025;
const SOFT_SHIFT = 0.12;
/** Without the skin: how much a still hand may have moved within a picture. */
const STILL_TURN = 0.006;
const STILL_SHIFT = 0.5;
/** Squared surprise over which the witnesses do not agree, and for how many pictures the skin is then believed. */
const APART = 30;
const BELIEVE = 5;
/**
 * The skin's motion is shown at once, and so is what the tracker corrects a little at a time. A correction of more than this,
 * radians or millimetres, is let in within about `GLIDE` seconds: the thing slides into its right place and never jumps there.
 */
const NOTICED_TURN = 0.05;
const NOTICED_STEP = 6;
const GLIDE = 0.07;
/** A hand that is out of sight goes on for about so long, seconds, and no faster than this, radians and millimetres a second. */
const COASTS = 0.12;
const FASTEST = { turn: 6, step: 1500 } as const;
/** How much of its last way counts for how fast it goes. */
const LATEST = 0.6;

export class SteadyPose {
  readonly position = new Vector3();
  readonly turn = new Quaternion();
  /** What is not known: the covariance of the turn and the place. */
  private readonly doubt = new Float64Array(36);
  private readonly turning = new Vector3();
  private readonly going = new Vector3();
  /** How far what is shown is still from what is held to be right: shown = lag * turn, position + behind. */
  private readonly lag = new Quaternion();
  private readonly behind = new Vector3();
  private apart = 0;
  private known = false;

  forget() {
    this.known = false;
  }

  /** How far this is turned from what is held to be right, radians. */
  off({ turn }: Palm): number {
    return this.known ? turnBetween(this.turn, turn).length() : 0;
  }

  /** Whether there is a last place to go on from. */
  get ready() {
    return this.known;
  }

  /**
   * @param focal The lens's focal length, pixels.
   * @param unsure One sigma of the tracker's distance, millimetres.
   * @param haze How many times more than usual the tracker may err, for a hand that is partly covered.
   */
  step(measured: Palm, dt: number, focal: number, unsure: number, motion?: Motion, haze = 1): Palm {
    if (!this.known || dt <= 0 || dt > 0.5) return this.reset(measured);
    const { position, turn, doubt } = this;
    if (motion) this.goBy(motion, dt);
    else this.goOn(dt);

    const noise = this.noiseOf(measured, focal, unsure).map((v) => v * haze ** 2);
    const r = [
      ...turnBetween(turn, measured.turn).toArray(),
      ...measured.position.clone().sub(position).toArray(),
    ];
    let sum = doubt.map((v, i) => v + noise[i]!);
    let sure = inverse(sum);
    if (!sure) return this.reset(measured);
    const off = square(sure, r);
    if (off > APART) {
      this.apart++;
      if (motion && this.apart <= BELIEVE) {
        // the skin has not jumped, so the tracker has
        for (let i = 0; i < 36; i++) noise[i]! *= off / 4;
      } else {
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) doubt[6 * i + j]! += r[i]! * r[j]!;
      }
      sum = doubt.map((v, i) => v + noise[i]!);
      sure = inverse(sum);
      if (!sure) return this.reset(measured);
    } else this.apart = 0;

    // the share of the surprise taken in: doubt / (doubt + noise)
    const gain = new Float64Array(36);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 6; k++) gain[6 * i + j]! += doubt[6 * i + k]! * sure[6 * k + j]!;
    const d = [0, 1, 2, 3, 4, 5].map((i) => r.reduce((all, v, j) => all + gain[6 * i + j]! * v, 0));
    const [spin, step] = [new Vector3(d[0], d[1], d[2]), new Vector3(d[3], d[4], d[5])];
    turned(turn, spin);
    position.add(step);
    if (!motion) {
      this.turning.multiplyScalar(0.75).addScaledVector(spin, 0.25 / dt);
      this.going.multiplyScalar(0.75).addScaledVector(step, 0.25 / dt);
    }
    const left = new Float64Array(36);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        let taken = 0;
        for (let k = 0; k < 6; k++) taken += gain[6 * i + k]! * doubt[6 * k + j]!;
        left[6 * i + j] = doubt[6 * i + j]! - taken;
      }
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) doubt[6 * i + j] = (left[6 * i + j]! + left[6 * j + i]!) / 2;
    return this.shown(spin, step, motion ? Math.exp(-dt / GLIDE) : 0);
  }

  /** The hand went as its skin did. */
  private goBy(motion: Motion, dt: number) {
    const { position, turn, doubt } = this;
    turned(turn, motion.turn);
    position.add(motion.shift);
    // what is still to be made good turns with the hand
    const m = turned(new Quaternion(), motion.turn);
    this.lag.premultiply(m).multiply(m.invert());
    this.behind.applyQuaternion(m.invert());
    for (let i = 0; i < 36; i++) doubt[i]! += motion.doubt[i]!;
    const [soft, slip] = [
      SOFT_TURN ** 2 + (0.06 * motion.turn.length()) ** 2,
      SOFT_SHIFT ** 2 + (0.04 * motion.shift.length()) ** 2,
    ];
    for (let i = 0; i < 6; i++) doubt[7 * i]! += i < 3 ? soft : slip;
    this.turning.multiplyScalar(1 - LATEST).addScaledVector(motion.turn, LATEST / dt);
    this.going.multiplyScalar(1 - LATEST).addScaledVector(motion.shift, LATEST / dt);
  }

  /** Without the skin the hand goes on as it went, and nobody knows how far. */
  private goOn(dt: number) {
    const beat = dt * 30;
    turned(this.turn, this.turning, dt);
    this.position.addScaledVector(this.going, dt);
    const [soft, slip] = [
      (STILL_TURN * beat) ** 2 + (0.35 * this.turning.length() * dt) ** 2,
      (STILL_SHIFT * beat) ** 2 + (0.35 * this.going.length() * dt) ** 2,
    ];
    for (let i = 0; i < 6; i++) this.doubt[7 * i]! += i < 3 ? soft : slip;
  }

  /**
   * The hand is not found in this picture: mostly it goes too fast to be seen. It goes as its skin does; where that is not to
   * be followed either, on its way, and soon comes to rest.
   */
  coast(dt: number, motion?: Motion): Palm {
    const kept = Math.exp(-dt / GLIDE);
    if (motion && dt > 0) {
      this.goBy(motion, dt);
      return this.shown(new Vector3(), new Vector3(), kept);
    }
    this.turning.clampLength(0, FASTEST.turn);
    this.going.clampLength(0, FASTEST.step);
    this.goOn(dt);
    const left = Math.exp(-dt / COASTS);
    this.turning.multiplyScalar(left);
    this.going.multiplyScalar(left);
    return this.shown(new Vector3(), new Vector3(), kept);
  }

  /** What is shown after a correction; of the part held back so far this share still is. */
  private shown(spin: Vector3, step: Vector3, kept: number): Palm {
    const much = (spin.length() / NOTICED_TURN) ** 2 + (step.length() / NOTICED_STEP) ** 2;
    const back = kept ? much / (1 + much) : 0;
    this.lag.slerp(new Quaternion(), 1 - kept);
    this.behind.multiplyScalar(kept);
    this.lag.multiply(turned(new Quaternion(), spin, back).invert());
    this.behind.addScaledVector(step, -back);
    return {
      position: this.position.clone().add(this.behind),
      turn: this.lag.clone().multiply(this.turn).normalize(),
    };
  }

  private noiseOf({ position }: Palm, focal: number, unsure: number): Float64Array {
    const far = position.length();
    const sight = position.clone().divideScalar(far).toArray();
    const into = new Float64Array(36);
    const put = (at: number, across: number, along: number) => {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const same = i === j ? across * across : 0;
          into[6 * (at + i) + at + j] =
            (same + (along * along - across * across) * sight[i]! * sight[j]!) * ALIKE;
        }
    };
    put(0, TURN, ROLL);
    put(3, (ASIDE * far) / focal, unsure);
    return into;
  }

  private reset({ position, turn }: Palm): Palm {
    this.known = true;
    this.apart = 0;
    this.position.copy(position);
    this.turn.copy(turn);
    this.turning.set(0, 0, 0);
    this.going.set(0, 0, 0);
    this.lag.identity();
    this.behind.set(0, 0, 0);
    this.doubt.fill(0);
    for (let i = 0; i < 6; i++) this.doubt[7 * i] = i < 3 ? 0.01 : 100;
    return { position: position.clone(), turn: turn.clone() };
  }
}

function square(a: Float64Array, r: readonly number[]): number {
  let all = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) all += r[i]! * a[6 * i + j]! * r[j]!;
  return all;
}
