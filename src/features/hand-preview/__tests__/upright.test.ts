import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { turned } from "../engine/steady";
import { leaning, Upright } from "../engine/upright";

import { chance } from "./made-up-hand";

const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const DT = 1 / 30;
/** Some hand, which is nowhere near upright itself. */
const HAND = new Quaternion().setFromAxisAngle(new Vector3(1, 2, 0.5).normalize(), 1.1);
const by = (axis: Vector3, angle: number) => axis.clone().multiplyScalar(angle);
const leanOf = (turn: Quaternion) => leaning(Y.clone().applyQuaternion(turn));

describe("how a held thing stands", () => {
  it("is upright and looks the way it is told while it is taken up", () => {
    const turn = new Upright().take(HAND, 0.4);
    expect(leanOf(turn).length()).toBeLessThan(1e-6);
    const front = Z.clone().applyQuaternion(turn);
    expect(Math.atan2(front.x, front.z)).toBeCloseTo(0.4, 6);
  });

  it("tips with the fingers that grip it", () => {
    const upright = new Upright();
    upright.take(HAND, 0);
    let lean = new Vector3();
    // a cup poured out within half a second
    for (let i = 1; i <= 15; i++)
      lean = leanOf(upright.gripped(turned(HAND.clone(), by(Z, 0.08 * i)), DT, 1));
    expect(lean.z).toBeGreaterThan(1);
    expect(lean.z).toBeLessThan(1.25);
    expect(Math.abs(lean.x)).toBeLessThan(0.05);
  });

  it("is set upright again when it leans a little, and stays tipped where that was meant", () => {
    const [little, much] = [0.12, 0.9].map((angle) => {
      const upright = new Upright();
      upright.take(HAND, 0);
      let turn = HAND;
      for (let i = 1; i <= 15; i++) {
        turn = turned(HAND.clone(), by(Z, (angle * i) / 15));
        upright.gripped(turn, DT, 1);
      }
      let lean = 0;
      for (let i = 0; i < 90; i++) lean = leanOf(upright.gripped(turn, DT, 1)).length();
      return lean;
    }) as [number, number];
    expect(little).toBeLessThan(0.01);
    expect(much).toBeGreaterThan(0.8);
  });

  it("leans little with the bed it lies on, more with one that is tilted, and never so far that it would slide off", () => {
    const after = (slope: Vector3) => {
      const upright = new Upright();
      upright.take(HAND, 0);
      upright.carried(HAND, DT, new Vector3());
      let lean = new Vector3();
      for (let i = 0; i < 60; i++) lean = leanOf(upright.carried(HAND, DT, slope));
      return lean;
    };
    expect(after(by(X, 0.02)).length()).toBeLessThan(0.004);
    expect(after(by(X, 0.2)).x).toBeGreaterThan(0.04);
    expect(after(by(X, 0.2)).x).toBeLessThan(0.08);
    expect(after(by(X, 0.5)).x).toBeGreaterThan(0.22);
    expect(after(by(Z, 1.1)).length()).toBeLessThan(0.43);
  });

  it("lies still on a hand of which the slope is told with a tremble", () => {
    const upright = new Upright();
    upright.take(HAND, 0);
    const normal = chance(3);
    const told = 0.025;
    let most = 0;
    let last = new Vector3();
    for (let i = 0; i < 200; i++) {
      const slope = new Vector3(0.15 + told * normal(), 0, told * normal());
      const lean = leanOf(upright.carried(HAND, DT, slope));
      if (i > 60) most = Math.max(most, lean.distanceTo(last));
      last = lean;
    }
    expect(most).toBeLessThan(0.4 * told);
  });

  it("is not tipped over by a hand that opens under it", () => {
    const upright = new Upright();
    upright.take(HAND, 0);
    // the hand comes from upright to level: at first its slope is no slope of what stands on it
    let most = 0;
    for (let i = 0; i < 20; i++)
      most = Math.max(most, leanOf(upright.carried(HAND, DT, by(X, 1.4 - 0.07 * i))).length());
    expect(most).toBeLessThan(0.3);
    expect(upright.carried(HAND, DT, undefined).angleTo(new Quaternion())).toBeLessThan(0.4);
  });

  it("turns round with the hand it stands on, but not with its tremble", () => {
    const upright = new Upright();
    upright.take(HAND, 0);
    const wayOf = (turn: Quaternion) => {
      const front = Z.clone().applyQuaternion(turn);
      return Math.atan2(front.x, front.z);
    };
    let most = 0;
    for (let i = 0; i < 30; i++) {
      const hand = turned(HAND.clone(), by(Y, i % 2 ? 0.05 : -0.05));
      most = Math.max(most, Math.abs(wayOf(upright.carried(hand, DT, new Vector3()))));
    }
    expect(most).toBeLessThan(0.02);
    let way = 0;
    for (let i = 0; i < 60; i++) {
      const hand = turned(HAND.clone(), by(Y, Math.min(0.04 * i, 0.8)));
      way = wayOf(upright.carried(hand, DT, new Vector3()));
    }
    expect(way).toBeGreaterThan(0.65);
    expect(way).toBeLessThan(0.95);
  });
});
