import { describe, expect, it } from "vitest";

import { migrateDocument } from "../document/factory";
import { countColours, normalizeInks, usedColours } from "../document/inks";
import type { DesignDocument } from "../document/schema";

// FE-02 §A4 (BE `DesignDocumentRules`, `PrintColours`): document v2, its ink list, the colour count.

const text = (id: string, color: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: "Chữ",
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { u: 60, v: 40, rotationDeg: 0, scale: 1 },
  type: "text" as const,
  content: "Cà phê An",
  fontCode: "roboto",
  sizePt: 14,
  color,
  align: "center" as const,
  bold: false,
  italic: false,
  letterSpacingEm: 0,
  lineHeight: 1.2,
  ...extra,
});
const image = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: "Ảnh",
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { u: 60, v: 65, rotationDeg: 0, scale: 1 },
  type: "image" as const,
  assetId: "asset-1",
  naturalWidthPx: 800,
  naturalHeightPx: 600,
  widthMm: 40,
  heightMm: 30,
  flipX: false,
  flipY: false,
  ...extra,
});

const V2 = {
  schemaVersion: 2,
  templateCode: "STD",
  sku: "LY-GIAY-DEMO-12OZ",
  print: {
    methodCode: "SCREEN",
    layout: "ONE_SIDE",
    underbase: false,
    inks: [
      {
        hex: "#1B3A6B",
        name: "Xanh logo",
        ref: "PANTONE 534 C",
        white: false,
        spot: true,
        special: false,
      },
      { hex: "#C8102E", name: "Đỏ", ref: "PANTONE 186 C" },
    ],
  },
  surfaces: {
    BODY: {
      background: { kind: "none" },
      elements: [
        text("txt-1", "#1B3A6B", { outline: { color: "#C8102E", widthMm: 0.4 } }),
        image("img-1", { tone: "flat", inks: ["#1B3A6B", "#C8102E"] }),
      ],
    },
  },
};

describe("document v2", () => {
  it("reads the FE-02 §A4 example and writes it back without losing the print block or the image's tone and inks", () => {
    const doc = migrateDocument(V2);
    expect(JSON.parse(JSON.stringify(doc))).toEqual(V2);
  });

  it("still reads v1, refuses any other version", () => {
    expect(migrateDocument({ ...V2, schemaVersion: 1, print: undefined }).schemaVersion).toBe(1);
    expect(() => migrateDocument({ ...V2, schemaVersion: 3 })).toThrow();
  });
});

describe("normalizeInks", () => {
  it("adds every used colour to the list (case-insensitively, once) and gives images a tone and inks", () => {
    const doc = migrateDocument({
      ...V2,
      print: { ...V2.print, inks: [{ hex: "#1b3a6b" }] },
      surfaces: {
        BODY: {
          background: { kind: "color", color: "#FFFFFF" },
          elements: [
            text("a", "#1B3A6B"),
            text("b", "#00AA00"),
            text("h", "#123456", { hidden: true }),
            image("img"),
          ],
        },
      },
    });
    const fixed = normalizeInks(doc);
    expect(fixed.schemaVersion).toBe(2);
    // hidden elements set no colour the server checks
    expect(fixed.print?.inks.map((ink) => ink.hex)).toEqual(["#1B3A6B", "#FFFFFF", "#00AA00"]);
    const img = fixed.surfaces.BODY?.elements.find((el) => el.id === "img");
    expect(img).toMatchObject({ tone: "unsure", inks: [] });
  });

  it("returns the same document when nothing is missing; a document with no print block stays v1", () => {
    const doc = migrateDocument(V2);
    expect(normalizeInks(doc)).toBe(doc);
    const v1 = migrateDocument({ ...V2, schemaVersion: 1, print: undefined });
    expect(normalizeInks(v1)).toBe(v1);
  });

  it("drops an image ink that is not listed", () => {
    const doc = migrateDocument({
      ...V2,
      surfaces: {
        BODY: {
          background: { kind: "none" },
          elements: [image("img", { tone: "flat", inks: ["#999999"] })],
        },
      },
    });
    const img = normalizeInks(doc).surfaces.BODY?.elements[0];
    expect(img).toMatchObject({ inks: [] });
  });

  it("usedColours lists background, text, outline and drawn colours", () => {
    expect(usedColours(migrateDocument(V2))).toEqual(["#1B3A6B", "#C8102E"]);
  });
});

describe("countColours (BE PrintColours)", () => {
  const spot = {
    inkMode: "SPOT",
    maxColours: 3,
    whiteInk: true,
    whiteCounts: true,
    whiteUnderbase: true,
  };
  const print = (inks: string[], underbase = false): NonNullable<DesignDocument["print"]> => ({
    methodCode: "SCREEN",
    layout: "ONE_SIDE",
    underbase,
    inks: inks.map((hex) => ({ hex: hex as `#${string}` })),
  });

  it("counts the list's entries; white and the underbase count when the method counts white", () => {
    expect(countColours(print(["#1B3A6B", "#C8102E"]), spot, false, false)).toEqual({
      colours: 2,
      plates: 2,
      limit: 3,
    });
    expect(countColours(print(["#1B3A6B", "#FFFFFF"], true), spot, false, false)).toEqual({
      colours: 3,
      plates: 3,
      limit: 3,
    });
    expect(
      countColours(
        print(["#1B3A6B", "#FFFFFF"], true),
        { ...spot, whiteCounts: false },
        false,
        false,
      ),
    ).toEqual({ colours: 1, plates: 3, limit: 3 });
  });

  it("white on a white stock (tone WHITE) is the stock: no ink", () => {
    expect(countColours(print(["#1B3A6B", "#FFFFFF"]), spot, true, false).colours).toBe(1);
  });

  it("a process method prints four colours once an image is continuous or there are more than four solid inks", () => {
    const process = { ...spot, inkMode: "PROCESS", maxColours: 4 };
    expect(countColours(print(["#1B3A6B"]), process, false, true).colours).toBe(4);
    expect(
      countColours(
        print(["#111111", "#222222", "#333333", "#444444", "#555555"]),
        process,
        false,
        false,
      ).colours,
    ).toBe(4);
    expect(countColours(print(["#1B3A6B"]), spot, false, true).colours).toBe(1);
  });
});
