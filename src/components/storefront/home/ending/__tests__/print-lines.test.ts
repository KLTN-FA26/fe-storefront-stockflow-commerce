import { describe, expect, it, vi } from "vitest";

import { CUP_INKS, drawCupArtwork, HILLS, MASTER_EDGES } from "../../../cup-print/artwork";
import { ARTWORK_ASPECT } from "../../cup-demo-artwork";
import { ORDER_BAND, STRETCHES } from "../order-band";
import { PRINT } from "../print-lines";

vi.mock("../../../cup-print/fonts", () => ({ CUP_FACE: "sans-serif" }));

type Point = readonly [x: number, y: number];

/** The width of the cup's front in the print's own millimetres, and here. */
const FRONT = 117.81;
const WIDE = 100;
const HIGH = (2 * WIDE) / ARTWORK_ASPECT;

const numbers = (text: string) => (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

/** What the cup's own print draws on one front, in the unit of the lines. */
function onTheCup(edition: "noel" | "thuong") {
  const paths: Point[][] = [];
  const suns: number[][] = [];
  const add = (x: number, y: number) =>
    paths.at(-1)?.push([(x / FRONT) * WIDE, (y / FRONT) * WIDE]);
  const own: Record<string, unknown> = {
    beginPath: () => paths.push([]),
    moveTo: add,
    lineTo: add,
    ellipse: (...all: number[]) => suns.push(all.slice(0, 4).map((mm) => (mm / FRONT) * WIDE)),
    measureText: () => ({ width: 1, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 1 }),
  };
  const ctx = new Proxy(own, { get: (from, key: string) => (key in from ? from[key] : () => {}) });
  const canvas = { width: WIDE, height: HIGH, getContext: () => ctx };
  drawCupArtwork(
    canvas as unknown as HTMLCanvasElement,
    CUP_INKS[edition][0]!.colour,
    "A",
    edition,
  );
  return { paths, suns };
}

/** The middle of every curve of a path: the knots lie on the edge by themselves, between them it could stray. */
function middles(path: string): Point[] {
  const found: Point[] = [];
  let from: Point = [0, 0];
  for (const [, letter, rest] of path.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const values = numbers(rest ?? "");
    const step = letter === "C" ? 6 : 2;
    for (let i = 0; i < values.length; i += step) {
      const points = values.slice(i, i + step);
      const to = points.slice(-2) as unknown as Point;
      if (letter === "C") {
        const at = (axis: 0 | 1) =>
          (from[axis] + 3 * points[axis]! + 3 * points[axis + 2]! + to[axis]) / 8;
        found.push([at(0), at(1)]);
      }
      from = to;
    }
  }
  return found;
}

/** How many pieces a path has. */
const pieces = (path: string) =>
  [...path.matchAll(/([MLCZ])([^MLCZ]*)/g)].reduce(
    (sum, [, letter, rest]) =>
      sum + Math.max(1, numbers(rest ?? "").length / (letter === "C" ? 6 : 2)),
    0,
  );

const onTheEdgeOf = (shares: readonly number[], [x, y]: Point) => {
  const turn = (x / WIDE - 0.5) * 2 * Math.PI;
  const [crest, foot] = [MASTER_EDGES.crest(turn), MASTER_EDGES.foot(turn)];
  return Math.min(...shares.map((share) => Math.abs(HIGH * (crest + (foot - crest) * share) - y)));
};

describe("the print as wide as the window", () => {
  it("has the cup's own star", () => {
    const star = onTheCup("noel").paths.find((path) => path.length === 16);
    const here = numbers(PRINT.star);
    expect(here).toHaveLength(32);
    star!.forEach(([x, y], index) => {
      expect(here[index * 2]).toBeCloseTo(x, 1);
      expect(here[index * 2 + 1]).toBeCloseTo(y, 1);
    });
  });

  it("has the cup's own sun with the inks of every day", () => {
    const { cx, cy, r } = PRINT.sun;
    onTheCup("thuong").suns[0]!.forEach((value, index) =>
      expect([cx, cy, r, r][index]).toBeCloseTo(value, 1),
    );
  });

  it.each([
    ["paper", [...HILLS.light, 0]],
    ["second", HILLS.second.flat()],
    ["ink", HILLS.ground.flat()],
  ] as const)("keeps to the cup's hills between the knots too: %s", (colour, shares) => {
    // The paper's own foot lies under the picture.
    const points = PRINT[colour].flatMap(middles).filter(([, y]) => y < HIGH * 0.8165);
    expect(points.length).toBeGreaterThan(30);
    // A window 1853 wide shows a hundred of these: within a pixel.
    for (const point of points) expect(onTheEdgeOf(shares, point)).toBeLessThan(0.054);
  });

  it("is made of paths the browser fills with what it has built while loading", () => {
    const all = [...PRINT.paper, ...PRINT.second, ...PRINT.ink, PRINT.star, ...ORDER_BAND.paper];
    for (const path of all) expect(pieces(path)).toBeLessThan(50);
  });
});

describe("the order's time", () => {
  it("runs past the edges of the widest window", () => {
    const across = numbers(ORDER_BAND.paper.join("")).filter((_, index) => index % 2 === 0);
    expect(Math.min(...across)).toBe(-100);
    expect(Math.max(...across)).toBe(200);
  });

  it("has a seam right before the words of every stretch", () => {
    // Both edges of a seam, straight down the band.
    const seams = ORDER_BAND.seams.map((seam) => {
      const across = [...new Set(numbers(seam).filter((_, index) => index % 2 === 0))];
      expect(across).toHaveLength(2);
      return Math.max(...across);
    });
    expect(seams).toHaveLength(STRETCHES.length);
    seams.forEach((seam, index) => {
      expect(seam).toBeLessThan(STRETCHES[index]!);
      expect(seam).toBeGreaterThan(STRETCHES[index]! - 3);
    });
  });
});
