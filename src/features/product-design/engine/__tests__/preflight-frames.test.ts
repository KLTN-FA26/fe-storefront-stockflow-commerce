import { describe, expect, it } from "vitest";

import type { DesignDocument, DesignElement } from "../document/schema";
import type { PreflightPrintOption } from "../preflight/rules/print-option";
import { VARIANT_OK } from "../preflight/rules/variant";
import { runPreflight } from "../preflight/run";
import type { PreflightInput } from "../preflight/types";
import { createSurfaces } from "../surfaces";
import { bagM, cup12oz, imageEl, sizer, textEl } from "./fixtures";

// SF-7, as the BE `LayoutPreflight.areaIssues` / `frameIssues`: under a print method the frames and the bleed replace
// the print area's edge. Reaching past the edge by no more than the bleed is fine; further is cut off. Without one
// (a v1 document) the area's edge decides, with no bleed. The bag FRONT face is 260 mm wide (u 0–260).

const WRAP: PreflightPrintOption = {
  methodCode: "OFFSET",
  printLayout: "FULL_WRAP",
  inkMode: "PROCESS_SPOT",
  maxColours: 6,
  whiteInk: false,
  whiteCounts: false,
  whiteUnderbase: false,
  overLimitPolicy: "BLOCK",
  toneMode: "PHOTO",
  bleedMm: 3,
};
const ONE_SIDE: PreflightPrintOption = { ...WRAP, methodCode: "SCREEN", printLayout: "ONE_SIDE" };

const doc = (
  surfaces: DesignDocument["surfaces"],
  option?: PreflightPrintOption,
): DesignDocument => ({
  schemaVersion: option ? 2 : 1,
  templateCode: bagM.code,
  sku: bagM.sku,
  ...(option
    ? {
        print: {
          methodCode: option.methodCode,
          layout: option.printLayout,
          underbase: false,
          inks: [],
        },
      }
    : {}),
  surfaces,
});
const front = (elements: DesignElement[]) => ({
  FRONT: { background: { kind: "none" as const }, elements },
});

const run = (
  document: DesignDocument,
  options: readonly PreflightPrintOption[] = [WRAP, ONE_SIDE],
) => {
  const input: PreflightInput = {
    document,
    template: bagM,
    surfaces: createSurfaces(bagM),
    sizer,
    assets: {},
    fontStatus: { "be-vietnam-pro": "ready" },
    variant: { ...VARIANT_OK, printOptions: options },
  };
  return runPreflight(input);
};
const placements = (report: ReturnType<typeof run>) =>
  report.issues.filter((i) => i.ruleId === "OUTSIDE_PRINT_AREA" || i.ruleId === "ON_SEAM");

/** A 60 mm wide image whose right edge sits `pastMm` beyond the face's right edge (u = 260). */
const pastRight = (pastMm: number) =>
  imageEl("img", { placement: { u: 260 - 30 + pastMm, v: 140, rotationDeg: 0, scale: 1 } });

describe("placement under a print method (BE LayoutPreflight)", () => {
  it("without a print method the area's edge decides: 2 mm past it is cut off", () => {
    expect(placements(run(doc(front([pastRight(2)]))))).toEqual([
      expect.objectContaining({ ruleId: "OUTSIDE_PRINT_AREA", level: "fail" }),
    ]);
  });

  it("under a print method, reaching past the area by no more than the bleed (3 mm) is fine", () => {
    expect(placements(run(doc(front([pastRight(2)]), WRAP)))).toEqual([]);
  });

  it("past the bleed it is cut off, with the reason worded for the print area", () => {
    expect(placements(run(doc(front([pastRight(6)]), WRAP)))).toEqual([
      expect.objectContaining({
        ruleId: "OUTSIDE_PRINT_AREA",
        level: "fail",
        message: expect.stringContaining("lề tràn"),
      }),
    ]);
  });

  it("an element wholly off the area is still outside, under a print method too", () => {
    const away = imageEl("img", { placement: { u: 400, v: 140, rotationDeg: 0, scale: 1 } });
    expect(placements(run(doc(front([away]), WRAP)))).toEqual([
      expect.objectContaining({ ruleId: "OUTSIDE_PRINT_AREA" }),
    ]);
  });

  it("a text anchored past the bleed is outside; anchored inside with lines in the bleed is fine", () => {
    const off = textEl("t", { placement: { u: 266, v: 140, rotationDeg: 0, scale: 1 } });
    expect(placements(run(doc(front([off]), WRAP)))).toEqual([
      expect.objectContaining({ ruleId: "OUTSIDE_PRINT_AREA" }),
    ]);
    const inside = textEl("t", { placement: { u: 130, v: 140, rotationDeg: 0, scale: 1 } });
    expect(placements(run(doc(front([inside]), WRAP)))).toEqual([]);
  });

  it("a face the layout leaves out is not checked (one side prints FRONT only)", () => {
    const back = {
      BACK: { background: { kind: "none" as const }, elements: [pastRight(20)] },
    };
    expect(placements(run(doc(back, ONE_SIDE)))).toEqual([]);
  });
});

// BE `LayoutPreflight` surface rules: a face the layout leaves out must stay empty (SURFACE_NOT_IN_LAYOUT), and a cup
// printed in frames takes no background (BACKGROUND_IN_FRAMES, owner decision 2026-12-21) - the print file is the
// whole band, so a background would run round the cup while one / two sides print only their frames.
describe("surface rules of the print layout (BE LayoutPreflight)", () => {
  const TWO_SIDES: PreflightPrintOption = { ...ONE_SIDE, printLayout: "TWO_SIDES" };
  const fill = { kind: "color" as const, color: "#1A1A1A" as const };
  const layoutRules = (report: ReturnType<typeof run>) =>
    report.issues
      .filter((i) => i.ruleId === "SURFACE_NOT_IN_LAYOUT" || i.ruleId === "BACKGROUND_IN_FRAMES")
      .map((i) => [i.ruleId, i.level, i.surfaceCode]);
  const onCup = (background: typeof fill | { kind: "none" }, option: PreflightPrintOption) =>
    runPreflight({
      document: {
        ...doc({}, option),
        templateCode: cup12oz.code,
        sku: cup12oz.sku,
        surfaces: { BODY: { background, elements: [] } },
      },
      template: cup12oz,
      surfaces: createSurfaces(cup12oz),
      sizer,
      assets: {},
      fontStatus: { "be-vietnam-pro": "ready" },
      variant: { ...VARIANT_OK, printOptions: [WRAP, ONE_SIDE, TWO_SIDES] },
    });

  it("content on a bag face one side leaves out fails, as the server's SURFACE_NOT_IN_LAYOUT", () => {
    const back = { BACK: { background: { kind: "none" as const }, elements: [textEl("t")] } };
    expect(layoutRules(run(doc(back, ONE_SIDE)))).toEqual([
      ["SURFACE_NOT_IN_LAYOUT", "fail", "BACK"],
    ]);
    const painted = { BACK: { background: fill, elements: [] } };
    expect(layoutRules(run(doc(painted, ONE_SIDE)))).toEqual([
      ["SURFACE_NOT_IN_LAYOUT", "fail", "BACK"],
    ]);
    expect(layoutRules(run(doc(back, TWO_SIDES), [ONE_SIDE, TWO_SIDES]))).toEqual([]);
  });

  it("a bag face the layout prints may have a background", () => {
    const painted = { FRONT: { background: fill, elements: [] } };
    expect(layoutRules(run(doc(painted, ONE_SIDE)))).toEqual([]);
  });

  it("a cup on one side or two sides takes no background; all round it may", () => {
    expect(layoutRules(onCup(fill, ONE_SIDE))).toEqual([["BACKGROUND_IN_FRAMES", "fail", "BODY"]]);
    expect(layoutRules(onCup(fill, TWO_SIDES))).toEqual([["BACKGROUND_IN_FRAMES", "fail", "BODY"]]);
    expect(layoutRules(onCup(fill, WRAP))).toEqual([]);
    expect(layoutRules(onCup({ kind: "none" }, ONE_SIDE))).toEqual([]);
  });
});
