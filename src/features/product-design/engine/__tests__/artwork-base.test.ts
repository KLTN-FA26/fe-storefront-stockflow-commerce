import { describe, expect, it } from "vitest";

import { BASE_SHAPES, basePath, baseSize } from "../artwork/base-shape";

import type { ArtCmd } from "../artwork/path";

/** The points of a path, curves sampled. */
function outline(path: ArtCmd[]) {
  const points: { x: number; y: number }[] = [];
  let at = { x: 0, y: 0 };
  for (const cmd of path) {
    if (cmd.c === "Z") continue;
    if (cmd.c === "C")
      for (let i = 1; i < 20; i++) {
        const [t, s] = [i / 20, 1 - i / 20];
        const mix = (a: number, b: number, c: number, d: number) =>
          s ** 3 * a + 3 * s * s * t * b + 3 * s * t * t * c + t ** 3 * d;
        points.push({
          x: mix(at.x, cmd.x1, cmd.x2, cmd.x),
          y: mix(at.y, cmd.y1, cmd.y2, cmd.y),
        });
      }
    at = { x: cmd.x, y: cmd.y };
    points.push(at);
  }
  return points;
}
const inside = (p: { x: number; y: number }, polygon: { x: number; y: number }[]) =>
  polygon.reduce((odd, a, i) => {
    const b = polygon[(i + 1) % polygon.length] ?? a;
    const crosses =
      a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x;
    return crosses ? !odd : odd;
  }, false);

describe("the base under a shape", () => {
  it.each([
    ["circle", 55, 55],
    ["ellipse", 62.23, 46.67],
    ["square", 44, 44],
    ["rounded", 44, 44],
    ["hexagon", 63.05, 54.61],
    ["seal", 59.4, 59.4],
  ] as const)("%s of a 40 × 30 shape is %d × %d", (shape, width, height) => {
    const size = baseSize(shape, 40, 30);
    expect(size.width).toBeCloseTo(width, 1);
    expect(size.height).toBeCloseTo(height, 1);
    expect(Math.abs(size.width - width)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(size.height - height)).toBeLessThanOrEqual(0.01);
  });

  it.each(
    BASE_SHAPES.flatMap((shape) =>
      [
        [40, 30],
        [30, 40],
        [10, 100],
      ].map((s) => [shape, s]),
    ),
  )("%s covers the four corners of a %j shape and is as large as it says", (shape, size) => {
    const [w, h] = size as [number, number];
    const kind = shape as (typeof BASE_SHAPES)[number];
    const points = outline(basePath(kind, w, h));
    for (const x of [-w / 2, w / 2])
      for (const y of [-h / 2, h / 2]) expect(inside({ x, y }, points)).toBe(true);
    const { width, height } = baseSize(kind, w, h);
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(width, 3);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(height, 3);
    expect(Math.max(...xs) + Math.min(...xs)).toBeCloseTo(0, 6);
  });
});
