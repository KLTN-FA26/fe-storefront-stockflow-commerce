import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { tightLoop } from "../engine/cords";
import { LIMB_COUNT, toPicture } from "../engine/hand";
import { limbsWithBag, Swing } from "../engine/hang";
import { turned } from "../engine/steady";

import { exactly, handOf, LENS } from "./made-up-hand";
import { bag } from "./shop-things";

const { body, cords } = bag;
const [Y, Z] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const PLACE = new Vector3(0, 60, -480);
/** An upright fist, and one whose fingers lie level with the palm looking up to the viewer. */
const FIST = new Quaternion()
  .setFromAxisAngle(Z, Math.PI / 2)
  .premultiply(new Quaternion().setFromAxisAngle(Y, -Math.PI / 2 - 0.2));
const LEVEL = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.6);
const hang = (turn: Quaternion, pictures = 1) => {
  const swing = new Swing(cords, body.height);
  const pose = exactly(handOf(0.1), turn, PLACE);
  let at = swing.hang(pose, Z, 0);
  for (let i = 1; i < pictures; i++) at = swing.hang(pose, Z, 1 / 30);
  return { swing, pose, at };
};

describe("a bag on its cords", () => {
  it("has them longer when they are gathered in the hand than side by side over the fingers", () => {
    const [apart, gathered] = [tightLoop(cords, 0), tightLoop(cords, 1)];
    expect(apart).toBeGreaterThan(cords.loop * 0.6);
    expect(gathered).toBeLessThan(cords.loop * 1.4);
    expect(gathered).not.toBeCloseTo(apart, 1);
  });

  it("knows the fist from the level fingers", () => {
    expect(hang(FIST).swing.gathered).toBeGreaterThan(0.9);
    expect(hang(LEVEL).swing.gathered).toBeLessThan(0.1);
  });

  it("hangs straight down under the hand, its foot as far down as it is long", () => {
    for (const turn of [FIST, LEVEL]) {
      const { swing, at, pose } = hang(turn, 30);
      expect(Y.clone().applyQuaternion(at.turn).y).toBeGreaterThan(0.999);
      const lowest = Math.min(...pose.points.slice(5).map((p) => p.y));
      expect(at.position.y + swing.high).toBeGreaterThan(lowest - 40);
      expect(at.position.y + swing.high).toBeLessThan(PLACE.y + 60);
    }
  });

  it("swings when the hand is pulled aside, and calms down again", () => {
    const swing = new Swing(cords, body.height);
    const at = (x: number) =>
      swing.hang(exactly(handOf(0.1), FIST, PLACE.clone().add(new Vector3(x, 0, 0))), Z, 1 / 30);
    at(0);
    let most = 0;
    for (let i = 1; i <= 10; i++)
      most = Math.max(most, Math.abs(Y.clone().applyQuaternion(at(12 * i).turn).x));
    for (let i = 0; i < 10; i++)
      most = Math.max(most, Math.abs(Y.clone().applyQuaternion(at(120).turn).x));
    expect(most).toBeGreaterThan(0.03);
    expect(most).toBeLessThan(0.5);
    let last = at(120);
    for (let i = 0; i < 120; i++) last = at(120);
    expect(Math.abs(Y.clone().applyQuaternion(last.turn).x)).toBeLessThan(0.01);
  });

  it("has the arm and what reaches down past the cords behind it, on their own places in the picture", () => {
    // the wrist hangs down from the fingers
    const drooped = turned(FIST.clone(), new Vector3(0.9, 0, 0));
    for (const turn of [FIST, drooped]) {
      const { swing, at, pose } = hang(turn, 5);
      const limbs = limbsWithBag(pose, at, body, swing.high);
      expect(limbs).toHaveLength(LIMB_COUNT);
      const arm = limbs.at(-1)!;
      const up = Y.clone().applyQuaternion(at.turn);
      const middle = at.position.clone().addScaledVector(up, swing.high / 2);
      expect(arm.from.length()).toBeGreaterThan(middle.length() + 100);
      expect(toPicture(arm.from, LENS)[0]).toBeCloseTo(toPicture(pose.points[0]!, LENS)[0], 6);
      expect(toPicture(arm.from, LENS)[1]).toBeCloseTo(toPicture(pose.points[0]!, LENS)[1], 6);
      // the fingers stay where they are
      expect(limbs[0]!.to).toEqual(pose.points[6]);
      expect(limbs[7]!.to).toEqual(pose.points[15]);
    }
  });
});
