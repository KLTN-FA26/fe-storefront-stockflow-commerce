import { describe, expect, it } from "vitest";

import { createCupSurface } from "../surfaces/cup";
import {
  frameGuides,
  gapClip,
  inFrame,
  onSeam,
  printedClip,
  printFrames,
} from "../surfaces/print-frames";
import type { PrintSurface } from "../surfaces/types";
import type { CupModel, PrintArea } from "../template/schema";
import { cup12oz } from "./fixtures";

// SF-7 (BE `PrintFrames`): where a print layout lets a design print.

/** A band 300 mm round and 100 mm tall, as a cup's unrolled body (only the ranges matter here). */
const band = { code: "BODY", uRange: [0, 300], vRange: [0, 100] } as unknown as PrintSurface;
const face = (code: string) =>
  ({ code, uRange: [0, 200], vRange: [0, 250] }) as unknown as PrintSurface;

describe("printFrames", () => {
  it("one side: one frame frameWidthMm wide, centred on the front; height centred on the band", () => {
    const frames = printFrames(
      { printLayout: "ONE_SIDE", frameWidthMm: 60, frameHeightMm: 80 },
      band,
      "parametric-cup",
    );
    expect(frames.framed).toBe(true);
    expect(frames.windows).toEqual([{ u0: 120, u1: 180, v0: 10, v1: 90 }]);
    expect(
      inFrame(frames, [
        { u: 130, v: 20 },
        { u: 170, v: 80 },
      ]),
    ).toBe(true);
    expect(inFrame(frames, [{ u: 100, v: 50 }])).toBe(false);
  });

  it("two sides: two frames at a quarter and three quarters; the bleed lets an edge reach past", () => {
    const frames = printFrames(
      { printLayout: "TWO_SIDES", frameWidthMm: 60, bleedMm: 3 },
      band,
      "parametric-cup",
    );
    expect(frames.windows.map((w) => (w.u0 + w.u1) / 2)).toEqual([75, 225]);
    expect(inFrame(frames, [{ u: 43, v: 0 }])).toBe(true);
    expect(inFrame(frames, [{ u: 40, v: 0 }])).toBe(false);
  });

  it("all round: the whole band, a seam strip half at each end", () => {
    const frames = printFrames(
      { printLayout: "FULL_WRAP", seamMode: "GAP", seamGapMm: 10 },
      band,
      "parametric-cup",
    );
    expect(frames.framed).toBe(false);
    expect(frames.seam).toEqual({ from: 5, to: 295, mode: "GAP" });
    expect(onSeam(frames, [{ u: 2, v: 50 }])).toBe(true);
    expect(onSeam(frames, [{ u: 150, v: 50 }])).toBe(false);
  });

  it("a bag: one side prints FRONT only, two sides FRONT and BACK", () => {
    expect(printFrames({ printLayout: "ONE_SIDE" }, face("BACK"), "parametric-bag").printed).toBe(
      false,
    );
    expect(printFrames({ printLayout: "TWO_SIDES" }, face("BACK"), "parametric-bag").printed).toBe(
      true,
    );
    expect(printFrames({ printLayout: "ONE_SIDE" }, face("LEFT"), "parametric-bag").printed).toBe(
      false,
    );
    expect(printFrames({ printLayout: "FULL_WRAP" }, face("LEFT"), "parametric-bag").printed).toBe(
      true,
    );
  });

  it("a box: one side prints the lid only, two sides the lid and the front, all round all six", () => {
    const codes = ["TOP", "FRONT", "BACK", "LEFT", "RIGHT", "BOTTOM"];
    const printed = (printLayout: string) =>
      codes.filter((code) => printFrames({ printLayout }, face(code), "parametric-box").printed);
    expect(printed("ONE_SIDE")).toEqual(["TOP"]);
    expect(printed("TWO_SIDES")).toEqual(["TOP", "FRONT"]);
    expect(printed("FULL_WRAP")).toEqual(codes);
  });
});

// Owner decision 2026-12-27: a plastic cup printed all round keeps a gap where the print's two ends meet, on the cup
// and in the print file as on the drawing (screen 10 mm, dry offset 5 mm).
describe("the gap of a cup printed all round", () => {
  const wall = createCupSurface(
    cup12oz.model as CupModel,
    cup12oz.printAreas[0] as PrintArea,
    "RECT_MEDIAN",
  );
  const [u0, u1] = wall.uRange;
  const [v0, v1] = wall.vRange;
  const framesOf = (rules: object) =>
    printFrames({ printLayout: "FULL_WRAP", ...rules }, wall, "parametric-cup");
  const spanOf = (path: ReturnType<typeof gapClip>) => {
    const points = path!.flatMap((cmd) => ("x" in cmd ? [cmd] : []));
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  };
  const x = (u: number) => wall.toFlat(u, v0).x;
  const y = (v: number) => wall.toFlat(u0, v).y;
  const close = (span: number[], wanted: number[]) =>
    span.forEach((value, i) => expect(value).toBeCloseTo(wanted[i]!, 6));

  it("prints the band but half the gap at each end, by the method's own gap", () => {
    for (const seamGapMm of [10, 5]) {
      const clip = gapClip(wall, framesOf({ seamMode: "GAP", seamGapMm }));
      close(spanOf(clip), [x(u0 + seamGapMm / 2), x(u1 - seamGapMm / 2), y(v0), y(v1)]);
    }
  });

  it("reaches the bleed above and below, never into the gap", () => {
    const clip = gapClip(wall, framesOf({ seamMode: "GAP", seamGapMm: 10 }), 3);
    close(spanOf(clip), [x(u0 + 5), x(u1 - 5), y(v0 - 3), y(v1 + 3)]);
  });

  it("is on the finished product too, also where the print is lower than the band", () => {
    const whole = printedClip(wall, framesOf({ seamMode: "GAP", seamGapMm: 10 }));
    close(spanOf(whole), [x(u0 + 5), x(u1 - 5), y(v0), y(v1)]);
    const low = framesOf({ seamMode: "GAP", seamGapMm: 10, frameHeightMm: 40, bleedMm: 2 });
    const middle = (v0 + v1) / 2;
    close(spanOf(printedClip(wall, low)), [x(u0 + 5), x(u1 - 5), y(middle - 22), y(middle + 22)]);
  });

  it("is a plastic cup's only: a paper cup's edges are glued one over the other", () => {
    for (const seamMode of ["GLUE", "OVERLAP"]) {
      const frames = framesOf({ seamMode, seamGapMm: 13 });
      expect(gapClip(wall, frames)).toBeNull();
      expect(printedClip(wall, frames)).toBeNull();
    }
    expect(gapClip(wall, framesOf({}))).toBeNull();
  });

  it("keeps the safe line clear of the strip that does not print, as BE measures it", () => {
    for (const seamMode of ["GAP", "GLUE"]) {
      const { safe } = frameGuides(wall, framesOf({ seamMode, seamGapMm: 10, safeSideMm: 3 }));
      close(spanOf(safe[0]!), [x(u0 + 8), x(u1 - 8), y(v0), y(v1)]);
    }
  });
});
