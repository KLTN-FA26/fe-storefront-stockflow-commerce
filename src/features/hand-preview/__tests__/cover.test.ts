import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { Cover } from "../engine/cover";
import { placed } from "../engine/grip";
import { RoundGrip } from "../engine/grip-round";

import { exactly, handOf } from "./made-up-hand";

const CUP = { kind: "round", bottom: 30, top: 43.5, height: 135 } as const;
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
/** Where the cup stands, and how long a picture takes. */
const AXIS = new Vector3(0, -60, -420);
const PICTURE = 1 / 30;
/** The last bone of the thumb, and one of the palm's that begins at the wrist. */
const [TIP, PALM] = [12, 16];

// the thumb up, the fingers closed round the cup
const TURN = new Quaternion()
  .setFromAxisAngle(Z, Math.PI / 2)
  .premultiply(new Quaternion().setFromAxisAngle(Y, -Math.PI / 2 - 0.2));
const hand = exactly(handOf(0), TURN, new Vector3());
const { hub, high } = new RoundGrip().step(hand, CUP, X, 0);
const cup = placed(hand.palm, { hub, high, turn: new Quaternion().setFromUnitVectors(Y, X) });

/** Hand and cup turned about the cup by so many degrees; the cup stands so many millimetres higher than the hand would have it. */
function held(degrees: number, higher = 0) {
  const spin = new Quaternion().setFromAxisAngle(Y, (degrees * Math.PI) / 180);
  const palm = hand.palm.position.clone().sub(cup.position).applyQuaternion(spin).add(AXIS);
  return {
    pose: exactly(handOf(0), spin.clone().multiply(TURN), palm),
    at: {
      position: AXIS.clone().setY(AXIS.y + higher),
      turn: spin.clone().multiply(cup.turn),
    },
  };
}
/** How much nearer to the viewer than the middle of the cup a point is. */
const before = (point: Vector3) => point.z - AXIS.z;

describe("a thumb while hand and cup turn", () => {
  /** Where its last joint and its tip lie, picture by picture; at the end the hand stays for a while. */
  function thumb(from: number, to: number) {
    const cover = new Cover();
    const way = Math.sign(to - from);
    const pictures = Array.from({ length: Math.abs(to - from) + 10 }, (_, i) => {
      const { pose, at } = held(from + way * Math.min(i, Math.abs(to - from)));
      return cover.limbs(pose, CUP, at, true, PICTURE)[TIP]!;
    });
    return {
      joint: pictures.map((bone) => before(bone.from)),
      tip: pictures.map((bone) => before(bone.to)),
    };
  }
  it.each([
    ["goes round behind the cup", 118, 150],
    ["comes round to the front", 150, 118],
  ])("%s as a whole, little by little", (_, from, to) => {
    const { joint, tip } = thumb(from, to);
    for (const places of [joint, tip]) {
      const away = to > from ? places : [...places].reverse();
      expect(away[0]).toBeGreaterThan(35);
      expect(away.at(-1)).toBeLessThan(-35);
      // the paper hides more and more of it for some pictures, and what it hides does not show again
      expect(away.filter((place) => place > 0 && place < 38).length).toBeGreaterThan(1);
      away.slice(1).forEach((place, i) => expect(place).toBeLessThan(away[i]! + 1));
    }
    // with only its tip before the cup a piece of it would lie on the paper all by itself
    joint.forEach((place, i) => expect(Math.abs(place - tip[i]!)).toBeLessThan(10));
  });
});

describe("a joint put behind the cup", () => {
  it("is looked for as thick as it is seen, not as thick as it would be so far away", () => {
    const { pose, at } = held(150);
    // the camera takes it to be nearer than it can be with the cup there
    const seen = pose.points[4]!.multiplyScalar(0.9);
    const { to, further } = new Cover().limbs(pose, CUP, at, true, PICTURE)[TIP]!;
    expect(to.length()).toBeGreaterThan(seen.length() + 20);
    expect(to.angleTo(seen)).toBeCloseTo(0, 6);
    expect(further![1]).toBeCloseTo(to.length() / seen.length(), 6);
  });
});

describe("the heel of the hand that holds a cup", () => {
  /** How much nearer the wrist is taken to be than it is. */
  const swells = (cover: Cover, { pose, at }: ReturnType<typeof held>) =>
    before(cover.limbs(pose, CUP, at, true, PICTURE)[PALM]!.from) - before(pose.points[0]!);

  it("covers the corner of the foot that would stick out of it, and leaves one of which more shows", () => {
    expect(swells(new Cover(), held(200, 50))).toBeGreaterThan(30);
    expect(swells(new Cover(), held(200))).toBeCloseTo(0, 6);
    // nor is anything to be covered where the heel lies before the cup anyway
    expect(swells(new Cover(), held(20, 50))).toBeCloseTo(0, 6);
  });

  it("does so little by little", () => {
    const cover = new Cover();
    swells(cover, held(200));
    const pictures = Array.from({ length: 20 }, () => swells(cover, held(200, 50)));
    expect(pictures[0]).toBeLessThan(pictures.at(-1)! / 2);
    pictures.slice(1).forEach((now, i) => expect(now).toBeGreaterThanOrEqual(pictures[i]!));
    expect(pictures.at(-1)).toBeGreaterThan(30);
  });
});
