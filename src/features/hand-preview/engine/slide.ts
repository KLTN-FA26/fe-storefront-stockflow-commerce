import { Vector3, type Quaternion } from "three";

import { turnBetween, turned } from "./steady";
import { smooth } from "./upright";

/** Where a thing is and how it is turned. */
export type Stand = { position: Vector3; turn: Quaternion };

/** Within this time, seconds, a thing goes over to another place in the hand. */
const LASTS = 0.4;

/** Where a thing belongs may change at once, as when a hand closes round what stood on it: the thing goes there softly. */
export class Slide {
  private readonly shift = new Vector3();
  private readonly turn = new Vector3();
  private gone = LASTS;

  /** From now on the thing is on its way from the one to the other. */
  start(from: Stand, to: Stand) {
    this.shift.subVectors(from.position, to.position);
    turnBetween(to.turn, from.turn, this.turn);
    this.gone = 0;
  }

  stop() {
    this.gone = LASTS;
  }

  /** Where it is `dt` seconds later, when this is where it belongs by then. */
  step(to: Stand, dt: number): Stand {
    if (this.gone >= LASTS) return to;
    this.gone += dt;
    const left = 1 - smooth(this.gone, 0, LASTS);
    return {
      position: to.position.clone().addScaledVector(this.shift, left),
      turn: turned(to.turn.clone(), this.turn, left),
    };
  }
}
