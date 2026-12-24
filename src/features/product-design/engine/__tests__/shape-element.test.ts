// @vitest-environment node
import { describe, expect, it } from "vitest";

import { layerLabels } from "../../components/studio/layer-labels";
import { emptyDocument } from "../document/factory";
import type { DesignElement } from "../document/schema";
import { buildDesignBrief } from "../export/brief/model";
import { printLayerNames } from "../export/print-layers";
import { buildSpecSummary } from "../export/summary";
import { elementMatrix, elementOutline, hitTest, paintedBox } from "../geometry/element";
import { areaIssues } from "../preflight/rules/area";
import { elementColorIssues } from "../preflight/rules/color";
import { elementContentIssues } from "../preflight/rules/content";
import { VARIANT_OK } from "../preflight/rules/variant";
import { createSurfaces } from "../surfaces";
import {
  bagFront,
  bagM,
  cupBody,
  FONTS,
  imageEl,
  LIBRARY,
  shapeEl,
  textEl,
  sizer,
} from "./fixtures";

const base = { shape: "circle", color: "#D9D9D9" } as const;
const scope = (el: DesignElement) => ({
  code: "FRONT" as const,
  surface: bagFront,
  content: { background: { kind: "none" as const }, elements: [el] },
  elements: [el],
  input: {
    template: bagM,
    surfaces: createSurfaces(bagM),
    document: emptyDocument(bagM),
    assets: {},
    fontStatus: {},
    sizer,
    variant: VARIANT_OK,
  },
});
const at = (u: number, v: number) => ({ u, v, rotationDeg: 0, scale: 1 });

describe("the geometry of a shape", () => {
  const same = {
    widthMm: 40,
    heightMm: 30,
    flipX: true,
    placement: { u: 100, v: 60, rotationDeg: 25, scale: 1.4 },
  };

  it.each([
    ["on a flat face", bagFront, false],
    ["bent round a cup", cupBody, true],
  ])("is an image's of the same size, %s", (_where, surface, wrap) => {
    const shape = shapeEl("s", { ...same, wrap });
    const image = imageEl("i", { ...same, wrap });
    expect(sizer(shape)).toEqual(sizer(image));
    expect(elementMatrix(shape, surface)).toEqual(elementMatrix(image, surface));
    expect(elementOutline(shape, surface, sizer(shape))).toEqual(
      elementOutline(image, surface, sizer(image)),
    );
  });

  it("is framed by the shape alone, painted as wide as its base", () => {
    const el = shapeEl("s", { base });
    expect(sizer(el)).toEqual({ x: -20, y: -15, width: 40, height: 30 });
    const painted = paintedBox(el, sizer);
    expect(painted.x).toBeCloseTo(-27.5);
    expect(painted.y).toBeCloseTo(-27.5);
    expect(painted.width).toBeCloseTo(55);
    expect(painted.height).toBeCloseTo(55);
    expect(paintedBox(shapeEl("s"), sizer)).toEqual(sizer(el));
    expect(paintedBox(imageEl("i"), sizer)).toEqual(sizer(imageEl("i")));
  });

  it("is picked by its base too", () => {
    const content = (el: DesignElement) => ({
      background: { kind: "none" as const },
      elements: [el],
    });
    const p = bagFront.toFlat(130, 140 + 22); // 22 mm under the centre: past the shape's 15
    expect(hitTest(content(shapeEl("s")), bagFront, sizer, p)).toBeNull();
    expect(hitTest(content(shapeEl("s", { base })), bagFront, sizer, p)).toBe("s");
  });
});

describe("what is checked of a shape", () => {
  it("leaves the print area when its base does", () => {
    const placement = at(130, 20); // the shape ends 5 mm inside the edge, the base 7.5 mm past it
    const plain = shapeEl("s", { placement });
    expect(areaIssues(scope(plain), plain, null)).toEqual([]);
    const based = shapeEl("s", { placement, base });
    expect(areaIssues(scope(based), based, null).map((i) => i.ruleId)).toEqual([
      "OUTSIDE_PRINT_AREA",
    ]);
  });

  it("notes white on a dark stock, on the base too, and asks for no image file", () => {
    const white = shapeEl("s", { base: { shape: "circle", color: "#FFFFFF" } });
    expect(elementColorIssues(scope(white), white).map((i) => i.ruleId)).toEqual([
      "WHITE_ON_KRAFT",
    ]);
    expect(elementColorIssues(scope(shapeEl("s")), shapeEl("s"))).toEqual([]);
    expect(elementContentIssues(scope(white), white)).toEqual([]);
  });
});

describe("what people read of a shape", () => {
  const document = {
    ...emptyDocument(bagM),
    library: LIBRARY,
    surfaces: {
      FRONT: {
        background: { kind: "none" as const },
        elements: [shapeEl("s", { base }), imageEl("i")],
      },
    },
  };

  it("names its layers by the drawing", () => {
    expect(layerLabels(document.surfaces.FRONT.elements)).toEqual(["Hình: Vòng lá", "Ảnh"]);
    expect(printLayerNames(document.surfaces.FRONT)).toEqual([
      undefined,
      undefined,
      "1 · Hình “Vòng lá”",
      "2 · Ảnh / logo",
    ]);
  });

  it("names a text of a group with the template it came from", () => {
    const part = textEl("t", { groupId: "g", name: "Cảm ơn bạn", content: "Cảm ơn" });
    const content = { background: { kind: "none" as const }, elements: [part, textEl("u")] };
    expect(printLayerNames(content).slice(2)).toEqual([
      "1 · Cảm ơn bạn: “Cảm ơn”",
      "2 · Chữ “Xin chào”",
    ]);
  });

  it("gives the producer the drawing's name and every colour, never its key", () => {
    const brief = buildDesignBrief({
      title: "Túi",
      template: bagM,
      surfaces: createSurfaces(bagM),
      document,
      report: { result: "Pass", issues: [] },
      sizer,
      fonts: FONTS,
      version: 1,
      exportedAt: "",
      checksum: "",
    });
    const element = brief.areas[0]?.elements[0];
    expect(element).toMatchObject({
      kind: "Hình",
      content: "“Vòng lá”, có miếng lót hình tròn",
      colors: ["#1F4D3A", "#C98D4E", "#D9D9D9"],
      widthMm: 40,
      heightMm: 30,
    });
    const spec = buildSpecSummary({
      name: "Túi",
      template: bagM,
      document,
      report: { result: "Pass", issues: [] },
      checksum: "",
    });
    expect(spec.lines).toContain("Màu sắc: #1F4D3A, #C98D4E, #D9D9D9");
    expect(JSON.stringify([element, spec])).not.toContain("aaaa");
  });
});
