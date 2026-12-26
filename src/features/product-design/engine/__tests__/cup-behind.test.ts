import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { createCupSurface } from "../surfaces/cup";
import { cupBehind, unionRect } from "../surfaces/cup-behind";
import { printFrames } from "../surfaces/print-frames";
import type { CupModel, PrintArea } from "../template/schema";
import { pictureCamera } from "../viewer3d/product-picture";
import { cup12oz } from "./fixtures";

const model = cup12oz.model as CupModel;
const area = cup12oz.printAreas[0] as PrintArea;
const rect = createCupSurface(model, area, "RECT_MEDIAN");
const fan = createCupSurface(model, area);
/** The box of the cup itself. */
const box = new Box3(
  new Vector3(-model.topDiameterMm / 2, 0, -model.topDiameterMm / 2),
  new Vector3(model.topDiameterMm / 2, model.heightMm, model.topDiameterMm / 2),
);
const { camera, extent } = pictureCamera(box);

const oneSide = printFrames({ printLayout: "ONE_SIDE", frameWidthMm: 60 }, rect, "parametric-cup");
const twoSides = printFrames(
  { printLayout: "TWO_SIDES", frameWidthMm: 60 },
  rect,
  "parametric-cup",
);
const wrap = printFrames({ printLayout: "FULL_WRAP" }, rect, "parametric-cup");

/** Where a point of the cup lands on the flat sheet, through the picture's own camera. */
function onSheet(placed: { x: number; y: number; width: number; height: number }, p: Vector3) {
  const seen = p.clone().project(camera);
  return {
    x: placed.x + ((seen.x + 1) / 2) * placed.width,
    y: placed.y + ((1 - seen.y) / 2) * placed.height,
  };
}
/** The point of the wall `v` down the slant, `angle` round from the front. */
function onWall(v: number, angle: number) {
  const taper = (model.topDiameterMm - model.bottomDiameterMm) / 2;
  const slant = Math.hypot(model.heightMm, taper);
  const r = model.topDiameterMm / 2 - (v * taper) / slant;
  return new Vector3(r * Math.sin(angle), model.heightMm * (1 - v / slant), r * Math.cos(angle));
}
const middle = (rect.vRange[0] + rect.vRange[1]) / 2;

describe("the picture of the cup behind the frame", () => {
  it("shows the whole cup: every corner of its box is inside the picture", () => {
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y]) {
        const seen = new Vector3(x, y, 0).project(camera);
        expect(Math.abs(seen.x)).toBeLessThan(1);
        expect(Math.abs(seen.y)).toBeLessThan(1);
      }
  });

  it("puts the cup's print band exactly as high as the frame, its middle on the frame's", () => {
    const placed = cupBehind({ model, surface: rect, frames: oneSide, side: 0, extent })!;
    const window = oneSide.windows[0]!;
    const centre = rect.toFlat((window.u0 + window.u1) / 2, middle);
    const front = onSheet(placed, onWall(middle, 0));
    expect(front.x).toBeCloseTo(centre.x, 3);
    expect(front.y).toBeCloseTo(centre.y, 3);

    for (const v of rect.vRange) {
      expect(onSheet(placed, onWall(v, 0)).y).toBeCloseTo(rect.toFlat(0, v).y, 3);
    }
  });

  it("follows the side shown of a two-sided print", () => {
    const axis = (side: number) => {
      const placed = cupBehind({ model, surface: rect, frames: twoSides, side, extent })!;
      return placed.x + placed.width / 2;
    };
    const [u0, u1] = rect.uRange;
    expect(axis(0)).toBeCloseTo((u1 - u0) / 4, 3);
    expect(axis(1)).toBeCloseTo((3 * (u1 - u0)) / 4, 3);
  });

  it("stands in the middle of an all-round print, and of the whole band on show", () => {
    const [u0, u1] = rect.uRange;
    for (const input of [
      { frames: wrap, side: 0 },
      { frames: twoSides, side: null },
      { frames: null, side: null },
    ]) {
      const placed = cupBehind({ model, surface: rect, extent, ...input })!;
      expect(placed.x + placed.width / 2).toBeCloseTo((u0 + u1) / 2, 3);
      expect(placed.width).toBeLessThan(rect.flatBounds.width);
    }
  });

  it("draws the cup at one size, its own but for the slant of the wall, whatever the frame", () => {
    const wide = printFrames(
      { printLayout: "ONE_SIDE", frameWidthMm: 200 },
      rect,
      "parametric-cup",
    );
    for (const frames of [oneSide, wide, wrap]) {
      const placed = cupBehind({ model, surface: rect, frames, side: 0, extent })!;
      const scale = placed.width / (2 * extent.halfWidthMm);
      expect(scale).toBeGreaterThan(1);
      expect(scale).toBeLessThan(1.05);
      expect(placed.height / placed.width).toBeCloseTo(
        (extent.topMm - extent.bottomMm) / (2 * extent.halfWidthMm),
        6,
      );
    }
  });

  it("is not shown behind a fan", () => {
    expect(cupBehind({ model, surface: fan, frames: null, side: null, extent })).toBeNull();
  });
});

describe("unionRect", () => {
  it("holds both boxes", () => {
    expect(
      unionRect({ x: 0, y: 0, width: 10, height: 10 }, { x: -5, y: 4, width: 8, height: 20 }),
    ).toEqual({ x: -5, y: 0, width: 15, height: 24 });
  });
});
