// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  addElement,
  copySurface,
  duplicateElement,
  removeElement,
  updateElement,
} from "../document/commands";
import { emptyDocument, migrateDocument } from "../document/factory";
import { DocumentHistory } from "../document/history";
import { inksOfElement, releaseInks, usedColours } from "../document/inks";
import {
  addToLibrary,
  documentForSave,
  newShapeElement,
  pruneLibrary,
  slotCount,
} from "../document/library";
import { retargetDocument } from "../document/retarget";
import type { DesignDocument, DesignElement } from "../document/schema";
import { bagM, cup12oz, LEAF, LEAF_KEY, LIBRARY, shapeEl, textEl } from "./fixtures";

const OTHER = "b".repeat(64);
const docWith = (
  elements: DesignElement[],
  over: Partial<DesignDocument> = {},
): DesignDocument => ({
  ...emptyDocument(bagM),
  library: LIBRARY,
  surfaces: { FRONT: { background: { kind: "none" }, elements } },
  ...over,
});
const reread = (doc: unknown) => migrateDocument(JSON.parse(JSON.stringify(doc)));

describe("a shape in the design document", () => {
  it("is read back as it was saved", () => {
    const doc = docWith([
      shapeEl("s", { wrap: true, base: { shape: "circle", color: "#D9D9D9" }, flipX: true }),
    ]);
    expect(reread(doc)).toEqual(doc);
  });

  it.each([
    ["an unknown drawing", docWith([shapeEl("s", { drawing: OTHER })])],
    [
      "an unknown drawing on a hidden shape",
      docWith([shapeEl("s", { drawing: OTHER, hidden: true })]),
    ],
    ["no library at all", { ...docWith([shapeEl("s")]), library: undefined }],
    ["too few colours", docWith([shapeEl("s", { colors: ["#1F4D3A"] })])],
    ["too many colours", docWith([shapeEl("s", { colors: ["#1F4D3A", "#000000", "#FFFFFF"] })])],
    [
      "a drawing longer than the server keeps",
      docWith([shapeEl("s")], { library: { [LEAF_KEY]: { ...LEAF, height: 1001 } } }),
    ],
    [
      "a path that is not one",
      docWith([shapeEl("s")], {
        library: {
          [LEAF_KEY]: { ...LEAF, shapes: [{ slot: 0, rule: "nonzero", d: "M 0 0 H 5 Z" }] },
        },
      }),
    ],
    ["a key that is not one", docWith([], { library: { leaf: LEAF } })],
  ])("is refused with %s", (_what, doc) => {
    expect(() => reread(doc)).toThrow();
  });

  it("counts the colours of a drawing by its slots", () => {
    expect(slotCount(LEAF)).toBe(2);
  });
});

describe("the document's library", () => {
  it("keeps one copy however often a drawing is used", () => {
    let doc = emptyDocument(bagM);
    for (let i = 0; i < 20; i++) {
      doc = addToLibrary(doc, LEAF_KEY, LEAF);
      doc = addElement(doc, "FRONT", shapeEl(`s${i}`));
    }
    expect(Object.keys(doc.library ?? {})).toEqual([LEAF_KEY]);
    expect(addToLibrary(doc, LEAF_KEY, LEAF)).toBe(doc);
  });

  it("is saved without the drawings nothing uses, hidden shapes counted as use", () => {
    const library = { [LEAF_KEY]: LEAF, [OTHER]: LEAF };
    const doc = docWith([shapeEl("s", { hidden: true })], { library });
    expect(Object.keys(documentForSave(doc).library ?? {})).toEqual([LEAF_KEY]);
    expect(Object.keys(doc.library ?? {})).toHaveLength(2);
    expect(pruneLibrary(docWith([], { library }))).not.toHaveProperty("library");
    const tidy = docWith([shapeEl("s")]);
    expect(pruneLibrary(tidy)).toBe(tidy);
  });

  it("still holds the drawing after a save when the removal is undone", () => {
    const history = new DocumentHistory();
    const before = docWith([shapeEl("s")]);
    history.record(before);
    const after = removeElement(before, "FRONT", "s");
    documentForSave(after);
    const back = history.undo(after);
    expect(reread(back).surfaces.FRONT?.elements).toHaveLength(1);
  });

  it("goes along to another size, another face and a duplicate", () => {
    const doc = docWith([shapeEl("s")]);
    const moved = retargetDocument({ ...doc, surfaces: { BODY: doc.surfaces.FRONT! } }, cup12oz, {
      ...cup12oz,
      code: "OTHER",
    }).document;
    expect(reread(moved).library).toEqual(LIBRARY);
    const copied = copySurface(doc, "FRONT", "BACK", () => "copy");
    expect(reread(copied).surfaces.BACK?.elements[0]).toMatchObject({ drawing: LEAF_KEY });
    const twice = duplicateElement(doc, "FRONT", "s", "s2");
    expect(reread(twice).surfaces.FRONT?.elements).toHaveLength(2);
  });
});

describe("the inks of a shape", () => {
  const based = shapeEl("s", { base: { shape: "seal", color: "#D9D9D9" } });

  it("are its colours and its base's", () => {
    expect(usedColours(docWith([based]))).toEqual(["#1F4D3A", "#C98D4E", "#D9D9D9"]);
    expect(usedColours(docWith([{ ...based, hidden: true }]))).toEqual([]);
    expect(inksOfElement({ ...based, hidden: true })).toEqual(["#1F4D3A", "#C98D4E", "#D9D9D9"]);
  });

  it("go with it, and a base's when it is taken off", () => {
    const doc = documentForSave(
      docWith([based, textEl("t", { color: "#1F4D3A" })], {
        schemaVersion: 2,
        print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] },
      }),
    );
    const inks = (d: DesignDocument) => d.print?.inks.map((ink) => ink.hex);
    const gone = releaseInks(removeElement(doc, "FRONT", "s"), inksOfElement(based));
    expect(inks(gone)).toEqual(["#1F4D3A"]);
    const bare = updateElement(doc, "FRONT", "s", { base: undefined });
    expect(inks(releaseInks(bare, ["#D9D9D9"]))).toEqual(["#1F4D3A", "#C98D4E"]);
  });
});

describe("newShapeElement", () => {
  it("keeps the drawing's ratio and takes its name", () => {
    const el = newShapeElement({
      id: "s",
      drawingKey: LEAF_KEY,
      drawing: LEAF,
      colors: ["#1F4D3A", "#C98D4E"],
      widthMm: 80,
      placement: { u: 1, v: 2, rotationDeg: 0, scale: 1 },
      wrap: true,
    });
    expect(el).toMatchObject({ name: "Vòng lá", widthMm: 80, heightMm: 60, wrap: true });
    expect(el).not.toHaveProperty("base");
    expect(reread(docWith([el])).surfaces.FRONT?.elements[0]).toEqual(el);
  });
});
