import { type Quaternion, Vector3 } from "three";

import { JOINTS, limbsOf, toPicture, type Lens, type Limb, type SeenHand } from "./hand";
import { HandPoser } from "./pose";
import { SteadyVector } from "./steady";

import type { Body } from "./grip";

/**
 * The hand that does not hold the thing. It covers what it passes in front of, and when its forefinger strokes across the
 * thing, the thing turns under it as on a potter's wheel.
 */

const FOREFINGER = 8;
/** How far beyond the middle of the thing a hand may seem to be and still be taken to be in front of it, millimetres. */
const DOUBT = 30;
/** What it keeps clear of the thing it is in front of. */
const CLEAR = 12;

export class OtherHand {
  /** Its limbs, for its cover; none when it is not there. */
  limbs: Limb[] = [];
  private readonly poser = new HandPoser();
  private readonly pixels = Array.from(
    { length: JOINTS },
    () => new SteadyVector({ noise: 1.4, rest: 0.4, move: 0.96 }),
  );
  /** Where on the thing the forefinger was, as an angle round it. */
  private stroke: number | undefined;

  forget() {
    this.limbs = [];
    this.stroke = undefined;
    this.poser.lose();
    this.pixels.forEach((one) => one.forget());
  }

  /** Looks at the other hand of this picture; answers by how much it turned the thing, nothing when it does not touch it. */
  see(
    hand: SeenHand | undefined,
    lens: Lens,
    size: number,
    dt: number,
    at: { position: Vector3; turn: Quaternion },
    body: Body,
  ): number | undefined {
    if (!hand) {
      if (this.limbs.length) this.forget();
      return undefined;
    }
    const points = new Float32Array(2 * JOINTS);
    for (let i = 0; i < JOINTS; i++) {
      const seen = new Vector3(hand.points[2 * i]!, hand.points[2 * i + 1]!, 0);
      const { x, y } = this.pixels[i]!.step(seen, dt);
      points.set([x, y], 2 * i);
    }
    const pose = this.poser.pose({ ...hand, points }, lens, size, dt);
    const middle = new Vector3(0, body.height / 2, 0).applyQuaternion(at.turn).add(at.position);
    const half = body.kind === "round" ? (body.top + body.bottom) / 2 : body.width / 2;
    this.limbs = limbsOf(...this.inFront(pose.points, pose.scale, -middle.z, half));

    const angle = this.angleOf(points, lens, at, body, middle, half);
    const turned =
      angle === undefined || this.stroke === undefined ? undefined : angle - this.stroke;
    this.stroke = angle;
    return turned;
  }

  /** A hand that comes over to the thing comes in front of it; how far away it is is not known that well. */
  private inFront(
    points: Vector3[],
    scale: number,
    middle: number,
    half: number,
  ): [Vector3[], number] {
    const depths = points.map((p) => -p.z).sort((a, b) => a - b);
    if (depths[JOINTS >> 1]! > middle + DOUBT) return [points, scale];
    const nearer = Math.min(1, (middle - half - CLEAR) / depths.at(-1)!);
    return [points.map((p) => p.clone().multiplyScalar(nearer)), scale * nearer];
  }

  /** Where round the thing the forefinger touches it, for one that is over it. */
  private angleOf(
    points: Float32Array,
    lens: Lens,
    at: { position: Vector3; turn: Quaternion },
    body: Body,
    middle: Vector3,
    half: number,
  ): number | undefined {
    const [mx, my] = toPicture(middle, lens);
    const [tx, ty] = toPicture(
      new Vector3(0, body.height, 0).applyQuaternion(at.turn).add(at.position),
      lens,
    );
    const long = Math.hypot(tx - mx, ty - my);
    // a thing that is seen from straight above has no side to stroke
    const [ux, uy] = long > 8 ? [(tx - mx) / long, (ty - my) / long] : [0, -1];
    const [dx, dy] = [points[2 * FOREFINGER]! - mx, points[2 * FOREFINGER + 1]! - my];
    const along = dx * ux + dy * uy;
    const across = (dy * ux - dx * uy) / ((half * lens.focal) / -middle.z);
    if (Math.abs(along) > long * 1.3 + 20 || Math.abs(across) > 1.2) return undefined;
    return Math.asin(Math.min(Math.max(across, -0.96), 0.96));
  }
}
