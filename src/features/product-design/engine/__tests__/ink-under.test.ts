// @vitest-environment node
import { describe, expect, it } from "vitest";

import { colourUnder, platesOf, slotsBelow } from "../document/ink-under";
import type { DesignElement, LibraryDrawing } from "../document/schema";
import { imageEl, LEAF, LEAF_KEY, LIBRARY, shapeEl, textEl } from "./fixtures";

const NONE = { kind: "none" } as const;
const NAVY = { kind: "color", color: "#1E3A8A" } as const;
const under = (
  point: { u: number; v: number },
  below: DesignElement[],
  ground: Parameters<typeof colourUnder>[3] = NONE,
) => colourUnder(point, below, LIBRARY, ground);

// `LEAF` is a full box (slot 0) with a leaf (slot 1) over its middle; here 40 × 30 mm round (130, 140).
describe("the colour under a point", () => {
  it("is that of the topmost part of a drawing there", () => {
    const below = [shapeEl("s")];
    expect(under({ u: 130, v: 140 }, below)).toEqual({ under: "#C98D4E", plain: true });
    expect(under({ u: 113, v: 128 }, below)).toEqual({ under: "#1F4D3A", plain: true });
    expect(under({ u: 170, v: 140 }, below)).toEqual({ under: null, plain: true });
  });

  it("follows the drawing's turn, size and mirror image", () => {
    const at = { u: 130, v: 158 }; // above the box as it lies, in it once it stands
    expect(under(at, [shapeEl("s")]).under).toBeNull();
    const turned = { u: 130, v: 140, rotationDeg: 90, scale: 1 };
    expect(under(at, [shapeEl("s", { placement: turned })]).under).toBe("#1F4D3A");
    const large = { u: 130, v: 140, rotationDeg: 0, scale: 2 };
    expect(under(at, [shapeEl("s", { placement: large })]).under).toBe("#1F4D3A");
    // Half the box is painted: which half depends on the mirror.
    const half: LibraryDrawing = {
      ...LEAF,
      shapes: [{ slot: 0, rule: "nonzero", d: "M 0 0 L 500 0 L 500 750 L 0 750 Z" }],
    };
    const left = { u: 120, v: 140 };
    const of = (flipX: boolean) =>
      colourUnder(left, [shapeEl("s", { flipX, colors: ["#1F4D3A"] })], { [LEAF_KEY]: half }, NONE);
    expect(of(false).under).toBe("#1F4D3A");
    expect(of(true).under).toBeNull();
  });

  it("is the base's where the drawing leaves it open, and the ground's where nothing lies", () => {
    const hole: LibraryDrawing = {
      ...LEAF,
      shapes: [{ slot: 0, rule: "nonzero", d: "M 0 0 L 100 0 L 100 100 L 0 100 Z" }],
    };
    const based = shapeEl("s", {
      colors: ["#1F4D3A"],
      base: { shape: "circle", color: "#FACC15" },
    });
    const at = colourUnder({ u: 130, v: 140 }, [based], { [LEAF_KEY]: hole }, NAVY);
    expect(at.under).toBe("#FACC15");
    expect(under({ u: 20, v: 20 }, [based], NAVY)).toEqual({ under: "#1E3A8A", plain: true });
  });

  it("does not count what is hidden, nor thin things: texts and strokes", () => {
    const below = [shapeEl("s", { hidden: true }), textEl("t", { color: "#DC2626" })];
    expect(under({ u: 130, v: 140 }, below)).toEqual({ under: null, plain: true });
  });

  it("is not sure on a picture or a pattern", () => {
    expect(under({ u: 130, v: 140 }, [imageEl("i")]).plain).toBe(false);
    expect(under({ u: 20, v: 20 }, [imageEl("i")]).plain).toBe(true);
    const pattern = {
      kind: "pattern",
      drawing: LEAF_KEY,
      colors: ["#1F4D3A", "#C98D4E"],
      scale: 40,
      rotationDeg: 0,
    } as const;
    expect(under({ u: 20, v: 20 }, [], { ...pattern, colors: [...pattern.colors] })).toEqual({
      under: null,
      plain: false,
    });
  });
});

describe("the plates other things lie on", () => {
  const plates = (elements: DesignElement[], library = LIBRARY) => [...platesOf(elements, library)];
  const at = (u: number, v: number) => ({ u, v, rotationDeg: 0, scale: 1 });
  const words = textEl("words", { placement: at(130, 140) });

  it("are the shapes painted where the middle of something above them is", () => {
    expect(plates([shapeEl("label"), words])).toEqual(["label"]);
    expect(plates([shapeEl("below"), shapeEl("label"), imageEl("logo")])).toEqual([
      "below",
      "label",
    ]);
    expect(plates([words, shapeEl("above")])).toEqual([]);
    expect(plates([shapeEl("beside"), textEl("t", { placement: at(20, 20) })])).toEqual([]);
  });

  it("do not count while one of the two is hidden", () => {
    expect(plates([shapeEl("label", { hidden: true }), words])).toEqual([]);
    expect(plates([shapeEl("label"), textEl("t", { hidden: true })])).toEqual([]);
  });

  it("are not the frames round it, nor a detail it happens to lie over", () => {
    // A box round the middle of the drawing, which is where the words lie.
    const box = (x: number, y: number) =>
      `M ${500 - x} ${375 - y} L ${500 + x} ${375 - y} L ${500 + x} ${375 + y} L ${500 - x} ${375 + y} Z`;
    const drawn = (d: string) => ({ [LEAF_KEY]: { ...LEAF, shapes: [{ ...LEAF.shapes[0]!, d }] } });
    const elements = [shapeEl("s", { colors: ["#1F4D3A"] }), words];
    expect(plates(elements, drawn(box(500, 375)))).toEqual(["s"]);
    expect(plates(elements, drawn(`${box(500, 375)} ${box(450, 325)}`))).toEqual([]);
    expect(plates(elements, drawn(box(20, 20)))).toEqual([]);
  });
});

describe("what a drawing's colours lie on", () => {
  it("is another of its own colours, or nothing of the drawing", () => {
    expect(slotsBelow(LEAF)).toEqual([null, 0]);
  });

  it("goes by where most of a colour lies, and does not count one shape in two parts", () => {
    const box = (x: number, y: number, size: number) =>
      `M ${x} ${y} L ${x + size} ${y} L ${x + size} ${y + size} L ${x} ${y + size} Z`;
    const drawing: LibraryDrawing = {
      name: "Hoa",
      width: 1000,
      height: 1000,
      shapes: [
        { slot: 1, rule: "nonzero", d: box(0, 0, 400) },
        { slot: 1, rule: "nonzero", d: box(300, 0, 400) }, // laps over the first of its colour
        { slot: 0, rule: "nonzero", d: box(100, 100, 100) },
        { slot: 0, rule: "nonzero", d: box(400, 100, 100) },
        { slot: 0, rule: "nonzero", d: box(800, 800, 100) }, // one of three beside it
      ],
    };
    expect(slotsBelow(drawing)).toEqual([1, null]);
  });
});
