import { Vector3 } from "three";

import { JOINTS, type SeenHand } from "./hand";
import { opennessOf } from "./open-hand";
import { axesOf } from "./pose";

/** Taken for the other one of the two for so long, seconds, a hand is that. */
const MISTAKEN = 0.25;
/** So open is a hand that is held out to bear something; it points to the viewer, and its palm is about level. */
const HELD_OUT = { open: 0.86, ahead: 0.2, level: 0.35 } as const;

/**
 * Which hand it is, and how clearly that is to be seen, 0 to 1. A hand held out towards the viewer looks the same with its
 * palm up as the other one with its palm down, and the tracker takes the one for the other for seconds on end; but nobody
 * holds out a hand with its back up to have something put on it.
 */
function sideOf({ shape, right }: SeenHand): { right: boolean; clear: number; bears: boolean } {
  const points = Array.from({ length: JOINTS }, (_, i) => new Vector3().fromArray(shape, 3 * i));
  const turn = axesOf(points, right);
  const out = new Vector3(0, 0, 1).applyQuaternion(turn);
  const ahead = new Vector3(0, 1, 0).applyQuaternion(turn).z > HELD_OUT.ahead;
  if (ahead && Math.abs(out.y) > HELD_OUT.level && opennessOf(shape) > HELD_OUT.open)
    return { right: out.y > 0 ? right : !right, clear: 1, bears: true };
  const clear = Math.min(Math.max((Math.abs(out.z) - 0.25) / 0.4, 0.1), 1);
  return { right, clear, bears: false };
}

/**
 * Left or right: the tracker takes one for the other now and then, and often where it sees the hand from its edge. As long
 * as nothing is shown the hand is what it looked like most; after that it takes a while to be believed.
 */
export class Side {
  right = true;
  /** Whether in this picture the hand is held out to the viewer to bear something: its palm looks up then. */
  heldOut = false;
  /** For how long, seconds, the hand has looked like the other one. */
  private doubt = 0;
  private known = false;

  /** The next hand may be either. */
  forget() {
    this.known = false;
  }

  /** @returns Whether the hand has turned out to be the other one. */
  see(hand: SeenHand, shown: boolean, dt: number): boolean {
    const { right, clear, bears } = sideOf(hand);
    this.heldOut = bears;
    if (!this.known) {
      this.known = true;
      this.right = right;
      this.doubt = 0;
    }
    this.doubt += (right === this.right ? -dt : dt) * clear;
    this.doubt = Math.max(this.doubt, shown ? 0 : -MISTAKEN);
    if (this.doubt <= (shown ? MISTAKEN : 0)) return false;
    this.right = right;
    this.doubt = 0;
    return true;
  }
}
