import { afterEach, describe, expect, it, vi } from "vitest";

import {
  hasMarks,
  paintMarks,
  type MarksView,
  type SurfaceMarks,
} from "../components/studio/viewer-marks";
import { createSurfaces } from "../engine";
import { bagM, recordingCtx } from "../engine/__tests__/fixtures";

const NOTHING: SurfaceMarks = {
  frames: [],
  landing: false,
  outlines: [],
  guides: [],
  target: null,
};
const COLOURS = { line: "line", halo: "halo", guide: "guide" };
const front = createSurfaces(bagM).byCode.FRONT!;
const box = [
  { x: 10, y: 10 },
  { x: 30, y: 10 },
  { x: 30, y: 20 },
];

afterEach(() => vi.restoreAllMocks());

/** Paints on a canvas that writes down what it is told. */
function painted(marks: Partial<SurfaceMarks>, pxPerMm = 2, view: Partial<MarksView> = {}) {
  const recording = recordingCtx();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    recording.ctx as unknown as null,
  );
  const canvas = document.createElement("canvas");
  const seen = { pxPerMm, dpr: 1, moving: false, ...view };
  paintMarks(canvas, front, { ...NOTHING, ...marks }, seen, COLOURS);
  return { ...recording, canvas };
}

describe("the marks over the 3D product", () => {
  it("knows when there is nothing to draw", () => {
    expect(hasMarks({ ...NOTHING, landing: true })).toBe(false);
    expect(hasMarks({ ...NOTHING, target: { x: 1, y: 1, uprightRad: 0 } })).toBe(true);
    expect(hasMarks({ ...NOTHING, outlines: [{ points: box, dashed: false }] })).toBe(true);
  });

  it("spans the print area as its artwork does, with little more detail than the screen shows", () => {
    const { width, height } = front.flatBounds;
    const longestAt = (pxPerMm: number, view?: Partial<MarksView>) => {
      const { canvas } = painted({ outlines: [{ points: box, dashed: false }] }, pxPerMm, view);
      expect(canvas.width / canvas.height).toBeCloseTo(width / height, 1);
      return Math.max(canvas.width, canvas.height);
    };
    const onScreen = Math.max(width, height);
    expect(longestAt(1)).toBeGreaterThan(onScreen);
    expect(longestAt(1)).toBeLessThan(onScreen * 2);
    expect(longestAt(1, { dpr: 2 }) / longestAt(1)).toBeCloseTo(2, 1);
    // Close up it stops at what a graphics card takes, sooner while the design is changing.
    expect(longestAt(20)).toBe(2048);
    expect(longestAt(20, { moving: true })).toBe(1024);
  });

  it("keeps a line as wide on screen however large the product is shown", () => {
    // 1.5 px on screen: 0.75 mm where a millimetre takes 2 px, 0.375 mm where it takes 4.
    const widthsAt = (pxPerMm: number) =>
      painted({ outlines: [{ points: box, dashed: false }] }, pxPerMm).sets.lineWidth;
    expect(widthsAt(2)).toEqual([2, 0.75]);
    expect(widthsAt(4)).toEqual([1, 0.375]);
  });

  it("puts a light edge under every line, so it reads on any colour", () => {
    const { sets } = painted({
      outlines: [{ points: box, dashed: false }],
      guides: [box.slice(0, 2)],
    });
    expect(sets.strokeStyle).toEqual(["halo", "guide", "halo", "line"]);
  });

  it("fills the part an image would land on, and only dashes the one that may be filled", () => {
    const frame = front.outline();
    expect(painted({ frames: [frame], landing: true }).sets.fillStyle).toEqual(["line"]);
    const open = painted({ frames: [frame] });
    expect(open.sets.fillStyle).toBeUndefined();
    expect(open.calls.filter(([name]) => name === "setLineDash").at(-1)![1]).not.toEqual([]);
  });

  it("draws nothing while the product has no size on screen", () => {
    expect(painted({ outlines: [{ points: box, dashed: false }] }, 0).calls).toEqual([]);
  });
});
