import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { fingertips, pointAt } from "../engine/fingertips";
import { limbsOf, toPicture } from "../engine/hand";

import { exactly, handOf, LENS } from "./made-up-hand";

const Y = new Vector3(0, 1, 0);
const FOREFINGER = { last: 7, tip: 8 };

/** The ends of the four fingers of an open hand turned so far about the vertical, from its palm towards its edge. */
function endsAt(open: number, turn: number) {
  const spin = new Quaternion().setFromAxisAngle(Y, turn);
  const { points } = exactly(handOf(open), spin, new Vector3(0, 0, -420));
  const [asked, limbs] = [fingertips(), limbsOf(points, 1)];
  pointAt(asked, limbs, LENS);
  return { asked, tips: asked.uTips.value, limbs, points };
}

describe("where a finger's end is looked for", () => {
  it("is on from its last point the way the finger goes, a radius long", () => {
    const { tips, points } = endsAt(1, 0);
    expect(tips).toHaveLength(4);
    const [x, y] = toPicture(points[FOREFINGER.tip]!, LENS);
    const [fromX, fromY] = toPicture(points[FOREFINGER.last]!, LENS);
    const [tip] = tips;
    expect(tip!.x).toBeCloseTo(x, 3);
    expect(tip!.y).toBeCloseTo(y, 3);
    // some seven millimetres, from so near
    const radius = Math.hypot(tip!.z, tip!.w);
    expect((radius * 420) / LENS.focal).toBeCloseTo(7.4, 1);
    const long = Math.hypot(x - fromX, y - fromY);
    expect((tip!.z * (x - fromX) + tip!.w * (y - fromY)) / (radius * long)).toBeCloseTo(1, 6);
  });

  it("is nowhere for a finger that points at the viewer, nor without a hand", () => {
    // bent as round a cup the last bones of an upright hand point at the viewer
    const { tips } = endsAt(0.35, 0);
    for (const tip of tips) expect(tip.length()).toBe(0);
    const { asked, tips: before } = endsAt(1, 0);
    pointAt(asked, [], LENS);
    for (const tip of before) expect(tip.length()).toBe(0);
  });

  it("is asked for only where some of the hand lies behind the thing, or it is the finger that goes on there", () => {
    const { asked, limbs, points } = endsAt(1, 0);
    const backed = () => asked.uBacked.value.toArray();
    expect(backed()).toEqual([0, 0, 0, 0]);
    // a thumb that is seen where the forefinger ends, right beside it and then some four centimetres behind it
    const thumb = (further: number) => {
      const at = points[FOREFINGER.tip]!.clone().multiplyScalar(further);
      const to = at.clone().add(new Vector3(0, 20, 0));
      pointAt(asked, [...limbs, { from: at, to, fromRadius: 9, toRadius: 9 }], LENS);
    };
    thumb(1.01);
    expect(backed()).toEqual([0, 0, 0, 0]);
    thumb(1.1);
    expect(backed()).toEqual([1, 0, 0, 0]);
  });
});
