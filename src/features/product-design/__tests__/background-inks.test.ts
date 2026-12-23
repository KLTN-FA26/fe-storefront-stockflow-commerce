import { describe, expect, it } from "vitest";

import {
  applyBackground,
  applyBackgroundToAll,
  colourContext,
} from "../components/studio/background-actions";
import {
  addToLibrary,
  assignColours,
  createEditor,
  emptyDocument,
  normalizeInks,
  type Background,
  type DesignDocument,
  type Hex,
  type Ink,
} from "../engine";
import { bagM, LEAF, LEAF_KEY, textEl } from "../engine/__tests__/fixtures";
import { designDocumentSchema } from "../engine/document/schema";
import { printConfigSchema } from "../print-config-schemas";
import { printConfigDto } from "./fixtures";

const [RED, GREEN, BLUE] = ["#DC2626", "#16A34A", "#2563EB"] as const;

const colour = (color: Hex): Background => ({ kind: "color", color });
const pattern = (colors: Hex[]): Background => ({
  kind: "pattern",
  drawing: LEAF_KEY,
  colors,
  scale: 40,
  rotationDeg: 0,
});

/** An editor on a bag document as it is read back from the server: every colour already listed as an ink. */
function reopened(patch: Partial<DesignDocument["surfaces"]>, inks: Ink[] = []) {
  const empty = emptyDocument(bagM);
  const document = normalizeInks(
    addToLibrary(
      {
        ...empty,
        schemaVersion: 2,
        print: { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks },
        surfaces: { ...empty.surfaces, ...patch },
      },
      LEAF_KEY,
      LEAF,
    ),
  );
  const stored = designDocumentSchema.parse(JSON.parse(JSON.stringify(document)));
  const editor = createEditor({ template: bagM, document: stored });
  return { editor, template: bagM, printConfig: printConfigSchema.parse(printConfigDto()) };
}
const inksOf = (editor: ReturnType<typeof reopened>["editor"]) =>
  normalizeInks(editor.store.getState().document).print!.inks.map((ink) => ink.hex);

describe("the inks of a background that goes", () => {
  it("leave with it, however many are tried after opening a saved design", () => {
    const { editor } = reopened({ FRONT: { background: colour(RED), elements: [] } });
    for (let i = 0; i < 10; i++)
      applyBackground(editor, "FRONT", colour(`#0000${(16 + i).toString(16).toUpperCase()}`));
    expect(inksOf(editor)).toEqual(["#000019"]);
    applyBackground(editor, "FRONT", { kind: "none" });
    expect(inksOf(editor)).toEqual([]);
  });

  it("do not colour the pattern that replaces it", () => {
    const services = reopened({
      FRONT: { background: pattern([RED, BLUE]), elements: [] },
    });
    expect(assignColours([GREEN], colourContext(services, "background"))).toEqual([GREEN]);
    // Something else still prints blue: that one is offered.
    const shared = reopened({
      FRONT: { background: pattern([RED, BLUE]), elements: [textEl("t", { color: BLUE })] },
    });
    expect(assignColours([GREEN], colourContext(shared, "background"))).toEqual([BLUE]);
  });

  it("go from every face when one background is set on all", () => {
    const { editor } = reopened({
      FRONT: { background: colour(RED), elements: [] },
      BACK: { background: colour(BLUE), elements: [] },
    });
    applyBackgroundToAll(editor, colour(GREEN));
    expect(inksOf(editor)).toEqual([GREEN]);
  });

  it("stay when the customer named or referenced them", () => {
    const named = { hex: RED, name: "Đỏ thương hiệu" };
    const { editor } = reopened({ FRONT: { background: colour(RED), elements: [] } }, [named]);
    applyBackground(editor, "FRONT", colour(GREEN));
    expect(inksOf(editor)).toEqual([RED, GREEN]);
  });

  it("come back with it in one undo", () => {
    const { editor } = reopened({ FRONT: { background: colour(RED), elements: [] } });
    const before = editor.store.getState().document;
    applyBackground(editor, "FRONT", colour(GREEN));
    editor.undo();
    expect(editor.store.getState().document).toBe(before);
    expect(editor.store.getState().canUndo).toBe(false);
  });
});

describe("colourContext", () => {
  it("reads the ground of the open face only for an element", () => {
    const services = reopened({ FRONT: { background: colour(RED), elements: [] } });
    expect(colourContext(services, "none")).toMatchObject({ ground: [RED], used: [RED] });
    expect(colourContext(services, "background")).toMatchObject({ ground: [], used: [] });
  });

  it("leaves out the backgrounds of every face when all are replaced", () => {
    const services = reopened({
      FRONT: { background: colour(RED), elements: [] },
      BACK: { background: colour(BLUE), elements: [] },
    });
    expect(colourContext(services, "background").used).toEqual([BLUE]);
    expect(colourContext(services, "all-backgrounds").used).toEqual([]);
  });
});
