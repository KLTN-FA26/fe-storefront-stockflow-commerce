// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { ShapeElement } from "../document/schema";
import { createPdfCanvas } from "../export/pdf-canvas";
import { applyToPoint } from "../geometry/affine";
import { elementMatrix } from "../geometry/element";
import { polarWarp, warpToFlat } from "../geometry/polar-warp";
import { compose } from "../render/compose";
import { execute, type RenderEnv } from "../render/execute";
import type { DrawOp } from "../render/ops";
import type { PrintSurface } from "../surfaces";
import {
  bagFront,
  cupBody,
  fakeMeasure,
  FONTS,
  LIBRARY,
  recordingCtx,
  shapeEl,
  sizer,
  textEl,
  type RecordingCtx,
} from "./fixtures";

const base = { shape: "circle", color: "#D9D9D9" } as const;
const opsOf = (el: ShapeElement, surface: PrintSurface = bagFront) =>
  compose({
    surface,
    content: { background: { kind: "none" }, elements: [el, textEl("t")] },
    library: LIBRARY,
    target: "print",
    sizer,
    fonts: FONTS,
    measure: fakeMeasure,
  });
const shapeOp = (el: ShapeElement, surface?: PrintSurface) => {
  const op = opsOf(el, surface).find(
    (o): o is Extract<DrawOp, { op: "shape" }> => o.op === "shape",
  );
  if (!op) throw new Error("no shape op");
  return op;
};

function envWithLayers() {
  const layers: RecordingCtx[] = [];
  const env: RenderEnv = {
    pxPerMm: 4,
    chrome: { product: "", area: "", shade: "", placeholder: "" },
    image: () => undefined,
    createLayer: () => {
      const rec = recordingCtx();
      layers.push(rec);
      return { source: { name: "layer" } as unknown as CanvasImageSource, ctx: rec.ctx };
    },
  };
  return { env, layers };
}

describe("composing a shape", () => {
  it("is one op, base first, so the layers after it keep their names", () => {
    expect(opsOf(shapeEl("s", { base })).map((o) => o.op)).toEqual([
      "save",
      "clip",
      "shape",
      "text",
      "restore",
    ]);
    const op = shapeOp(shapeEl("s", { base }));
    expect(op.paths.map((p) => p.color)).toEqual(["#D9D9D9", "#1F4D3A", "#C98D4E"]);
    expect(op.paths.map((p) => p.rule)).toEqual(["nonzero", "nonzero", "evenodd"]);
    const painted = op.box;
    expect(painted.x).toBeCloseTo(-27.5);
    expect(painted.y).toBeCloseTo(-27.5);
    expect(painted.width).toBeCloseTo(55);
    expect(painted.height).toBeCloseTo(55);
  });

  it("lays the drawing over the element's box in mm", () => {
    const el = shapeEl("s");
    const op = shapeOp(el);
    expect(op.matrix).toEqual(elementMatrix(el, bagFront));
    expect(op.paths[0]?.path.slice(0, 3)).toEqual([
      { c: "M", x: -20, y: -15 },
      { c: "L", x: 20, y: -15 },
      { c: "L", x: 20, y: 15 },
    ]);
  });

  it("bends round a cup as an image does, long edges included", () => {
    const placement = { u: 140, v: 60, rotationDeg: 0, scale: 2 };
    const el = shapeEl("s", { wrap: true, flipX: true, placement });
    const op = shapeOp(el, cupBody);
    const warp = polarWarp(el, cupBody, sizer(el));
    if (!warp) throw new Error("not bent");
    const corner = warpToFlat(warp, -20, -15);
    const [first, ...rest] = op.paths[0]?.path ?? [];
    expect(applyToPoint(op.matrix, first as { x: number; y: number; c: "M" })).toEqual(corner);
    expect(rest.length).toBeGreaterThan(200);
    expect(rest.every((cmd) => cmd.c !== "C")).toBe(true);
  });

  it("is composed once while it does not change", () => {
    const el = shapeEl("s", { wrap: true });
    expect(shapeOp(el, cupBody)).toBe(shapeOp(el, cupBody));
    expect(shapeOp({ ...el, opacity: 0.4 }, cupBody)).not.toBe(shapeOp(el, cupBody));
  });
});

describe("painting a shape", () => {
  const fills = (rec: RecordingCtx) =>
    rec.calls.filter(([m]) => m === "fill").map((c) => c.slice(1));

  it("fills each path in its colour by its rule, on the canvas itself", () => {
    const rec = recordingCtx();
    const { env, layers } = envWithLayers();
    execute([shapeOp(shapeEl("s", { base }))], rec.ctx, env);
    expect(rec.sets.fillStyle).toEqual(["#D9D9D9", "#1F4D3A", "#C98D4E"]);
    expect(fills(rec)).toEqual([["nonzero"], ["nonzero"], ["evenodd"]]);
    expect(rec.calls.some(([m]) => m === "bezierCurveTo")).toBe(true);
    expect(layers).toHaveLength(0);
  });

  it("fades as one piece: the base never shows through the shape", () => {
    const rec = recordingCtx();
    const { env, layers } = envWithLayers();
    execute([shapeOp(shapeEl("s", { base, opacity: 0.5 }))], rec.ctx, env);
    expect(layers).toHaveLength(1);
    expect(fills(layers[0]!)).toHaveLength(3);
    expect(layers[0]!.sets.globalAlpha ?? []).toEqual([]);
    expect(fills(rec)).toHaveLength(0);
    expect(rec.sets.globalAlpha).toEqual([0.5]);
    expect(rec.calls.filter(([m]) => m === "drawImage")).toHaveLength(1);
  });

  it("is curves in the print file", () => {
    const pdf = createPdfCanvas([1, 0, 0, -1, 0, 100], () => null);
    execute([shapeOp(shapeEl("s", { base }))], pdf.ctx, envWithLayers().env);
    const art = pdf.finish();
    expect(art.unsupported).toBeUndefined();
    expect(art.content).toMatch(/ c$/m);
    expect(art.content).toMatch(/^f\*$/m);
    expect(art.images).toHaveLength(0);
  });
});
