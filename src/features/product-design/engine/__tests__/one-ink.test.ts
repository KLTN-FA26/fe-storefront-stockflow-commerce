// @vitest-environment node
import { describe, expect, it } from "vitest";

import { addElement } from "../document/commands";
import { emptyDocument, migrateDocument } from "../document/factory";
import {
  asPlaced,
  drawnAssetId,
  inkOf,
  isMade,
  madeHere,
  oneInkKey,
  oneInkPatch,
  originalAssetId,
  withFullColour,
  withMadePicture,
} from "../document/one-ink";
import type { DesignDocument, ImageElement, OneInkSetting } from "../document/schema";
import { bagM, imageEl } from "./fixtures";

const SETTING: OneInkSetting = { amount: 6, inverse: false, photo: false, color: "#1E3A8A" };
const MADE = { assetId: "made-1", widthPx: 2400, heightPx: 1600 };

const inOneInk = (over: Partial<OneInkSetting> = {}): ImageElement => {
  const el = imageEl("i", { tone: "flat", inks: ["#DC2626", "#000000"] });
  return { ...el, ...oneInkPatch(el, { ...SETTING, ...over }) };
};
const docWith = (el: ImageElement, inks: string[] = []): DesignDocument => ({
  ...addElement(emptyDocument(bagM), "FRONT", el),
  schemaVersion: 2,
  print: {
    methodCode: "SCREEN",
    layout: "FULL_WRAP",
    underbase: false,
    inks: inks.map((hex) => ({ hex: hex as "#000000" })),
  },
});
const imageOf = (doc: DesignDocument) => doc.surfaces.FRONT!.elements[0] as ImageElement;

describe("an image in one ink", () => {
  it("keeps the file it is made from, and shows the picture made here until that is stored", () => {
    const el = inOneInk();
    expect(el.oneInk?.source).toEqual({
      assetId: "asset-1",
      naturalWidthPx: 1200,
      naturalHeightPx: 800,
    });
    expect(originalAssetId(el)).toBe("asset-1");
    expect(isMade(el)).toBe(false);
    expect(madeHere(drawnAssetId(el))).toEqual({ ...SETTING, assetId: "asset-1" });
    expect(madeHere("asset-1")).toBeNull();
  });

  it("prints from the stored file once it is there, and only for the setting it was made with", () => {
    const el = inOneInk();
    const made = imageOf(withMadePicture(docWith(el), oneInkKey(el.oneInk!), MADE));
    expect(made).toMatchObject({ assetId: "made-1", naturalWidthPx: 2400, naturalHeightPx: 1600 });
    expect(isMade(made)).toBe(true);
    expect(drawnAssetId(made)).toBe("made-1");
    expect(originalAssetId(made)).toBe("asset-1");

    const moved = { ...made, ...oneInkPatch(made, { ...SETTING, amount: 7 }) };
    expect(isMade(moved)).toBe(false);
    expect(madeHere(drawnAssetId(moved))).toMatchObject({ assetId: "asset-1", amount: 7 });
    // Back where it was, the file is the right one again.
    expect(isMade({ ...moved, ...oneInkPatch(moved, SETTING) })).toBe(true);
  });

  it("names the file for every image that waits for that picture and for no other", () => {
    const el = inOneInk();
    const other = { ...inOneInk({ amount: 9 }), id: "other" };
    const twin = { ...el, id: "twin" };
    const doc = [other, twin].reduce((d, e) => addElement(d, "FRONT", e), docWith(el));
    const next = withMadePicture(doc, oneInkKey(el.oneInk!), MADE);
    expect(next.surfaces.FRONT!.elements.map((e) => isMade(e as ImageElement))).toEqual([
      true,
      false,
      true,
    ]);
  });

  it("is stored and read back whole", () => {
    const doc = docWith(inOneInk(), ["#1E3A8A"]);
    expect(migrateDocument(JSON.parse(JSON.stringify(doc)))).toEqual(
      JSON.parse(JSON.stringify(doc)),
    );
  });

  it("is the customer's own image again in full colour, and lets go the ink it alone used", () => {
    const el = inOneInk();
    const made = {
      ...imageOf(withMadePicture(docWith(el), oneInkKey(el.oneInk!), MADE)),
      inks: ["#1E3A8A" as const],
    };
    const back = withFullColour(docWith(made, ["#1E3A8A", "#16A34A"]), "FRONT", made);
    const { oneInk, inks, tone, ...rest } = imageOf(back);
    expect([oneInk, inks, tone]).toEqual([undefined, undefined, undefined]);
    expect(rest).toMatchObject({ assetId: "asset-1", naturalWidthPx: 1200, naturalHeightPx: 800 });
    expect(back.print?.inks).toEqual([{ hex: "#16A34A" }]);
    expect(asPlaced(made)).toMatchObject({ assetId: "asset-1", naturalWidthPx: 1200 });
  });

  it("turns a photograph round between white and a dark ink, and a drawing never", () => {
    const photo = { ...SETTING, photo: true };
    expect(inkOf(photo, "#FFFFFF")).toMatchObject({ color: "#FFFFFF", inverse: true });
    expect(inkOf(inkOf(photo, "#FFFFFF"), "#000000")).toEqual({ ...photo, color: "#000000" });
    expect(inkOf(photo, "#DC2626")).toMatchObject({ inverse: false });
    expect(inkOf(SETTING, "#FFFFFF")).toMatchObject({ color: "#FFFFFF", inverse: false });
  });
});
