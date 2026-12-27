import { describe, expect, it } from "vitest";

import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";

import { bagM, cup12oz } from "../engine/__tests__/fixtures";
import { layoutFaces, printCoverage, svgPath } from "../print-coverage";
import { coverageText } from "../print-labels";
import type { PrintOption } from "../print-option-schema";

const base = MOCK_PRINT_OPTIONS[0];
if (!base) throw new Error("expected a mock print option");
const option = (patch: Partial<PrintOption>): PrintOption => ({ ...base, ...patch });

describe("printCoverage (SF-2 launcher figure)", () => {
  it("a cup on one side prints one frame; on two sides two; all round the whole area less the seam", () => {
    const one = printCoverage(cup12oz, option({ printLayout: "ONE_SIDE", frameWidthMm: 60 }));
    const two = printCoverage(cup12oz, option({ printLayout: "TWO_SIDES", frameWidthMm: 60 }));
    const wrap = printCoverage(
      cup12oz,
      option({ printLayout: "FULL_WRAP", frameWidthMm: null, seamMode: "GLUE", seamGapMm: 13 }),
    );
    expect(one.map((f) => f.printed.length)).toEqual([1]);
    expect(two.map((f) => f.printed.length)).toEqual([2]);
    expect(wrap[0]?.printed).toEqual([wrap[0]?.area]);
    expect(wrap[0]?.seams).toHaveLength(2);
    expect(one[0]?.seams).toEqual([]);
  });

  it("a bag on one side prints FRONT only, its other faces left blank", () => {
    const faces = printCoverage(bagM, option({ printLayout: "ONE_SIDE", frameWidthMm: null }));
    const printed = faces.filter((f) => f.printed.length > 0).map((f) => f.code);
    expect(printed).toEqual(["FRONT"]);
    expect(faces.length).toBeGreaterThan(1);
  });

  it("lays a bag's faces side by side, in the order they come round it", () => {
    const faces = printCoverage(bagM, option({ printLayout: "FULL_WRAP", frameWidthMm: null }));
    const { placed, width, height } = layoutFaces(faces, bagM.model.kind);
    const sum = faces.reduce((acc, f) => acc + f.bounds.width, 0);
    expect(width).toBeGreaterThan(sum);
    expect(height).toBe(Math.max(...faces.map((f) => f.bounds.height)));
    expect(placed.map((p) => p.face.code)).toEqual(["FRONT", "RIGHT", "BACK", "LEFT"]);
  });
});

describe("svgPath", () => {
  it("writes lines, closes and a clockwise quarter arc with SVG's sweep flag", () => {
    expect(
      svgPath([
        { c: "M", x: 0, y: 0 },
        { c: "L", x: 10, y: 0 },
        { c: "A", cx: 0, cy: 0, r: 10, start: 0, end: Math.PI / 2, ccw: false },
        { c: "Z" },
      ]),
    ).toBe("M0 0L10 0L10 0A10 10 0 0 1 0 10Z");
  });

  it("splits a full circle into two halves", () => {
    const d = svgPath([{ c: "A", cx: 0, cy: 0, r: 5, start: 0, end: Math.PI * 2, ccw: false }]);
    expect(d.match(/A/g)).toHaveLength(2);
  });
});

describe("coverageText", () => {
  const onCup = (patch: Partial<PrintOption>) => coverageText(option(patch), "parametric-cup");

  it("says where the choice prints, on a cup, a bag and a box", () => {
    expect(onCup({ printLayout: "ONE_SIDE", frameWidthMm: 60 })).toBe(
      "Một ô rộng 60 mm ở mặt trước",
    );
    expect(onCup({ printLayout: "FULL_WRAP", seamGapMm: 13, seamMode: "GLUE" })).toBe(
      "Quanh thân, chừa 13 mm ở mối dán",
    );
    // Printed on the formed cup (dry offset on a plastic cup): no glue, a gap where the art meets itself.
    expect(onCup({ printLayout: "FULL_WRAP", seamGapMm: 5, seamMode: "GAP" })).toBe(
      "Quanh thân, chừa hở 5 mm ở mặt sau",
    );
    expect(coverageText(option({ printLayout: "TWO_SIDES" }), "parametric-bag")).toBe(
      "Mặt trước và mặt sau",
    );
    expect(coverageText(option({ printLayout: "FULL_WRAP" }), "parametric-box")).toBe(
      "In nắp, đáy và bốn mặt quanh hộp",
    );
  });

  it("a cup on two sides: two frames facing each other on the body, not front and back (owner decision 2026-12-21)", () => {
    expect(onCup({ printLayout: "TWO_SIDES", frameWidthMm: 60 })).toBe(
      "Hai ô rộng 60 mm, đối diện nhau trên thân ly",
    );
    expect(onCup({ printLayout: "TWO_SIDES" })).toBe("Hai ô đối diện nhau trên thân ly");
  });
});
