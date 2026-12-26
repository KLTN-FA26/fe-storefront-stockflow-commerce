import { describe, expect, it, vi } from "vitest";

import type { CupModel } from "../template/schema";
import { renderSurface } from "../render/render-surface";
import type { RenderEnv } from "../render/execute";
import { createCupSurface } from "../surfaces/cup";
import { FRAME_VIEW_MARGIN_MM, frameSides, frameView } from "../surfaces/frame-view";
import { printFrames } from "../surfaces/print-frames";
import { cup12oz } from "./fixtures";

// Owner decision 2026-12-21: the editor shows a cup printed on one side as its frame only.

const model = cup12oz.model as CupModel;
const [area] = cup12oz.printAreas;
if (!area) throw new Error("cup12oz has a body");
const rect = createCupSurface(model, area, "RECT_MEDIAN");

describe("frameView", () => {
  it("one side: the frame grown by its bleed and the margin, within the product", () => {
    const frames = printFrames(
      { printLayout: "ONE_SIDE", frameWidthMm: 60, bleedMm: 2 },
      rect,
      "parametric-cup",
    );
    const view = frameView(rect, frames);
    const [u0, u1] = rect.uRange;
    const grow = 2 + FRAME_VIEW_MARGIN_MM;
    expect(view?.width).toBeCloseTo(60 + 2 * grow, 6);
    expect(view?.x).toBeCloseTo((u0 + u1) / 2 - 30 - grow - u0, 6);
    // Down the wall the frame is the band; grown, it is held to the product's outline.
    expect(view?.y).toBeGreaterThanOrEqual(0);
    expect((view?.y ?? 0) + (view?.height ?? 0)).toBeLessThanOrEqual(rect.flatBounds.height + 1e-9);
  });

  it("all round, a frame as wide as the band: the whole surface (null)", () => {
    expect(
      frameView(rect, printFrames({ printLayout: "FULL_WRAP" }, rect, "parametric-cup")),
    ).toBeNull();
    expect(
      frameView(rect, printFrames({ printLayout: "ONE_SIDE" }, rect, "parametric-cup")),
    ).toBeNull();
  });
});

describe("renderSurface from a view's corner", () => {
  it("shifts the ops by the view's corner and says which pixels the canvas holds", () => {
    const ctx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      scale: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    };
    const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    const env = { pxPerMm: 2 } as RenderEnv;
    renderSurface(canvas, [], env, { x: 50, y: 10, width: 76, height: 100 });
    expect([canvas.width, canvas.height]).toEqual([152, 200]);
    expect(ctx.setTransform).toHaveBeenLastCalledWith(1, 0, 0, 1, -100, -20);
  });
});

describe("frameView, two sides", () => {
  const frames = printFrames(
    { printLayout: "TWO_SIDES", frameWidthMm: 60 },
    rect,
    "parametric-cup",
  );
  const middleOf = (i: number) => {
    const w = frames.windows[i];
    if (!w) throw new Error("two sides has two frames");
    return rect.toFlat((w.u0 + w.u1) / 2, w.v0).x;
  };

  it("one frame at a time: Mặt trước is frame 0, Mặt sau frame 1, each centred on its frame", () => {
    expect(frameSides(rect, frames)).toBe(2);
    for (const side of [0, 1]) {
      const view = frameView(rect, frames, { side });
      expect((view?.x ?? 0) + (view?.width ?? 0) / 2).toBeCloseTo(middleOf(side), 6);
    }
  });

  it("a side past the last is the last; all round has no sides", () => {
    expect(frameView(rect, frames, { side: 5 })).toEqual(frameView(rect, frames, { side: 1 }));
    expect(
      frameSides(rect, printFrames({ printLayout: "FULL_WRAP" }, rect, "parametric-cup")),
    ).toBe(0);
  });
});
