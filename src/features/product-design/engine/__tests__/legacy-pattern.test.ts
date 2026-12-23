import { describe, expect, it } from "vitest";

import { documentRecordDto } from "../../__tests__/fixtures";
import { designDocumentRecordDtoSchema } from "../../schemas";
import { emptyDocument, migrateDocument } from "../document/factory";
import { legacyPatternAreas } from "../document/legacy-pattern";
import { designDocumentSchema, type Ink } from "../document/schema";
import { bagM, textEl } from "./fixtures";

const DOTS = {
  kind: "pattern",
  patternId: "dots",
  colors: ["#C9A27B", "#b58b63"],
  scale: 1,
  rotationDeg: 0,
};

/** A stored bag document of before the library: dots on the front and the right side, a colour on the back. */
const stored = (inks?: Ink[]): Record<string, unknown> => {
  const doc = emptyDocument(bagM);
  return {
    ...doc,
    schemaVersion: inks ? 2 : 1,
    ...(inks
      ? { print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks } }
      : {}),
    surfaces: {
      ...doc.surfaces,
      FRONT: { background: DOTS, elements: [textEl("t", { color: "#C9A27B" })] },
      BACK: { background: { kind: "color", color: "#112233" }, elements: [] },
      RIGHT: { background: DOTS, elements: [] },
    },
  };
};

describe("a design stored with one of the six removed patterns", () => {
  it("opens without it, v1 and v2 alike, the rest kept", () => {
    for (const raw of [stored(), stored([])]) {
      const doc = migrateDocument(raw);
      expect(doc.surfaces.FRONT?.background).toEqual({ kind: "none" });
      expect(doc.surfaces.RIGHT?.background).toEqual({ kind: "none" });
      expect(doc.surfaces.BACK?.background).toEqual({ kind: "color", color: "#112233" });
      expect(doc.surfaces.FRONT?.elements).toHaveLength(1);
    }
  });

  it("frees the inks only the pattern used, not the ones something else uses or the customer named", () => {
    const inks: Ink[] = [{ hex: "#C9A27B" }, { hex: "#B58B63" }, { hex: "#112233" }];
    expect(designDocumentSchema.parse(stored(inks)).print?.inks).toEqual([
      { hex: "#C9A27B" }, // the text's
      { hex: "#112233" },
    ]);
    const named: Ink[] = [{ hex: "#B58B63", ref: "PANTONE 876 C" }];
    expect(designDocumentSchema.parse(stored(named)).print?.inks).toEqual(named);
  });

  it("names the areas that lost one", () => {
    expect(legacyPatternAreas(stored())).toEqual(["FRONT", "RIGHT"]);
    expect(legacyPatternAreas(emptyDocument(bagM))).toEqual([]);
    for (const raw of [null, undefined, 3, "x", {}, { surfaces: null }, { surfaces: { FRONT: 1 } }])
      expect(legacyPatternAreas(raw)).toEqual([]);

    const read = (document: unknown) =>
      designDocumentRecordDtoSchema.parse(documentRecordDto({ document }));
    expect(read(stored())).toMatchObject({ droppedPatterns: ["FRONT", "RIGHT"] });
    expect(read(emptyDocument(bagM))).toMatchObject({ droppedPatterns: [] });
  });

  it("still refuses a pattern that never was one", () => {
    const doc = emptyDocument(bagM);
    const wrong = { ...DOTS, patternId: "polka" };
    const raw = { ...doc, surfaces: { FRONT: { background: wrong, elements: [] } } };
    expect(designDocumentSchema.safeParse(raw).success).toBe(false);
  });
});
