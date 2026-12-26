import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { HandPoser } from "../engine/pose";
import { turnBetween } from "../engine/steady";

import { chance, handOf, knucklesOf, LENS, seen } from "./made-up-hand";

const DEG = 180 / Math.PI;

describe("the hand's place from one picture", () => {
  it("finds a hand anywhere in the picture to a few millimetres and degrees", () => {
    const normal = chance();
    const off: { place: number; turn: number }[] = [];
    for (let i = 0; i < 60; i++) {
      const turn = new Quaternion(normal(), normal(), normal(), normal()).normalize();
      const place = new Vector3(normal() * 70, normal() * 40, -480 + normal() * 60);
      const local = handOf(0.1);
      const pose = new HandPoser().pose(
        seen(local, turn, place, { pixels: 1.2, depth: 3, normal }),
        LENS,
        1,
        0.033,
      );
      const truth = knucklesOf(local).applyQuaternion(turn).add(place);
      off.push({
        place: pose.palm.position.distanceTo(truth),
        turn: turnBetween(turn, pose.palm.turn).length() * DEG,
      });
    }
    const middle = (of: "place" | "turn") => off.map((o) => o[of]).sort((a, b) => a - b)[30]!;
    expect(middle("place")).toBeLessThan(6);
    expect(middle("turn")).toBeLessThan(5);
  });

  it("keeps every point on its own pixel", () => {
    const hand = seen(handOf(0), new Quaternion(), new Vector3(80, -30, -420));
    const { points } = new HandPoser().pose(hand, LENS, 1, 0.033);
    points.forEach((p, i) => {
      expect(LENS.width / 2 + (LENS.focal * p.x) / -p.z).toBeCloseTo(hand.points[2 * i]!, 2);
      expect(LENS.height / 2 - (LENS.focal * p.y) / -p.z).toBeCloseTo(hand.points[2 * i + 1]!, 2);
    });
  });

  it("takes a hand that is to bear something as open to the top, even when the tracker has it the other way round", () => {
    // fingers to the left, the palm up, seen from its edge
    const turn = new Quaternion().setFromUnitVectors(
      new Vector3(0, 0, 1),
      new Vector3(0, 1, 0.05).normalize(),
    );
    const hand = seen(handOf(0.95), turn, new Vector3(0, -40, -450));
    const mistaken = { ...hand, shape: hand.shape.map((v, i) => (i % 3 === 2 ? -v : v)) };
    const up = (open: boolean) =>
      new Vector3(0, 0, 1).applyQuaternion(
        new HandPoser().pose(mistaken, LENS, 1, 0.033, open).palm.turn,
      ).y;
    expect(up(false)).toBeLessThan(0);
    expect(up(true)).toBeGreaterThan(0.7);
  });
});
