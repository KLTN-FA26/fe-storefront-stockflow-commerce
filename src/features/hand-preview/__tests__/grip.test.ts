import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { Cover } from "../engine/cover";
import { bedOf, footOn, middleOn, placed, tamed } from "../engine/grip";
import { RoundGrip } from "../engine/grip-round";
import { toPicture } from "../engine/hand";
import { OpenHand, opennessOf } from "../engine/open-hand";
import { turned } from "../engine/steady";

import { exactly, handOf, LENS, seen, UPTURNED } from "./made-up-hand";

const CUP = { kind: "round", bottom: 30, top: 43.5, height: 135 } as const;
const BOWL = { kind: "round", bottom: 64, top: 72, height: 77 } as const;
const BOX = { kind: "square", width: 200, depth: 150, height: 80 } as const;
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const PLACE = new Vector3(0, -40, -460);
const LEVEL = new Quaternion();
const shapeOf = (open: number) => seen(handOf(open), new Quaternion(), PLACE).shape;

describe("how open a hand is", () => {
  it("tells a closed hand from an open one", () => {
    expect(opennessOf(shapeOf(0))).toBeLessThan(0.75);
    expect(opennessOf(shapeOf(1))).toBeGreaterThan(0.95);
  });

  it("does not take a hand that is flat for a closing one in a few blurred pictures", () => {
    const hand = new OpenHand();
    hand.see(shapeOf(1), 1 / 30, true);
    expect(hand.flat).toBe(true);
    // half closed for a tenth of a second, and flat again
    for (let i = 0; i < 3; i++) hand.see(shapeOf(0.5), 1 / 30, false);
    for (let i = 0; i < 6; i++) {
      hand.see(shapeOf(1), 1 / 30, false);
      expect(hand.flat).toBe(true);
    }
    // but one that closes is believed soon
    let took = 0;
    while (hand.flat && took < 60) {
      hand.see(shapeOf(0), 1 / 30, false);
      took++;
    }
    expect(took).toBeLessThan(15);
  });

  it("has a thing between its fingers only while they are bent", () => {
    const hand = new OpenHand();
    hand.see(shapeOf(0), 1 / 30, true);
    expect(hand.grasps).toBe(true);
    for (let i = 0; i < 20; i++) hand.see(shapeOf(1), 1 / 30, false);
    expect(hand.grasps).toBe(false);
  });
});

describe("a cup in the fingers", () => {
  // the thumb up, the palm to the left and the fingers bent towards the viewer
  const turn = new Quaternion()
    .setFromAxisAngle(Z, Math.PI / 2)
    .premultiply(new Quaternion().setFromAxisAngle(Y, -Math.PI / 2 - 0.2));
  const pose = exactly(handOf(0), turn, new Vector3(0, 0, -420));
  const { hub, high } = new RoundGrip().step(pose, CUP, X, 0);
  const at = placed(pose.palm, { hub, high, turn: new Quaternion().setFromUnitVectors(Y, X) });

  it("lies in the hollow of the hand, with its wall at the palm and not in it", () => {
    const reach = CUP.bottom + (CUP.top - CUP.bottom) * (high / CUP.height);
    for (const i of [5, 9, 13, 17]) {
      const off = pose.local[i]!.clone().sub(hub).setX(0).length();
      expect(off).toBeGreaterThan(reach);
      expect(off).toBeLessThan(reach + 30);
    }
    expect(hub.z).toBeGreaterThan(30);
    expect(hub.y).toBeLessThan(pose.local[6]!.y);
    expect(new Vector3(0, 1, 0).applyQuaternion(at.turn).y).toBeGreaterThan(0.999);
  });

  it("has the thumb and the fingers on their own sides", () => {
    const limbs = new Cover().limbs(pose, CUP, at, true, 0);
    // every limb stays on its place in the picture and comes to lie outside of the cup, or just grazes it at its side
    const back = at.turn.clone().invert();
    for (const { from } of limbs.slice(0, 12)) {
      const own = from.clone().sub(at.position).applyQuaternion(back);
      if (own.y < 0 || own.y > CUP.height) continue;
      expect(Math.hypot(own.x, own.z)).toBeGreaterThan(CUP.bottom + (13.5 * own.y) / 135 - 0.5);
    }
    const [thumb, finger] = [limbs[12]!.to, limbs[5]!.to];
    expect(Math.abs(thumb.length() - finger.length())).toBeGreaterThan(30);
  });
});

describe("what lies on the upturned hand", () => {
  const flat = exactly(handOf(1), UPTURNED, PLACE);
  const standOn = (hand: typeof flat, body: typeof BOWL | typeof BOX = BOWL, turn = LEVEL) =>
    footOn(hand, body, turn, middleOn(hand, body, turn));

  it("stands on the skin, over the palm", () => {
    for (const body of [BOWL, BOX]) {
      const foot = standOn(flat, body);
      expect(foot.y - PLACE.y).toBeGreaterThan(6);
      expect(foot.y - PLACE.y).toBeLessThan(30);
      expect(Math.hypot(foot.x - PLACE.x, foot.z - PLACE.z)).toBeLessThan(45);
    }
  });

  it("makes way for a thumb that stands up beside it", () => {
    const local = handOf(1);
    local[2]!.set(58, -30, 28);
    local[3]!.set(66, -8, 46);
    local[4]!.set(68, 8, 60);
    const foot = standOn(exactly(local, UPTURNED, PLACE));
    expect(foot.x).toBeLessThan(standOn(flat).x - 3);
    const thumb = local[3]!.clone().applyQuaternion(UPTURNED).add(PLACE).sub(foot).setY(0);
    expect(thumb.length()).toBeGreaterThan(BOWL.bottom + 4);
  });

  it("is lifted little by little by a part of the hand that comes under it", () => {
    const local = handOf(1);
    // the fingers stand higher than the palm, and the bowl goes out over them
    for (const i of [6, 7, 8, 10, 11, 12, 14, 15, 16, 18, 19, 20]) local[i]!.z += 14;
    const hand = exactly(local, UPTURNED, PLACE);
    const middle = middleOn(hand, BOWL, LEVEL);
    let last = footOn(hand, BOWL, LEVEL, middle).y;
    for (let i = 1; i < 60; i++) {
      const now = footOn(hand, BOWL, LEVEL, middle.clone().add(new Vector3(0, 0, -i))).y;
      expect(Math.abs(now - last)).toBeLessThan(5);
      last = now;
    }
  });

  it("leans with the bed that the hand makes, not with one finger the tracker has wrong", () => {
    const out = (hand: typeof flat) => bedOf(hand).out;
    expect(bedOf(flat).flat).toBeGreaterThan(0.9);
    expect(out(flat).angleTo(Y)).toBeLessThan(0.15);
    for (const way of [new Vector3(0.3, 0, 0), new Vector3(0, 0, -0.3)]) {
      const tilted = exactly(handOf(1), turned(UPTURNED.clone(), way), PLACE);
      expect(out(tilted).angleTo(out(flat))).toBeGreaterThan(0.24);
      expect(out(tilted).angleTo(out(flat))).toBeLessThan(0.36);
    }
    const local = handOf(1);
    for (const i of [6, 7, 8]) local[i]!.z += 40;
    expect(out(exactly(local, UPTURNED, PLACE)).angleTo(out(flat))).toBeLessThan(0.08);
    expect(
      tamed(
        local.map((p) => p.z),
        1,
      )[7],
    ).toBeLessThan(local[11]!.z + 12);
  });

  it("does not lean with a hand whose fingers are bent up round it", () => {
    expect(bedOf(exactly(handOf(0.5), UPTURNED, PLACE)).flat).toBeLessThan(0.1);
  });

  it("hides a finger under it that the tracker has before it", () => {
    // the fingers towards the viewer
    const near = turned(UPTURNED.clone(), new Vector3(0, Math.PI, 0));
    const pose = exactly(handOf(1), near, PLACE);
    // the box's front lies a little further away than the second joints
    const front = pose.points[11]!.z - 6;
    const at = {
      position: new Vector3(0, pose.points[11]!.y - 4, front - BOX.depth / 2),
      turn: new Quaternion(),
    };
    const joint = new Cover().limbs(pose, BOX, at, false, 0)[5]!.from;
    expect(joint.length()).toBeGreaterThan(pose.points[11]!.length() + 6);
    const [there, here] = [toPicture(joint, LENS), toPicture(pose.points[11]!, LENS)];
    expect(there[0]).toBeCloseTo(here[0], 3);
    expect(there[1]).toBeCloseTo(here[1], 3);
  });
});
