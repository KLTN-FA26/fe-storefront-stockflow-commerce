import { Quaternion, Vector3 } from "three";

/**
 * Takes the tremble out of a measured value without making it lag. A camera's points tremble by about `noise` even for a
 * hand that lies still. What moves less than that is held; what moves more is followed, and because the value carries its
 * own speed along, a steady movement is followed without falling behind.
 */
export type Calm = {
  /** The tremble of a still source, in the value's own unit (one standard deviation). */
  noise: number;
  /** The share of a new measurement taken in while still, 0 to 1. */
  rest: number;
  /** The same while moving. */
  move: number;
};

/** How many times the tremble a surprise must be before it counts as movement by half. */
const SURPRISE = 3;
/** A still value forgets its speed within this time, seconds, so it does not drift on. */
const SPEED_LIFE = 0.12;

/** The share of the surprise taken in: little when it could be tremble, much when it cannot. */
function gainOf(surprise: number, { rest, move }: Calm): number {
  const n = (surprise / SURPRISE) ** 2;
  return rest + (move - rest) * (n / (1 + n));
}

/** The share taken in when the value is carried by something better: a slow pull, and a strong one once it is far off. */
function keepOf(off: number, { rest, move }: Calm, dt: number): number {
  const n = (off / (2 * SURPRISE)) ** 4;
  return 1 - (1 - (rest * 0.45 + move * 0.5 * (n / (1 + n)))) ** (dt * 30);
}

/** The matching share for the speed: the critically damped tracker's (Benedict and Bordner). */
const speedGainOf = (gain: number) => (gain * gain) / (2 - gain);

export class SteadyVector {
  readonly value = new Vector3();
  private readonly speed = new Vector3();
  private readonly surprise = new Vector3();
  private surprised = 0;
  private known = false;

  constructor(private readonly calm: Calm) {}

  /**
   * Takes a measurement `dt` seconds after the last and answers the calmed value. Where something better than a guess says
   * how the value went meanwhile, `carried` is where that puts it: then the measurement only keeps it from drifting off.
   */
  step(measured: Vector3, dt: number, carried?: Vector3): Vector3 {
    if (!this.known || dt <= 0 || dt > 0.5) return this.reset(measured);
    if (carried) {
      this.speed.copy(carried).sub(this.value).divideScalar(dt);
      this.value.copy(carried);
      this.surprise.subVectors(measured, this.value);
      const off = this.surprise.length() / this.calm.noise;
      this.value.addScaledVector(this.surprise, keepOf(off, this.calm, dt));
      this.surprised = Math.min(this.surprised, SURPRISE);
      return this.value;
    }
    this.value.addScaledVector(this.speed, dt);
    this.surprise.subVectors(measured, this.value);
    const now = this.surprise.length() / this.calm.noise;
    // rises at once, falls slowly: one quiet frame in a movement does not stop it
    this.surprised = Math.max(now, this.surprised * Math.exp(-dt / 0.08));
    const gain = gainOf(this.surprised, this.calm);
    this.value.addScaledVector(this.surprise, gain);
    this.speed.addScaledVector(this.surprise, speedGainOf(gain) / dt);
    const moving = Math.min(1, this.surprised / SURPRISE);
    this.speed.multiplyScalar(Math.exp((-dt / SPEED_LIFE) * (1 - moving)));
    return this.value;
  }

  reset(value: Vector3): Vector3 {
    this.known = true;
    this.surprised = 0;
    this.speed.set(0, 0, 0);
    return this.value.copy(value);
  }

  forget() {
    this.known = false;
  }
}

/** The rotation from one orientation to another as an axis scaled by the angle, the short way round. */
export function turnBetween(from: Quaternion, to: Quaternion, into = new Vector3()): Vector3 {
  const d = to.clone().multiply(from.clone().invert());
  if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
  const sin = Math.hypot(d.x, d.y, d.z);
  const angle = 2 * Math.atan2(sin, d.w);
  return sin < 1e-9 ? into.set(0, 0, 0) : into.set(d.x, d.y, d.z).multiplyScalar(angle / sin);
}

/** Turns an orientation by an axis scaled by an angle. */
export function turned(q: Quaternion, turn: Vector3, share = 1): Quaternion {
  const angle = turn.length() * share;
  if (angle < 1e-9) return q;
  const axis = turn.clone().normalize();
  return q.premultiply(new Quaternion().setFromAxisAngle(axis, angle)).normalize();
}
