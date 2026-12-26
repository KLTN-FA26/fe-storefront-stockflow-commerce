import { describe, expect, it } from "vitest";

import { inFrame, onSeam, printFrames } from "../surfaces/print-frames";
import type { PrintSurface } from "../surfaces/types";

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
