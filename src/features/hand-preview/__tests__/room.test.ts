import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { limbsOf, toPicture } from "../engine/hand";
import { HandPoser } from "../engine/pose";
import { readLight, type SmallPicture } from "../engine/room";

import { handOf, LENS, seen } from "./made-up-hand";

const SKIN = [0.47, 0.3, 0.215] as const;
const [W, H] = [320, 180];
const pose = new HandPoser().pose(
  seen(handOf(0.5), new Quaternion(), new Vector3(0, 40, -330)),
  LENS,
  1,
  0.033,
);
const limbs = limbsOf(pose.points, 1);

/** A small picture, not mirrored, of the hand in the light of one lamp, before a wall that shows this grey. */
function litBy(
  lamp: Vector3,
  level: number,
  colour: readonly [number, number, number],
  wall = 20,
): SmallPicture {
  const data = new Uint8ClampedArray(W * H * 4).fill(wall);
  const near = new Float32Array(W * H).fill(Infinity);
  const flat = limbs.map(({ from, to, fromRadius, toRadius }) => ({
    a: toPicture(from, LENS),
    b: toPicture(to, LENS),
    r: ((fromRadius + toRadius) / 2) * (LENS.focal / -from.z),
    z: -from.z,
  }));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [px, py] = [LENS.width - 4 * (x + 0.5), 4 * (y + 0.5)];
      for (const { a, b, r, z } of flat) {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const t = Math.min(
          Math.max(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0),
          1,
        );
        const [ox, oy] = [(px - a[0] - t * dx) / r, (py - a[1] - t * dy) / r];
        const d = Math.hypot(ox, oy);
        const deep = z - r * Math.sqrt(Math.max(1 - d * d, 0));
        const o = y * W + x;
        if (d >= 1 || deep >= near[o]!) continue;
        near[o] = deep;
        const n = new Vector3(ox, -oy, Math.sqrt(1 - d * d));
        const light = level * (0.6 + 0.4 * n.dot(lamp));
        SKIN.forEach((s, k) => {
          const c = Math.min(s * light * colour[k]!, 1);
          data[4 * o + k] = 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
        });
      }
    }
  return { data, width: W, height: H };
}

describe("the room's light, read off the hand", () => {
  it("is brighter in a brighter room", () => {
    const up = new Vector3(0, 1, 0);
    const [dim, bright] = [0.4, 0.8].map((level) =>
      readLight(litBy(up, level, [1, 1, 1]), limbs, LENS, pose.palm.turn)!,
    );
    expect(bright!.base.y / dim!.base.y).toBeGreaterThan(1.7);
    expect(bright!.base.y / dim!.base.y).toBeLessThan(2.3);
  });

  it("comes from the side that is lit", () => {
    const from = (lamp: Vector3) =>
      readLight(litBy(lamp, 0.7, [1, 1, 1]), limbs, LENS, pose.palm.turn)!.toward;
    expect(from(new Vector3(0, 1, 0)).y).toBeGreaterThan(0.6);
    expect(from(new Vector3(0.9, 0.4, 0.17)).x).toBeGreaterThan(
      from(new Vector3(-0.9, 0.4, 0.17)).x,
    );
  });

  it("takes on the lamp's colour in part", () => {
    const { base } = readLight(
      litBy(new Vector3(0, 1, 0), 0.6, [1.15, 1, 0.7]),
      limbs,
      LENS,
      pose.palm.turn,
    )!;
    expect(base.x).toBeGreaterThan(base.y);
    expect(base.y).toBeGreaterThan(base.z);
  });

  it("has the colour of the room's own whites rather than the skin's", () => {
    const yellow = [1.15, 1, 0.7] as const;
    const [alone, walled] = [20, 200].map(
      (wall) =>
        readLight(litBy(new Vector3(0, 1, 0), 0.6, yellow, wall), limbs, LENS, pose.palm.turn)!
          .base,
    ) as [Vector3, Vector3];
    expect(alone.x / alone.z).toBeGreaterThan(1.2);
    expect(walled.x / walled.z).toBeLessThan(1.1);
    // how bright paper is stays the skin's to tell
    expect(walled.y / alone.y).toBeGreaterThan(0.9);
    expect(walled.y / alone.y).toBeLessThan(1.1);
  });

  it("is not taken for dim because part of the hand lies in its own shade", () => {
    const lit = litBy(new Vector3(0, 1, 0), 0.6, [1, 1, 1]);
    const shaded = { ...lit, data: lit.data.slice() };
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (y % 12 < 4) for (let k = 0; k < 3; k++) shaded.data[4 * (y * W + x) + k]! *= 0.6;
    const [free, own] = [lit, shaded].map(
      (picture) => readLight(picture, limbs, LENS, pose.palm.turn)!.base.y,
    ) as [number, number];
    // a third of it at a third of the light
    expect(own / free).toBeGreaterThan(0.84);
  });

  it("says nothing of a hand it cannot see", () => {
    const dark = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
    expect(readLight(dark, limbs, LENS, pose.palm.turn)).toBeUndefined();
  });
});
