import { describe, expect, it } from "vitest";

import { migrateDocument } from "../document/factory";
import { applyImageMeasurement as apply, type MeasuredImage } from "../document/image-inks";
import { normalizeInks } from "../document/inks";
import { MAX_INKS, type DesignDocument, type ImageElement } from "../document/schema";

// docs 12 BR-05 (settled 2026-12-24): the BE's colour reading of a placed image is its tone and inks, whatever the
// document said before. The counts are in `image-colour-cases.test.ts`. Two colours within 32 (RGB distance, BE `RasterAnalysis.TOLERANCE`) are one ink,
// and so are two blacks (BE `HexColour.nearBlack`).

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

const FLAT: MeasuredImage = { tone: "FLAT", colours: ["#C2ABBD", "#6B4272"], nearWhite: false };
/** On a stock that is not white, under a method with white ink, unless said. */
const applyImageMeasurement = (
  doc: DesignDocument,
  code: "BODY",
  id: string,
  measured: MeasuredImage,
  whiteStock = false,
  whiteInk = true,
) => apply(doc, code, id, measured, { whiteStock, whiteInk });
const inksOf = (doc: DesignDocument) => doc.print?.inks.map((ink) => ink.hex);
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
      nearWhite: false,
    });
    expect(imageOf(next)?.inks).toEqual(["#C2ABBD", "#6B4272"]);
    expect(next.print?.inks.map((ink) => ink.hex)).toEqual(["#6B4272", "#C2ABBD"]);
  });

  it("is the ink of a text of nearly its colour, listed yet or not, whichever came first", () => {
    const black: MeasuredImage = { tone: "FLAT", colours: ["#000000"], nearWhite: false };
    const logo = applyImageMeasurement(v2([image()]), "BODY", "img-1", black);
    expect(inksOf(logo)).toEqual(["#000000"]);

    // The studio's own black, typed after the logo: a text's colour is listed when the design is saved, not before.
    const typed: DesignDocument = {
      ...logo,
      surfaces: v2([text("txt-1", "#111111"), imageOf(logo)], [{ hex: "#000000" }]).surfaces,
    };
    const next = applyImageMeasurement(typed, "BODY", "img-1", black);
    expect(inksOf(normalizeInks(next))).toEqual(["#111111"]);
    expect(imageOf(next)?.inks).toEqual(["#111111"]);
    expect(applyImageMeasurement(next, "BODY", "img-1", black)).toBe(next);

    // The text first, not listed yet either.
    const unlisted: DesignDocument = {
      ...v2([text("txt-1", "#111111"), image()], [{ hex: "#111111" }]),
      print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] },
    };
    const placed = applyImageMeasurement(unlisted, "BODY", "img-1", black);
    expect(inksOf(normalizeInks(placed))).toEqual(["#111111"]);
  });

  it("a photo → tone continuous and no inks: its clusters are not spot inks", () => {
    const doc = v2([image()]);
    const next = applyImageMeasurement(doc, "BODY", "img-1", {
      tone: "CONTINUOUS",
      colours: ["#C2ABBD", "#6B4272", "#D5C3D2", "#5C4553"],
      nearWhite: false,
    });
    expect(imageOf(next)).toMatchObject({ tone: "continuous", inks: [] });
    expect(next.print?.inks).toEqual([]);
  });

  it("colours the server is not sure of are its inks all the same: an estimate counts", () => {
    const next = applyImageMeasurement(v2([image()]), "BODY", "img-1", { ...FLAT, tone: "UNSURE" });
    expect(imageOf(next)).toMatchObject({ tone: "unsure", inks: ["#C2ABBD", "#6B4272"] });
  });

  it("what the customer declared in an older draft gives way, and the inks only it named go", () => {
    const old = v2([image({ tone: "continuous", inks: ["#1F8A4C"] })], [{ hex: "#1F8A4C" }]);
    const next = applyImageMeasurement(old, "BODY", "img-1", FLAT);
    expect(imageOf(next)).toMatchObject({ tone: "flat", inks: ["#C2ABBD", "#6B4272"] });
    expect(inksOf(next)).toEqual(["#C2ABBD", "#6B4272"]);
  });

  it("an ink the customer gave a Pantone keeps its name, and stays when the image no longer has it", () => {
    const named = { hex: "#6B4272", name: "Tím Floria", ref: "PANTONE 5265 C" };
    const read = applyImageMeasurement(v2([image()], [named]), "BODY", "img-1", FLAT);
    expect(read.print?.inks[0]).toEqual(named);
    const reread = applyImageMeasurement(read, "BODY", "img-1", { ...FLAT, colours: ["#1F8A4C"] });
    expect(inksOf(reread)).toEqual(["#6B4272", "#1F8A4C"]);
  });

  it("a document that says so already comes back as it is", () => {
    const next = applyImageMeasurement(v2([image()]), "BODY", "img-1", FLAT);
    expect(applyImageMeasurement(next, "BODY", "img-1", FLAT)).toBe(next);
  });

  it("white is an ink on a clear cup and none on white paper", () => {
    const logo: MeasuredImage = { tone: "FLAT", colours: ["#FEFEFE", "#6B4272"], nearWhite: true };
    const clear = applyImageMeasurement(v2([image()]), "BODY", "img-1", logo);
    expect(imageOf(clear)?.inks).toEqual(["#FEFEFE", "#6B4272"]);
    const paper = applyImageMeasurement(v2([image()]), "BODY", "img-1", logo, true);
    expect(imageOf(paper)?.inks).toEqual(["#6B4272"]);
    expect(inksOf(paper)).toEqual(["#6B4272"]);
  });

  it("a photo with white areas takes one white, the one already listed when there is one", () => {
    const photo: MeasuredImage = { tone: "CONTINUOUS", colours: ["#C2ABBD"], nearWhite: true };
    const alone = applyImageMeasurement(v2([image()]), "BODY", "img-1", photo);
    expect(imageOf(alone)).toMatchObject({ tone: "continuous", inks: ["#FFFFFF"] });
    const withText = v2([text("txt-1", "#FDFDFD"), image()], [{ hex: "#FDFDFD" }]);
    const shared = applyImageMeasurement(withText, "BODY", "img-1", photo);
    expect(inksOf(shared)).toEqual(["#FDFDFD"]);
    expect(imageOf(shared)?.inks).toEqual(["#FDFDFD"]);
    const paper = applyImageMeasurement(v2([image()]), "BODY", "img-1", photo, true);
    expect(imageOf(paper)?.inks).toEqual([]);
  });

  it("an image's white takes no ink under a method without white ink, a photo's or a logo's", () => {
    const photo: MeasuredImage = { tone: "CONTINUOUS", colours: ["#C2ABBD"], nearWhite: true };
    const printed = applyImageMeasurement(v2([image()]), "BODY", "img-1", photo);
    expect(inksOf(printed)).toEqual(["#FFFFFF"]);
    // The method changed to one without white ink: the white the photo had goes, and comes back with it.
    const bare = applyImageMeasurement(printed, "BODY", "img-1", photo, false, false);
    expect(imageOf(bare)?.inks).toEqual([]);
    expect(inksOf(bare)).toEqual([]);
    expect(inksOf(applyImageMeasurement(bare, "BODY", "img-1", photo))).toEqual(["#FFFFFF"]);
    const logo: MeasuredImage = { tone: "FLAT", colours: ["#FEFEFE", "#6B4272"], nearWhite: true };
    const flat = applyImageMeasurement(v2([image()]), "BODY", "img-1", logo, false, false);
    expect(imageOf(flat)?.inks).toEqual(["#6B4272"]);
    expect(inksOf(flat)).toEqual(["#6B4272"]);
  });

  it("a colour of the image ticked as white in the list is not hidden by the tick", () => {
    const next = applyImageMeasurement(
      v2([image()], [{ hex: "#6B4272", white: true, name: "Tím" } as { hex: string }]),
      "BODY",
      "img-1",
      { ...FLAT, colours: ["#6B4272"] },
    );
    expect(next.print?.inks).toEqual([{ hex: "#6B4272", name: "Tím" }]);
    expect(imageOf(next)?.inks).toEqual(["#6B4272"]);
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
      nearWhite: false,
    });
    expect(next.print?.inks).toHaveLength(MAX_INKS);
    expect(imageOf(next)?.inks).toEqual(["#C2ABBD"]);
  });
});
