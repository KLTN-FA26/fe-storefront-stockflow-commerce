import { describe, expect, it } from "vitest";

import { ArtPathError, bendArt, parseArtPath, traceArt, transformArt } from "../artwork/path";

describe("parseArtPath", () => {
  it("reads the canonical form the backend writes", () => {
    expect(parseArtPath("M 0 0 L 10 0.5 C 1 2 3 4 -5 6 Z")).toEqual([
      { c: "M", x: 0, y: 0 },
      { c: "L", x: 10, y: 0.5 },
      { c: "C", x1: 1, y1: 2, x2: 3, y2: 4, x: -5, y: 6 },
      { c: "Z" },
    ]);
  });

  it("gives the same commands for the same string without reading it twice", () => {
    expect(parseArtPath("M 0 0 L 1 1 Z")).toBe(parseArtPath("M 0 0 L 1 1 Z"));
  });

  it.each([
    ["relative commands", "m 0 0 L 1 1 Z"],
    ["commands outside M L C Z", "M 0 0 H 5 Z"],
    ["a number that is not one", "M 0 NaN L 1 1 Z"],
    ["a path that does not start with M", "L 0 0 L 1 1 Z"],
    ["a missing coordinate", "M 0 0 L 1 Z"],
    ["nothing", ""],
    ["an exponent", "M 0 0 L 1e3 0 Z"],
    ["text after the path", "M 0 0 Z <script>"],
  ])("refuses %s", (_what, d) => {
    expect(() => parseArtPath(d)).toThrow(ArtPathError);
  });
});

describe("drawing and moving a path", () => {
  const path = parseArtPath("M 0 0 L 10 0 C 1 2 3 4 5 6 Z");

  it("replays each command on a context", () => {
    const calls: unknown[][] = [];
    const log =
      (name: string) =>
      (...args: number[]) =>
        void calls.push([name, ...args]);
    traceArt(
      {
        beginPath: log("begin"),
        moveTo: log("M"),
        lineTo: log("L"),
        bezierCurveTo: log("C"),
        closePath: log("Z"),
      },
      path,
    );
    expect(calls).toEqual([["begin"], ["M", 0, 0], ["L", 10, 0], ["C", 1, 2, 3, 4, 5, 6], ["Z"]]);
  });

  it("maps every point, control points too", () => {
    expect(transformArt(path, [2, 0, 0, 3, 1, -1])).toEqual([
      { c: "M", x: 1, y: -1 },
      { c: "L", x: 21, y: -1 },
      { c: "C", x1: 3, y1: 5, x2: 7, y2: 11, x: 11, y: 17 },
      { c: "Z" },
    ]);
  });
});

describe("bendArt", () => {
  const r = 100;
  const bend = (x: number, y: number) => ({
    x: (r - y) * Math.sin(x / r),
    y: -(r - y) * Math.cos(x / r),
  });
  const off = (path: ReturnType<typeof bendArt>, radius: number) => {
    let worst = 0;
    let last: { x: number; y: number } | undefined;
    for (const cmd of path) {
      if (cmd.c !== "M" && cmd.c !== "L") continue;
      if (last && cmd.c === "L")
        worst = Math.max(
          worst,
          Math.abs(Math.hypot((last.x + cmd.x) / 2, (last.y + cmd.y) / 2) - radius),
        );
      last = cmd;
    }
    return worst;
  };

  it("bends a long straight line onto the arc within a hundredth of a millimetre", () => {
    const bent = bendArt(parseArtPath("M -30 0 L 30 0 Z"), bend);
    expect(bent.every((cmd) => cmd.c !== "C")).toBe(true);
    expect(off(bent.slice(0, 61), r)).toBeLessThanOrEqual(0.01);
  });

  it("bends the closing edge too: it is a line like the others", () => {
    const bent = bendArt(parseArtPath("M -30 0 L -30 1 L 30 1 L 30 0 Z"), bend);
    const last = bent.at(-2);
    expect(bent.at(-1)).toEqual({ c: "Z" });
    if (last?.c !== "L") throw new Error("the closing edge was not divided");
    const start = bend(-30, 0);
    expect(Math.hypot(last.x - start.x, last.y - start.y)).toBeLessThanOrEqual(1.001);
  });

  it("keeps a small round corner round", () => {
    const k = 0.5 * 0.5523;
    const bent = bendArt(
      parseArtPath(`M 0.5 0 C 0.5 ${k.toFixed(4)} ${k.toFixed(4)} 0.5 0 0.5 Z`),
      (x, y) => ({ x, y }),
    );
    expect(
      off(
        bent
          .slice(0, -1)
          .filter((c) => c.c !== "Z")
          .slice(0, 5),
        0.5,
      ),
    ).toBeLessThan(0.02);
    expect(bent.length).toBeGreaterThan(5);
  });

  it("divides finer when the element is enlarged", () => {
    const line = parseArtPath("M 0 0 L 10 0 Z");
    expect(bendArt(line, bend, 4).length).toBeGreaterThan(3 * bendArt(line, bend).length);
  });
});
