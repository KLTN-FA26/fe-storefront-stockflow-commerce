import { Quaternion, Vector3 } from "three";

import { bedOf, footOn, middleOn, placed } from "./grip";
import { RoundGrip } from "./grip-round";
import { Swing } from "./hang";
import { leaning, UP, Upright } from "./upright";

import type { HandPose } from "./pose";
import type { Stand } from "./slide";
import type { Thing } from "./things";

/** For this long, seconds, the thing is still being taken up: it stands upright with its front to the viewer. */
const TAKING_UP = 0.5;
/** As the cosine of its slope: up to here a palm carries what stands on it, and from here on it does again. */
export const SLIDES = 0.42;
export const CARRIES = 0.58;
/** How far a box may be turned aside from the viewer to lie along the hand, radians, and how far it always is, to show its side. */
const TURNED = { most: 0.5, least: 0.32 } as const;
/** What lies on a hand rises and sinks within about so many seconds when another part of the hand comes under it. */
const RESTING = 0.09;

/** How the hand has the thing in this picture. */
type Hold = {
  /** Whether it stands on the upturned palm, instead of being gripped or hanging. */
  bears: boolean;
  /** For how long, seconds, it has been in the hand. */
  heldFor: number;
  /** Whether the hand was there in the picture before. */
  known: boolean;
  /** From 1 for a hand that is all in the picture to 0 for one whose slope is anyone's guess. */
  whole: number;
};

/** Where in a hand one thing belongs, and how it stands there, from picture to picture. */
export class Place {
  /** For a thing that hangs by its cords. */
  readonly swing: Swing | undefined;
  private readonly round = new RoundGrip();
  private readonly upright = new Upright();
  /** How far a square thing was turned aside when it was taken up; nothing for one that is still to be. */
  private aside: number | undefined;
  /** Whether what stands on the hand stands on its palm, instead of on the edge of a closed hand. */
  private onPalm = false;
  /** Where on the hand it stands, in the palm's axes, and how high over the palm there, millimetres. */
  private middle: Vector3 | undefined;
  private rest = 0;

  constructor(private readonly thing: Thing) {
    this.swing = thing.cords && new Swing(thing.cords, thing.body.height);
  }

  /** The thing is taken into the hand anew. */
  takeUp() {
    this.middle = undefined;
    this.aside = undefined;
    this.round.forget();
  }

  /** It is held in another way from now on. */
  regrip(palm: HandPose["palm"], bears: boolean) {
    this.round.forget();
    if (!bears) this.upright.hold(palm.turn);
  }

  /** The hand was measured anew: how the thing stands is what counts, not how it was turned against that hand. */
  keep(palm: HandPose["palm"]) {
    this.upright.hold(palm.turn);
  }

  in(pose: HandPose, hold: Hold, dt: number): Stand {
    const { palm } = pose;
    if (this.swing && !hold.bears) {
      const held = this.heldBy(this.swing, palm, hold, dt);
      return this.swing.hang(pose, held, hold.known ? dt : 0);
    }
    const back = palm.turn.clone().invert();
    const turn = this.standOf(pose, hold, dt);
    const at = this.hubOf(pose, turn, back, hold, dt);
    return placed(palm, { ...at, turn: back.multiply(turn) });
  }

  /** A busy computer may be so late with the first picture that the time for it is over: it is taken up in one all the same. */
  private takingUp({ heldFor }: Hold): boolean {
    return heldFor < TAKING_UP || this.aside === undefined;
  }

  /** Which way the front of a bag looks that turns with the hand; it starts from where it looked when it hung over the fingers. */
  private heldBy({ front, gathered }: Swing, palm: HandPose["palm"], hold: Hold, dt: number) {
    let turn: Quaternion;
    if (this.takingUp(hold)) {
      this.aside ??= asideOf(palm);
      turn = this.upright.take(palm.turn, viewerFrom(palm) + this.aside);
    } else if (gathered > 0.5) turn = this.upright.carried(palm.turn, dt);
    else turn = this.upright.take(palm.turn, Math.atan2(front.x, front.z));
    return new Vector3(0, 0, 1).applyQuaternion(turn);
  }

  /** How the thing stands: taken up upright, and from then on turned with the hand (see upright.ts). */
  private standOf(pose: HandPose, hold: Hold, dt: number): Quaternion {
    const { palm, right } = pose;
    const { bears, whole } = hold;
    const out = new Vector3(0, 0, 1).applyQuaternion(palm.turn);
    this.onPalm = out.y > (this.onPalm ? SLIDES : CARRIES);
    if (this.takingUp(hold)) {
      this.aside ??= this.thing.body.kind === "square" ? asideOf(palm) : 0;
      return this.upright.take(palm.turn, viewerFrom(palm) + this.aside);
    }
    if (bears) {
      const bed = bedOf(pose);
      const slope = this.onPalm ? leaning(bed.out).multiplyScalar(whole * bed.flat) : undefined;
      return this.upright.carried(palm.turn, dt, slope);
    }
    const across = new Vector3(right ? 1 : -1, 0, 0).applyQuaternion(palm.turn);
    return this.upright.gripped(palm.turn, dt, across.angleTo(UP));
  }

  /** Where the thing's axis passes the hand, and how high over its foot. */
  private hubOf(pose: HandPose, turn: Quaternion, back: Quaternion, hold: Hold, dt: number) {
    const { body } = this.thing;
    const { palm } = pose;
    const up = UP.clone().applyQuaternion(turn);
    if (body.kind === "round" && !hold.bears) {
      this.middle = undefined;
      return this.round.step(pose, body, up.applyQuaternion(back), dt);
    }
    // small changes of the place it stands on are the tracker's, large ones the hand's; but it always stands on the hand
    const middle = middleOn(pose, body, turn).sub(palm.position).applyQuaternion(back);
    const anew = !this.middle;
    if (this.middle) {
      const off = this.middle.distanceTo(middle);
      const life = 0.45 - 0.33 * Math.min(1, off / 25);
      this.middle.lerp(middle, 1 - Math.exp(-dt / life));
    } else this.middle = middle;
    const on = this.middle.clone().applyQuaternion(palm.turn).add(palm.position);
    const foot = footOn(pose, body, turn, on);
    const high = foot.clone().sub(palm.position).dot(up);
    this.rest += (high - this.rest) * (anew ? 1 : 1 - Math.exp(-dt / RESTING));
    foot.addScaledVector(up, this.rest - high);
    return { hub: foot.sub(palm.position).applyQuaternion(back), high: 0 };
  }
}

/** Which way the viewer is from there. */
function viewerFrom({ position }: HandPose["palm"]): number {
  return Math.atan2(-position.x, -position.z);
}

/** How far a square thing is turned aside from the viewer to lie along or across the hand that carries it. */
function asideOf(palm: HandPose["palm"]): number {
  const along = new Vector3(0, 1, 0).applyQuaternion(palm.turn);
  const off = Math.atan2(along.x, along.z) - viewerFrom(palm);
  const quarter = off - (Math.PI / 2) * Math.round(off / (Math.PI / 2));
  const much = Math.min(Math.max(Math.abs(quarter), TURNED.least), TURNED.most);
  return quarter < 0 ? -much : much;
}
