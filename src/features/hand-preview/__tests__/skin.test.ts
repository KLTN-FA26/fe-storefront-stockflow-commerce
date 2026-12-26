import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { limbsOf, toPicture } from "../engine/hand";
import { HandPoser } from "../engine/pose";
import { Skin, type RawHand } from "../engine/skin";

import { handOf, LENS, seen } from "./made-up-hand";

import type { SmallPicture } from "../engine/room";

const [W, H] = [320, 180];
const hand = seen(handOf(0.4), new Quaternion(), new Vector3(0, 30, -430));
const { points: joints } = new HandPoser().pose(hand, LENS, 1, 0.033);
const limbs = limbsOf(joints, 1).slice(0, 25);

/** What the tracker would say of it when it has gone by this many pixels of the small picture. */
const raw = (x = 0, y = 0): RawHand => {
  const points = new Float32Array(63);
  for (let i = 0; i < 21; i++) {
    points[3 * i] = hand.points[2 * i]! / LENS.width + x / W;
    points[3 * i + 1] = hand.points[2 * i + 1]! / LENS.height + y / H;
  }
  return { points, shape: hand.shape, right: true, score: 1 };
};

/** The small picture of it: patterned skin before a grey wall; without a hand the wall alone. */
function picture(x = 0, y = 0, there = true): SmallPicture {
  const data = new Uint8ClampedArray(4 * W * H).fill(255);
  const scale = LENS.width / W;
  const lines = limbs.map(({ from, to, fromRadius }) => ({
    a: toPicture(from, LENS).map((v) => v / scale) as [number, number],
    b: toPicture(to, LENS).map((v) => v / scale) as [number, number],
    r: ((fromRadius / -from.z) * LENS.focal) / scale,
  }));
  for (let row = 0; row < H; row++)
    for (let col = 0; col < W; col++) {
      const [u, v] = [col - x, row - y];
      const inside =
        there &&
        lines.some(({ a, b, r }) => {
          const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
          const along = ((u - a[0]) * dx + (v - a[1]) * dy) / Math.max(dx * dx + dy * dy, 1e-6);
          const t = Math.min(Math.max(along, 0), 1);
          return Math.hypot(u - a[0] - t * dx, v - a[1] - t * dy) < r;
        });
      const shade = 16 * Math.sin(u / 3.1 + v / 7) + 14 * Math.sin(v / 2.7 - u / 9);
      const o = 4 * (row * W + col);
      data.set(inside ? [178 + shade, 128 + shade, 100 + shade] : [150, 152, 155], o);
    }
  return { data, width: W, height: H };
}

describe("the skin of a hand", () => {
  it("shows how the hand went since the picture before", () => {
    const skin = new Skin();
    skin.see(picture(), [raw()]);
    const now = raw(3, -2);
    expect(skin.see(picture(3, -2), [now])).toEqual([]);
    const { places, across } = now.flow!;
    expect(across).toBe(W);
    expect(places.length / 4).toBeGreaterThan(20);
    const ways = [2, 3].map((k) =>
      Array.from(places)
        .filter((_, i) => i % 4 === k)
        .sort((a, b) => a - b),
    );
    expect(ways[0]![ways[0]!.length >> 1]).toBeCloseTo(3, 0);
    expect(ways[1]![ways[1]!.length >> 1]).toBeCloseTo(-2, 0);
  });

  it("is followed where the tracker does not find the hand, for a while", () => {
    const skin = new Skin();
    skin.see(picture(), [raw()]);
    skin.see(picture(2, 1), [raw(2, 1)]);
    let pictures = 0;
    for (let i = 2; i < 30; i++) {
      const [lost] = skin.see(picture(2 * i, i), []);
      if (!lost) break;
      pictures++;
      const should = raw(2 * i, i);
      expect(Math.abs(lost.points[27]! - should.points[27]!) * W).toBeLessThan(1.5);
      expect(Math.abs(lost.points[28]! - should.points[28]!) * H).toBeLessThan(1.5);
    }
    expect(pictures).toBeGreaterThan(8);
    expect(pictures).toBeLessThan(16);
  });

  it("is not seen in a wall that the hand has left", () => {
    const skin = new Skin();
    skin.see(picture(), [raw()]);
    expect(skin.see(picture(), [])).toHaveLength(1);
    expect(skin.see(picture(0, 0, false), [])).toEqual([]);
  });

  it("belongs to a hand that is found again, not to a second one", () => {
    const skin = new Skin();
    skin.see(picture(), [raw()]);
    skin.see(picture(2, 0), []);
    expect(skin.see(picture(4, 0), [raw(4, 0)])).toEqual([]);
  });
});
