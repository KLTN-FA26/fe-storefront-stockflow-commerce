import { describe, expect, it } from "vitest";

import { migrateDocument } from "../document/factory";
import { applyImageMeasurement, type MeasuredImage } from "../document/image-inks";
import { MAX_INKS, type DesignDocument, type ImageElement } from "../document/schema";

// Studio prefill of inks: the BE's colour reading of a placed image becomes its tone and inks, as a suggestion the
// customer may change. Two colours within 32 (RGB distance, BE `RasterAnalysis.TOLERANCE`) are one ink.

const text = (id: string, color: string) => ({
  id,
  name: "Chữ",
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { u: 60, v: 40, rotationDeg: 0, scale: 1 },
  type: "text" as const,
  content: "FLORIA",
  fontCode: "roboto",
  sizePt: 14,
  color,
  align: "center" as const,
  bold: false,
  italic: false,
  letterSpacingEm: 0,
  lineHeight: 1.2,
});
const image = (extra: Record<string, unknown> = {}) => ({
  id: "img-1",
  name: "logo.png",
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { u: 60, v: 65, rotationDeg: 0, scale: 1 },
  type: "image" as const,
  assetId: "asset-1",
  naturalWidthPx: 1536,
  naturalHeightPx: 1024,
  widthMm: 40,
  heightMm: 27,
  flipX: false,
  flipY: false,
  ...extra,
});

const v2 = (elements: unknown[], inks: { hex: string }[] = []): DesignDocument =>
  migrateDocument({
    schemaVersion: 2,
    templateCode: "STD",
    sku: "LYDEMO-8OZ",
    print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks },
    surfaces: { BODY: { background: { kind: "none" }, elements } },
  });

const FLAT: MeasuredImage = { tone: "FLAT", colours: ["#C2ABBD", "#6B4272"] };
const imageOf = (doc: DesignDocument) =>
  doc.surfaces.BODY?.elements.find((el): el is ImageElement => el.type === "image");

describe("applyImageMeasurement", () => {
  it("a flat logo of 2 colours → tone flat, both listed as its inks and added to the ink list in order", () => {
    const next = applyImageMeasurement(v2([image()]), "BODY", "img-1", FLAT);
    expect(imageOf(next)).toMatchObject({ tone: "flat", inks: ["#C2ABBD", "#6B4272"] });
    expect(next.print?.inks.map((ink) => ink.hex)).toEqual(["#C2ABBD", "#6B4272"]);
  });

  it("a colour within 32 of an ink already listed reuses that ink instead of adding a second", () => {
    const doc = v2([text("txt-1", "#6B4272"), image()], [{ hex: "#6B4272" }]);
    const next = applyImageMeasurement(doc, "BODY", "img-1", {
      tone: "FLAT",
      colours: ["#C2ABBD", "#6C4373"],
    });
    expect(imageOf(next)?.inks).toEqual(["#C2ABBD", "#6B4272"]);
    expect(next.print?.inks.map((ink) => ink.hex)).toEqual(["#6B4272", "#C2ABBD"]);
  });

  it("a photo → tone continuous and no inks: its clusters are not spot inks", () => {
    const doc = v2([image()]);
    const next = applyImageMeasurement(doc, "BODY", "img-1", {
      tone: "CONTINUOUS",
      colours: ["#C2ABBD", "#6B4272", "#D5C3D2", "#5C4553"],
    });
    expect(imageOf(next)).toMatchObject({ tone: "continuous", inks: [] });
    expect(next.print?.inks).toEqual([]);
  });

  it("an image the server could not tell → the same document", () => {
    const doc = v2([image()]);
    expect(applyImageMeasurement(doc, "BODY", "img-1", { tone: "UNSURE", colours: [] })).toBe(doc);
  });

  it("an image whose tone the customer already chose is left as they set it", () => {
    const doc = v2([image({ tone: "unsure", inks: [] })]);
    expect(applyImageMeasurement(doc, "BODY", "img-1", FLAT)).toBe(doc);
  });

  it("an image removed (or undone) before the reading came back → the same document", () => {
    const doc = v2([]);
    expect(applyImageMeasurement(doc, "BODY", "img-1", FLAT)).toBe(doc);
  });

  it("a v1 document (no print method chosen yet) → the same document", () => {
    const doc = migrateDocument({
      schemaVersion: 1,
      templateCode: "STD",
      sku: "LYDEMO-8OZ",
      surfaces: { BODY: { background: { kind: "none" }, elements: [image()] } },
    });
    expect(applyImageMeasurement(doc, "BODY", "img-1", FLAT)).toBe(doc);
  });

  it("an ink list with one place left → one ink added; the image names only listed inks", () => {
    const full = Array.from({ length: MAX_INKS - 1 }, (_, i) => ({
      hex: `#0000${(i * 8).toString(16).padStart(2, "0").toUpperCase()}`,
    }));
    const next = applyImageMeasurement(v2([image()], full), "BODY", "img-1", {
      tone: "FLAT",
      colours: ["#C2ABBD", "#FFEE00"],
    });
    expect(next.print?.inks).toHaveLength(MAX_INKS);
    expect(imageOf(next)?.inks).toEqual(["#C2ABBD"]);
  });
});
