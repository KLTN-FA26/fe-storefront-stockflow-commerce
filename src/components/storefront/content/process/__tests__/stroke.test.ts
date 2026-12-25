import { describe, expect, it } from "vitest";

import { dabOf, middleOf, outlineOf, stretchOf } from "../stroke";
import { ACROSS, HELD, HOLDS, PIECES, WINDOW } from "../way";

/** The places an outline goes through; those its curves only lean towards are left out. */
const places = (path: string) =>
  Array.from(path.matchAll(/[MLQ]([^MLQZ]+)/g), ([, part]) => {
    const [x, y] = part!.trim().split(/\s+/).slice(-2).map(Number);
    return [x!, y!] as const;
  });
const heights = (path: string) => places(path).map(([, y]) => y);
/** The left and the right edge of an outline at one height. */
const edgesAt = (path: string, height: number) => {
  const all = places(path);
  const crossed = all.flatMap(([x, y], i) => {
    const [nextX, nextY] = all[(i + 1) % all.length]!;
    if (y > height === nextY > height) return [];
    return [x + ((nextX - x) * (height - y)) / (nextY - y)];
  });
  return [Math.min(...crossed), Math.max(...crossed)] as const;
};

describe("a stroke", () => {
  const straight = middleOf([
    [3, 0, 2],
    [3, 20, 2],
  ]);

  it("begins and ends where it is told to", () => {
    const line = middleOf([
      [0, 0, 1],
      [6, 10, 2],
      [0, 20, 1],
    ]);
    expect(line[0]).toEqual([0, 0, 1]);
    expect(line.at(-1)).toEqual([0, 20, 1]);
  });

  it("is as wide as it is pressed", () => {
    const [left, right] = edgesAt(outlineOf(straight), 10);
    expect(left).toBeCloseTo(2, 1);
    expect(right).toBeCloseTo(4, 1);
  });

  it("ends round where the brush is lifted", () => {
    const path = dabOf(straight, 5, 15);
    expect(Math.min(...heights(path))).toBeCloseTo(5, 1);
    expect(Math.max(...heights(path))).toBeCloseTo(15, 1);
    const [left, right] = edgesAt(path, 14.9);
    expect(right - left).toBeLessThan(1.5);
  });

  it("reaches over both ends of its window, counted from the window's top", () => {
    const path = stretchOf(straight, 5, 15);
    expect(Math.min(...heights(path))).toBeLessThan(0);
    expect(Math.max(...heights(path))).toBeGreaterThan(10);
  });
});

describe("the line of the page", () => {
  it("is drawn in every window", () => {
    [ACROSS, ...PIECES, ...HELD.parts, ...HELD.bridges].forEach((path: string) => {
      expect(path).not.toMatch(/NaN|undefined|Infinity/);
      expect(places(path).length).toBeGreaterThan(4);
    });
  });

  it("goes on in each window where it left the one above", () => {
    PIECES.slice(1).forEach((path, i) => {
      const [left, right] = edgesAt(PIECES[i]!, WINDOW.high);
      const [nextLeft, nextRight] = edgesAt(path, 0);
      expect(Math.abs(nextLeft - left)).toBeLessThan(0.05);
      expect(Math.abs(nextRight - right)).toBeLessThan(0.05);
    });
  });

  it("stops at every cause, and what closes the gap reaches under both its ends", () => {
    HOLDS.at.forEach((at, i) => {
      const [above, below] = [HELD.parts[i]!, HELD.parts[i + 1]!];
      const middle = at * WINDOW.high;
      const [stop, start] = [Math.max(...heights(above)), Math.min(...heights(below))];
      expect(stop).toBeLessThan(middle);
      expect(start).toBeGreaterThan(middle);
      expect(Math.min(...heights(HELD.bridges[i]!))).toBeLessThan(stop);
      expect(Math.max(...heights(HELD.bridges[i]!))).toBeGreaterThan(start);
    });
  });
});
