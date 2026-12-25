import { describe, expect, it } from "vitest";

import { MM, NAME, PRINT, SHEET } from "../nest";

type Point = readonly [number, number];

/** The cut of one piece as points, read back from its path: two arcs about one centre. */
function outline(): Point[] {
  const corners = [...PRINT.cut.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[ALZ])/g)].map(
    ([, x, y]): Point => [Number(x), Number(y)],
  );
  const [a, b, c, d] = corners.filter(([x, y]) => x !== y) as [Point, Point, Point, Point];
  const arc = ([x0, y0]: Point, [x1, y1]: Point): Point[] => {
    const radius = Math.hypot(x0, NAME.centre - y0);
    const [from, to] = [Math.atan2(x0, NAME.centre - y0), Math.atan2(x1, NAME.centre - y1)];
    return Array.from({ length: 41 }, (_, i) => {
      const turn = from + ((to - from) * i) / 40;
      return [radius * Math.sin(turn), NAME.centre - radius * Math.cos(turn)];
    });
  };
  return [...arc(a, b), ...arc(c, d)];
}

function lying(place: string): Point[] {
  const [x, y] = /translate\((\S+) (\S+)\)/.exec(place)!.slice(1).map(Number) as [number, number];
  const side = place.includes("rotate(180)") ? -1 : 1;
  return outline().map(([px, py]) => [x + side * px, y + side * py]);
}

const edges = (shape: Point[]) => shape.map((to, i) => [shape.at(i - 1)!, to] as const);

function inside([x, y]: Point, shape: Point[]): boolean {
  const crossed = edges(shape).filter(
    ([[ax, ay], [bx, by]]) => ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax,
  );
  return crossed.length % 2 === 1;
}

function apart(one: Point[], other: Point[]): number {
  const from = (a: Point[], b: Point[]) =>
    Math.min(
      ...a.flatMap(([x, y]) =>
        edges(b).map(([[ax, ay], [bx, by]]) => {
          const [dx, dy] = [bx - ax, by - ay];
          const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
          const t = Math.max(0, Math.min(1, along));
          return Math.hypot(x - ax - t * dx, y - ay - t * dy);
        }),
      ),
    );
  return Math.min(from(one, other), from(other, one));
}

describe("the pieces on the press sheet", () => {
  const [first, right, , , , below, ,] = SHEET.places.map(lying) as Point[][];

  it("never lie on one another", () => {
    const pieces = SHEET.places.slice(0, 12).map(lying);
    pieces.forEach((piece, i) =>
      pieces.slice(i + 1).forEach((other) => {
        expect(piece.some((point) => inside(point, other))).toBe(false);
        expect(other.some((point) => inside(point, piece))).toBe(false);
      }),
    );
  });

  it("keep the same narrow strip of paper to the piece below and to the turned one beside them", () => {
    for (const other of [below!, right!]) {
      expect(apart(first!, other) / MM).toBeGreaterThan(3.7);
      expect(apart(first!, other) / MM).toBeLessThan(4.4);
    }
  });

  it("are turned half round in every second column", () => {
    expect(SHEET.places.map((place) => place.includes("rotate(180)")).slice(0, 5)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });
});
