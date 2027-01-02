import { describe, expect, it } from "vitest";

import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";

import { frameAround } from "../components/studio/home-around";
import { createEditor, createSurfaces, emptyDocument } from "../engine";
import { bagM, cup12oz } from "../engine/__tests__/fixtures";
import type { CustomizationTemplate } from "../engine";

// SF-06 (owner decision 2026-12-21): a cup printed on two sides opens its 3D view on the first
// frame (¼ of the band from the seam), not on the bare front between the two frames.

const [screen] = MOCK_PRINT_OPTIONS;
const options = screen
  ? [screen, { ...screen, printLayout: "TWO_SIDES" }, { ...screen, printLayout: "FULL_WRAP" }]
  : [];

function at(template: CustomizationTemplate, layout: string | null, side?: number) {
  const document = emptyDocument(template);
  const editor = createEditor({
    template,
    document: layout
      ? {
          ...document,
          schemaVersion: 2,
          print: { methodCode: "SCREEN", layout, underbase: false, inks: [] },
        }
      : document,
  });
  return frameAround(
    {
      editor,
      template,
      surfaces: createSurfaces(template),
      printConfig: { printOptions: options },
    },
    side,
  );
}

describe("frameAround", () => {
  it("faces the first frame of a two-sided cup, a quarter round from the seam", () => {
    expect(at(cup12oz, "TWO_SIDES")).toBeCloseTo(0.25, 6);
  });

  it("faces the second frame when the back is the side shown, and the only one there is otherwise", () => {
    expect(at(cup12oz, "TWO_SIDES", 1)).toBeCloseTo(0.75, 6);
    expect(at(cup12oz, "ONE_SIDE", 1)).toBeCloseTo(0.5, 6);
    expect(at(bagM, "TWO_SIDES", 1)).toBe(0.5);
  });

  it("faces the front (opposite the seam) on one side, all round, or with no choice yet", () => {
    expect(at(cup12oz, "ONE_SIDE")).toBeCloseTo(0.5, 6);
    expect(at(cup12oz, "FULL_WRAP")).toBeCloseTo(0.5, 6);
    expect(at(cup12oz, null)).toBe(0.5);
  });

  it("leaves a bag on its front", () => {
    expect(at(bagM, "TWO_SIDES")).toBe(0.5);
  });
});
