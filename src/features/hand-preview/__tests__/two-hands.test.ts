import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { besides, TwoHands } from "../engine/two-hands";

import { handOf, seen } from "./made-up-hand";

const TURN = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.4);
const PICTURE = 1000 / 30;
/** The hand that holds, bent round something, and the open one that comes over it, which is a left one. */
const holds = (x = 0) => seen(handOf(0), TURN, new Vector3(x, 0, -420));
const left = handOf(1).map((p) => p.setX(-p.x));
const strokes = (x: number) => ({
  ...seen(left, new Quaternion(), new Vector3(x, -20, -340)),
  right: false,
});

describe("two hands in front of the camera", () => {
  it("knows the hand that holds again while the other one passes over it, whatever order they are found in", () => {
    const two = new TwoHands();
    for (let i = 0; i < 40; i++) {
      const [one, other] = [holds(i), strokes(200 - 10 * i)];
      const found = i < 5 ? [one] : i % 2 ? [one, other] : [other, one];
      expect(two.tell(found, i * PICTURE).holding).toBe(one);
    }
  });

  it("does not take the hand in front for the one behind it that is not found any more", () => {
    const two = new TwoHands();
    for (let i = 0; i < 10; i++) two.tell([holds()], i * PICTURE);
    for (let i = 10; i < 16; i++) two.tell([holds(), strokes(300 - 20 * i)], i * PICTURE);
    for (let i = 16; i < 30; i++) {
      const other = strokes(300 - 20 * i);
      const told = two.tell([other], i * PICTURE);
      expect(told.holding).toBeUndefined();
      expect(told.other?.hand).toBe(other);
    }
    const back = holds();
    expect(two.tell([back], 30 * PICTURE).holding).toBe(back);
  });

  it("says that a covered hand is hidden, and lets it go after a while", () => {
    const two = new TwoHands();
    two.tell([holds()], 0);
    for (let i = 1; i < 10; i++) two.tell([holds(), strokes(110 - 10 * i)], i * PICTURE);
    let told = two.tell([strokes(10)], 10 * PICTURE);
    expect(told.hidden).toBe(true);
    for (let i = 11; i < 80; i++) told = two.tell([strokes(10)], i * PICTURE);
    expect(told.hidden).toBe(false);
    expect(told.holding).toBeUndefined();
    // and then the hand that is there may hold
    for (let i = 80; i < 110; i++) told = two.tell([strokes(10)], i * PICTURE);
    expect(told.holding).toBeDefined();
  });

  it("knows a hand again that has turned while it was out of sight", () => {
    const two = new TwoHands();
    for (let i = 0; i < 10; i++) two.tell([holds()], i * PICTURE);
    for (let i = 10; i < 14; i++) two.tell([], i * PICTURE);
    const back = { ...strokes(20), right: true };
    // what comes first may still be a mistake
    expect(two.tell([back], 14 * PICTURE).holding).toBeUndefined();
    expect(two.tell([back], 15 * PICTURE).holding).toBe(back);
  });

  it("goes by the skin of a hand that is not found", () => {
    const two = new TwoHands();
    for (let i = 0; i < 10; i++) two.tell([holds()], i * PICTURE);
    for (let i = 10; i < 16; i++) {
      const [mine, other] = [holds(8 * (i - 9)), strokes(500)];
      const told = two.tell([], i * PICTURE, undefined, [other, mine]);
      expect(told.holding).toBeUndefined();
      expect(told.followed).toBe(mine);
    }
    const back = holds(56);
    expect(two.tell([back], 16 * PICTURE).holding).toBe(back);
  });

  it("does not wait long for a hand that only seems to be behind another one", () => {
    const two = new TwoHands();
    for (let i = 0; i < 10; i++) two.tell([holds()], i * PICTURE);
    let i = 10;
    while (i < 60 && !two.tell([strokes(10)], i * PICTURE).holding) i++;
    expect((i - 10) * PICTURE).toBeLessThan(600);
  });

  it("takes a hand that was found twice for one", () => {
    const two = new TwoHands();
    expect(two.tell([holds(), holds(4)], 0).other).toBeUndefined();
  });

  it("does so, too, where it was thought to be bent otherwise, and goes on with whichever is left", () => {
    const again = (x: number) => seen(handOf(1), new Quaternion(), new Vector3(x + 10, -20, -340));
    const two = new TwoHands();
    for (let i = 0; i < 10; i++) two.tell([holds(4 * i)], i * PICTURE);
    for (let i = 10; i < 14; i++) {
      expect(two.tell([again(4 * i), holds(4 * i)], i * PICTURE).other).toBeUndefined();
    }
    for (let i = 14; i < 40; i++) {
      const found = again(4 * i);
      expect(two.tell([found], i * PICTURE).holding).toBe(found);
    }
  });

  it("goes on with the hand that is left once the one that held has gone", () => {
    const two = new TwoHands();
    two.tell([holds(-150)], 0);
    for (let i = 1; i < 10; i++) two.tell([holds(-150), strokes(200)], i * PICTURE);
    let told = two.tell([strokes(200)], 10 * PICTURE);
    expect(told.holding).toBeUndefined();
    for (let i = 11; i < 40; i++) told = two.tell([strokes(200)], i * PICTURE);
    expect(told.holding).toBeDefined();
  });

  it("leaves out the motion of the skin where the other hand lies over it", () => {
    const other = strokes(0);
    const [x, y] = [other.points[10]!, other.points[11]!];
    const flow = Float32Array.from([x, y, 9, 0, x + 600, y, 1, 0]);
    expect([...besides(flow, other)!]).toEqual([...flow.slice(4)]);
  });
});
