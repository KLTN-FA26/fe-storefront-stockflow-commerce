// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { ImageElement, SurfaceContent } from "../document/schema";
import { elementMatrix } from "../geometry/element";
import { polarWarp, warpToFlat } from "../geometry/polar-warp";
import { arcGlyphs } from "../render/arc-text";
import { compose } from "../render/compose";
import type { TextMeasurer } from "../render/fonts";
import type { ComposeTarget, DrawOp } from "../render/ops";
import { layoutText } from "../render/text-layout";
import { cupSector } from "../surfaces";
import { gapClip, printedClip, printFrames } from "../surfaces/print-frames";
import type { CupModel } from "../template/schema";
import {
  bagFront,
  cup12oz,
  cupBody,
  drawingEl,
  fakeMeasure,
  FONTS,
  imageEl,
  sizer,
  textEl,
} from "./fixtures";

const content: SurfaceContent = {
  background: { kind: "color", color: "#FFFFFF" },
  elements: [imageEl("img"), textEl("txt")],
};

const input = {
  surface: cupBody,
  content,
  library: {},
  target: "print" as ComposeTarget,
  sizer,
  fonts: FONTS,
  measure: fakeMeasure,
};

const base = (target: ComposeTarget) => compose({ ...input, target });

const opOf = <K extends DrawOp["op"]>(ops: DrawOp[], kind: K) =>
  ops.find((o): o is Extract<DrawOp, { op: K }> => o.op === kind);

describe("compose", () => {
  it("clips to bleed, paints background then elements in order", () => {
    expect(base("print").map((o) => o.op)).toEqual([
      "save",
      "clip",
      "fill",
      "image",
      "text",
      "restore",
    ]);
  });

  it("clips the print to the print area, the editor to the product's outline, and fills the background", () => {
    const ops = base("print");
    expect(opOf(ops, "clip")!.path).toEqual(cupBody.outline());
    expect(opOf(base("editor"), "clip")!.path).toEqual(cupBody.productOutline());
    expect(opOf(ops, "fill")).toEqual({
      op: "fill",
      path: cupBody.productOutline(),
      color: "#FFFFFF",
    });
  });

  it("paints no background for kind none", () => {
    const ops = compose({ ...input, content: { ...content, background: { kind: "none" } } });
    expect(ops.map((o) => o.op)).toEqual(["save", "clip", "image", "text", "restore"]);
  });

  it("skips hidden elements", () => {
    const ops = compose({
      ...input,
      content: { ...content, elements: [{ ...imageEl("x"), hidden: true }] },
      library: {},
      target: "print",
    });
    expect(ops.some((o) => o.op === "image")).toBe(false);
  });

  it("draws guides only in the editor", () => {
    expect(base("editor").at(-1)!.op).toBe("guides");
    expect(base("texture").some((o) => o.op === "guides")).toBe(false);
    expect(base("preview").some((o) => o.op === "guides")).toBe(false);
    expect(base("print").some((o) => o.op === "guides")).toBe(false);
  });

  it("over the cup's picture stops the background at the frame, fades what is past it and drops the outline", () => {
    const printed = cupBody.outline();
    const ops = compose({ ...input, target: "editor", behind: { printed, areaLine: false } });
    expect(ops.map((o) => o.op)).toEqual([
      "save",
      "clip",
      "save",
      "clip",
      "fill",
      "restore",
      "image",
      "text",
      "restore",
      "guides",
    ]);
    expect(ops[3]).toEqual({ op: "clip", path: printed });
    expect(ops.at(-1)).toEqual({ op: "guides", guides: [], shadeOutside: printed, fade: true });

    const lined = compose({ ...input, target: "editor", behind: { printed, areaLine: true } });
    expect(opOf(lined, "guides")?.guides.map((g) => g.kind)).toEqual(["area"]);
  });

  it("ignores the cup's picture everywhere but in the editor: the print file is the same", () => {
    const behind = { printed: cupBody.outline(), areaLine: true };
    for (const target of ["print", "texture", "preview"] as const)
      expect(compose({ ...input, target, behind })).toEqual(base(target));
  });

  it("shades outside the trim and carries the surface guides after restore", () => {
    const ops = base("editor");
    expect(ops.at(-2)!.op).toBe("restore");
    expect(opOf(ops, "guides")).toEqual({
      op: "guides",
      guides: cupBody.guides(),
      shadeOutside: cupBody.outline(),
    });
  });

  // Product owner 2026-12-20: no stock is simulated (no kraft tint); the material's note says it in words.
  it("never tints the artwork, whatever the target", () => {
    for (const target of ["texture", "preview", "print", "editor"] as const) {
      expect(base(target).some((o) => o.op === "multiply")).toBe(false);
    }
  });

  it("gives images and text their element matrix, opacity and local data", () => {
    const img = imageEl("img", {
      opacity: 0.5,
      placement: { u: 100, v: 40, rotationDeg: 20, scale: 1.5 },
    });
    const txt = textEl("txt", {
      opacity: 0.25,
      color: "#CC0000",
      outline: { color: "#00CC00", widthMm: 0.4 },
      placement: { u: 150, v: 60, rotationDeg: 10, scale: 2 },
    });
    const plain = textEl("plain");
    const ops = compose({ ...input, content: { ...content, elements: [img, txt, plain] } });

    const image = opOf(ops, "image")!;
    expect(image).toEqual({
      op: "image",
      matrix: elementMatrix(img, cupBody),
      box: sizer(img),
      assetId: "asset-1",
      opacity: 0.5,
    });

    const [text, plainText] = ops.filter((o) => o.op === "text");
    expect(text).toMatchObject({
      op: "text",
      matrix: elementMatrix(txt, cupBody),
      color: "#CC0000",
      outline: { color: "#00CC00", widthMm: 0.4 },
      opacity: 0.25,
    });
    expect(plainText).not.toHaveProperty("outline");
  });

  it("draws a drawing element with its local box and strokes", () => {
    const strokes = [
      {
        mode: "draw" as const,
        color: "#123456" as const,
        sizeMm: 2,
        points: [
          [0, 0, 0.5],
          [10, 5, 0.5],
        ] as [number, number, number][],
      },
    ];
    const el = drawingEl("d", { strokes, opacity: 0.8 });
    const ops = compose({ ...input, content: { ...content, elements: [el] } });
    expect(opOf(ops, "drawing")).toEqual({
      op: "drawing",
      id: "d",
      matrix: elementMatrix(el, cupBody),
      box: sizer(el),
      strokes,
      opacity: 0.8,
    });
  });

  it("keeps element order as the z-order", () => {
    const ops = compose({
      ...input,
      content: { ...content, elements: [textEl("a"), imageEl("b"), textEl("c")] },
    });
    expect(ops.filter((o) => o.op !== "save" && o.op !== "clip").map((o) => o.op)).toEqual([
      "fill",
      "text",
      "image",
      "text",
      "restore",
    ]);
  });

  describe("wrap", () => {
    it("bends text around the cup as its glyphs along the arc, with the rigid op as the source", () => {
      const el = textEl("w", { wrap: true, outline: { color: "#FFFFFF", widthMm: 0.4 } });
      const ops = compose({ ...input, content: { ...content, elements: [el] } });
      const layout = layoutText(el, FONTS, fakeMeasure);
      expect(opOf(ops, "arcText")).toEqual({
        op: "arcText",
        source: {
          op: "text",
          matrix: elementMatrix(el, cupBody),
          layout,
          color: el.color,
          outline: { color: "#FFFFFF", widthMm: 0.4 },
          opacity: el.opacity,
        },
        glyphs: arcGlyphs(el, layout, cupBody, FONTS, fakeMeasure),
      });
      expect(ops.some((o) => o.op === "text")).toBe(false);
    });

    it("measures a wrapped text's glyphs once, however often it is composed", () => {
      const asked: string[] = [];
      const measure: TextMeasurer = (text, css) => {
        asked.push(text);
        return fakeMeasure(text, css);
      };
      const el = textEl("w", { wrap: true, content: "Xin chào\nThế giới" });
      const composeIt = () =>
        compose({ ...input, measure, content: { ...content, elements: [el] } });
      const first = composeIt();
      expect(asked.length).toBeGreaterThan(2);
      asked.length = 0;
      const again = composeIt();
      // The layout's own measure of each line, then the glyphs' key (each line at the reference
      // size): the glyphs' measures were kept.
      expect(asked).toEqual(["Xin chào", "Thế giới", "Xin chào", "Thế giới"]);
      expect(again).toEqual(first);
    });

    describe("images", () => {
      const placement = { u: 140, v: 60, rotationDeg: 0, scale: 1.5 };
      const composed = (el: ImageElement, surface = cupBody) =>
        compose({ ...input, surface, content: { ...content, elements: [el] } });

      it("emits a warpedImage whose warp is the element's polar warp over its box", () => {
        const el = imageEl("w", { wrap: true, opacity: 0.4, placement });
        const ops = composed(el);
        expect(ops.some((o) => o.op === "image")).toBe(false);
        const { sheetRadiiMm, ...op } = opOf(ops, "warpedImage")!;
        // The radii the whole wall spans about the apex: what of the element the sheet can show.
        const sector = cupSector(cup12oz.model as CupModel);
        expect(sheetRadiiMm[0]).toBeCloseTo(sector.innerRadiusMm, 9);
        expect(sheetRadiiMm[1]).toBeCloseTo(sector.outerRadiusMm, 9);
        expect(op).toEqual({
          op: "warpedImage",
          id: "w",
          source: {
            op: "image",
            matrix: elementMatrix(el, cupBody),
            box: sizer(el),
            assetId: "asset-1",
            opacity: 0.4,
          },
          warp: polarWarp(el, cupBody, sizer(el)),
        });
      });

      it("carries the flips in the warp: flipX mirrors along the arc, flipY across it", () => {
        const warpOf = (flips: Partial<ImageElement>) =>
          opOf(composed(imageEl("w", { wrap: true, placement, ...flips })), "warpedImage")!.warp;
        const plain = warpOf({});
        const near = (a: { x: number; y: number }, b: { x: number; y: number }) => {
          expect(a.x).toBeCloseTo(b.x, 9);
          expect(a.y).toBeCloseTo(b.y, 9);
        };
        expect([plain.flipX, plain.flipY]).toEqual([false, false]);
        const both = warpOf({ flipX: true, flipY: true });
        expect([both.flipX, both.flipY]).toEqual([true, true]);
        for (const [x, y] of [
          [-30, -20],
          [12, 5],
          [30, 20],
        ] as const) {
          near(warpToFlat(warpOf({ flipX: true }), x, y), warpToFlat(plain, -x, y));
          near(warpToFlat(warpOf({ flipY: true }), x, y), warpToFlat(plain, x, -y));
          near(warpToFlat(both, x, y), warpToFlat(plain, -x, -y));
        }
      });

      it("emits a plain image op unwrapped, or wrapped on a rect surface", () => {
        const unwrapped = imageEl("w", { placement });
        expect(opOf(composed(unwrapped), "image")!.matrix).toEqual(
          elementMatrix(unwrapped, cupBody),
        );
        const onBag = imageEl("w", { wrap: true, placement: { ...placement, rotationDeg: 25 } });
        const ops = composed(onBag, bagFront);
        expect(ops.some((o) => o.op === "warpedImage")).toBe(false);
        expect(opOf(ops, "image")!.matrix).toEqual(elementMatrix(onBag, bagFront));
      });
    });

    it("draws a wrapped drawing on the cup as a rigid drawing op", () => {
      const el = drawingEl("d", {
        wrap: true,
        placement: { u: 130, v: 40, rotationDeg: 15, scale: 1 },
        strokes: [
          {
            mode: "draw",
            color: "#123456",
            sizeMm: 2,
            points: [
              [0, 0, 1],
              [20, 8, 1],
            ],
          },
        ],
      });
      const ops = compose({ ...input, content: { ...content, elements: [el] } });
      expect(ops.some((o) => o.op === "warpedImage" || o.op === "arcText")).toBe(false);
      expect(opOf(ops, "drawing")).toMatchObject({
        matrix: elementMatrix(el, cupBody),
        box: sizer(el),
      });
    });

    it("draws a wrapped element rigidly on a rect surface, rotation included", () => {
      const el = textEl("w", {
        wrap: true,
        placement: { u: 130, v: 140, rotationDeg: 25, scale: 1 },
      });
      const ops = compose({
        ...input,
        surface: bagFront,
        content: { ...content, elements: [el] },
      });
      expect(ops.some((o) => o.op === "arcText")).toBe(false);
      expect(opOf(ops, "text")!.matrix).toEqual(elementMatrix(el, bagFront));
    });

    it("does not warp an element that has no wrap flag, even on the cup", () => {
      expect(base("print").some((o) => o.op === "warpedImage" || o.op === "arcText")).toBe(false);
    });
  });
});

// The views of the finished product show only what the print choice prints (the large print shops' proofs): on one or
// two sides a cup's frames (with the bleed), nothing on a bag face left out. The editor and the print file keep the
// print area's clip - the editor shows everything under its guides, the print file is checked instead.
describe("compose: the printed part, for the views of the finished product", () => {
  const ONE_SIDE = { printLayout: "ONE_SIDE", frameWidthMm: 60, bleedMm: 0 };
  const frameClip = printedClip(cupBody, printFrames(ONE_SIDE, cupBody, "parametric-cup"));
  const clips = (target: ComposeTarget) =>
    compose({ ...input, target, printed: frameClip }).filter((o) => o.op === "clip");

  it("one side: the 3D texture and the previews are clipped to the frame too", () => {
    expect(frameClip).not.toBeNull();
    expect(clips("texture")).toHaveLength(2);
    expect(clips("preview")).toHaveLength(2);
    expect(clips("texture")[1]).toEqual({ op: "clip", path: frameClip });
  });

  it("the editor and the print file keep only the area's clip", () => {
    expect(clips("editor")).toHaveLength(1);
    expect(clips("print")).toHaveLength(1);
  });

  it("a gap is cut out of the print file's one clip: its layers are named by the place of each op", () => {
    const wrap = { printLayout: "FULL_WRAP", seamMode: "GAP", seamGapMm: 10 };
    const gap = gapClip(cupBody, printFrames(wrap, cupBody, "parametric-cup"));
    expect(gap).not.toBeNull();
    const plain = compose({ ...input, target: "print" });
    const ops = compose({ ...input, target: "print", gap });
    expect(ops.map((o) => o.op)).toEqual(plain.map((o) => o.op));
    expect(ops.filter((o) => o.op === "clip")).toEqual([{ op: "clip", path: gap }]);
    expect(compose({ ...input, target: "editor", gap })).toEqual(
      compose({ ...input, target: "editor" }),
    );
  });

  it("all round prints the whole area: no extra clip; a bag face left out prints nothing", () => {
    expect(
      printedClip(cupBody, printFrames({ printLayout: "FULL_WRAP" }, cupBody, "parametric-cup")),
    ).toBeNull();
    expect(
      printedClip(bagFront, printFrames({ printLayout: "ONE_SIDE" }, bagFront, "parametric-bag")),
    ).toBeNull();
    const back = { ...bagFront, code: "BACK" as const };
    expect(
      printedClip(back, printFrames({ printLayout: "ONE_SIDE" }, back, "parametric-bag")),
    ).toEqual([]);
  });
});

// SF-05 (owner decision 2026-12-21): the editor lays the stock's colour from the `.glb` under the
// content, so white artwork on kraft shows; no other target takes it.
describe("compose: the stock's colour under the editor", () => {
  const KRAFT = "#b4875a" as const;
  const fills = (target: ComposeTarget) =>
    compose({ ...input, target, paper: KRAFT }).filter((o) => o.op === "fill");

  it("the editor fills the product's outline in the stock's colour before the background", () => {
    const [paper, background] = fills("editor");
    expect(paper).toEqual({ op: "fill", path: cupBody.productOutline(), color: KRAFT });
    expect(background).toMatchObject({ op: "fill", color: "#FFFFFF" });
  });

  it("the print file, the 3D texture and the previews never take it", () => {
    for (const target of ["print", "texture", "preview"] as const) {
      expect(fills(target).map((o) => o.op === "fill" && o.color)).toEqual(["#FFFFFF"]);
    }
  });
});
