// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  addElement,
  copySurface,
  removeElement,
  setBackground,
  setBackgroundAll,
  updateElement,
} from "../document/commands";
import { emptyDocument, migrateDocument } from "../document/factory";
import { BARE, drawingInInk, letteringInInk, type InkPlan } from "../document/in-ink";
import { usedColours } from "../document/inks";
import { oneInkPatch } from "../document/one-ink";
import {
  colourAt,
  colourBehind,
  designInAnotherInk,
  designInColour,
  designInOneInk,
  firstInk,
  keptInOneInk,
} from "../document/one-ink-design";
import type {
  Background,
  DesignDocument,
  DesignElement,
  DrawingElement,
  Hex,
  ImageElement,
  Ink,
  ShapeElement,
  TextElement,
} from "../document/schema";
import { bagM, drawingEl, imageEl, LEAF, LEAF_KEY, LIBRARY, shapeEl, textEl } from "./fixtures";

const BLACK: Hex = "#000000";
const NAVY: Hex = "#1E3A8A";
const RED: Hex = "#DC2626";
const YELLOW: Hex = "#FACC15";

const plan = (color: Hex = BLACK, whiteStock = true): InkPlan => ({
  color,
  whiteStock,
  settingOf: (el, ink) => ({
    amount: 6,
    inverse: false,
    photo: el.tone === "continuous",
    color: ink,
  }),
});

function docWith(
  elements: DesignElement[],
  background: Background = { kind: "none" },
  inks: Ink[] = [],
): DesignDocument {
  const doc: DesignDocument = {
    ...emptyDocument(bagM),
    schemaVersion: 2,
    library: LIBRARY,
    print: { methodCode: "SCREEN", layout: "FULL_WRAP", underbase: false, inks },
    surfaces: { FRONT: { background, elements } },
  };
  const listed = new Set(inks.map((ink) => ink.hex));
  const missing = usedColours(doc).filter((hex) => !listed.has(hex));
  return { ...doc, print: { ...doc.print!, inks: [...inks, ...missing.map((hex) => ({ hex }))] } };
}
const front = (doc: DesignDocument) => doc.surfaces.FRONT!;
const find = <T extends DesignElement>(doc: DesignDocument, id: string) =>
  front(doc).elements.find((el) => el.id === id) as T;
const pattern = (colors: Hex[]): Background => ({
  kind: "pattern",
  drawing: LEAF_KEY,
  colors,
  scale: 40,
  rotationDeg: 0,
});
/** As a saved document reads: nothing says "undefined" there. */
const stored = <T>(doc: T): T => JSON.parse(JSON.stringify(doc)) as T;

const stroke = (color: Hex, mode: "draw" | "erase" = "draw") => ({
  mode,
  color,
  sizeMm: 2,
  points: [[0, 0, 1] as [number, number, number]],
});

describe("the ink a design starts in", () => {
  it("is the one dark ink it prints in already, white left out", () => {
    expect(firstInk(docWith([textEl("t", { color: NAVY })], { kind: "color", color: BARE }))).toBe(
      NAVY,
    );
  });

  it("is black when it has several, a pale one or none", () => {
    expect(firstInk(docWith([textEl("a", { color: NAVY }), textEl("b", { color: RED })]))).toBe(
      BLACK,
    );
    expect(firstInk(docWith([textEl("a", { color: YELLOW })]))).toBe(BLACK);
    expect(firstInk(docWith([imageEl("i")]))).toBe(BLACK);
  });
});

describe("a design in one ink", () => {
  const full = docWith(
    [
      shapeEl("leaf"),
      textEl("title", { color: RED, outline: { color: YELLOW, widthMm: 0.5 } }),
      textEl("plain", { color: BLACK, placement: { u: 20, v: 20, rotationDeg: 0, scale: 1 } }),
      drawingEl("drawn", {
        strokes: [stroke(RED), stroke(NAVY), stroke(BLACK, "erase")],
        placement: { u: 20, v: 200, rotationDeg: 0, scale: 1 },
      }),
      imageEl("logo", {
        tone: "flat",
        inks: [RED],
        placement: { u: 200, v: 40, rotationDeg: 0, scale: 1 },
      }),
    ],
    { kind: "none" },
    [{ hex: RED, name: "PANTONE 485 C", ref: "485 C" }, { hex: NAVY }],
  );

  it("prints that ink and nothing else, bare paper aside", () => {
    const one = designInOneInk(full, plan(NAVY));
    expect(new Set(usedColours(one))).toEqual(new Set([NAVY, BARE]));
    expect(one.print?.inks.map((ink) => ink.hex).toSorted()).toEqual([NAVY, BARE].toSorted());
    expect(find<ImageElement>(one, "logo").oneInk).toMatchObject({ color: NAVY });
    expect(migrateDocument(stored(one))).toEqual(stored(one));
  });

  it("is the same design again in many colours: elements, inks and their names", () => {
    expect(stored(designInColour(designInOneInk(full, plan(NAVY))))).toEqual(stored(full));
    // Also when it was closed and opened between the two.
    expect(stored(designInColour(stored(designInOneInk(full, plan(NAVY)))))).toEqual(stored(full));
  });

  it("gets the inks back that it still uses: an image's ticked one, not one of a text taken away", () => {
    const logo = imageEl("logo", { tone: "flat", inks: [YELLOW] });
    const ticked: Ink[] = [{ hex: YELLOW, special: true, name: "Nhũ vàng" }, { hex: RED }];
    const doc = docWith([logo, textEl("t", { color: RED })], { kind: "none" }, ticked);
    const without = removeElement(designInOneInk(doc, plan()), "FRONT", "t");
    const back = designInColour(without);
    expect(find<ImageElement>(back, "logo")).toMatchObject({ tone: "flat", inks: [YELLOW] });
    expect(back.print?.inks).toEqual([ticked[0]]);
  });

  it("gives an image its own colours back also when its ink was changed from outside", () => {
    // Not read yet: there is nothing to say that it was in colour, but that it was turned with the design.
    const one = stored(designInOneInk(docWith([imageEl("i")]), plan()));
    const { oneInk } = find<ImageElement>(one, "i");
    const red = updateElement(one, "FRONT", "i", { oneInk: { ...oneInk!, color: RED } });
    const kept = keptInOneInk(red, plan(), one);
    expect(find<ImageElement>(kept, "i").oneInk?.color).toBe(BLACK);
    expect(find<ImageElement>(designInColour(kept), "i").oneInk).toBeUndefined();
  });

  it("gives an image that was in one ink by itself that ink back", () => {
    const setting = { ...plan(RED).settingOf(imageEl("i"), RED), amount: 30 };
    const el = imageEl("i");
    const own = { ...el, ...oneInkPatch(el, setting) };
    const back = designInColour(designInOneInk(docWith([own]), plan()));
    expect(find<ImageElement>(back, "i").oneInk).toMatchObject(setting);
  });

  it("gives a colour back whatever the ink has become since, the black text among them", () => {
    const one = designInAnotherInk(designInOneInk(full, plan(BLACK)), NAVY);
    expect(find<TextElement>(one, "plain").color).toBe(NAVY);
    const back = designInColour(one);
    expect(find<TextElement>(back, "plain").color).toBe(BLACK);
    expect(find<DrawingElement>(back, "drawn").strokes.map((s) => s.color)).toEqual([
      RED,
      NAVY,
      BLACK,
    ]);
  });

  it("leaves a drawing's details bare in the parts they lie on", () => {
    const one = designInOneInk(full, plan());
    expect(find<ShapeElement>(one, "leaf").colors).toEqual([BLACK, BARE]);
    expect(drawingInInk(LEAF, BLACK, plan())).toEqual([BARE, BLACK]);
  });

  it("finds the parts whichever slot the lowest of them has", () => {
    const [plate, hole] = LEAF.shapes;
    const turned = {
      ...LEAF,
      shapes: [
        { ...plate!, slot: 1 },
        { ...hole!, slot: 0 },
      ],
    };
    expect(drawingInInk(turned, null, plan())).toEqual([BARE, BLACK]);
    expect(drawingInInk(turned, BLACK, plan())).toEqual([BLACK, BARE]);
  });

  it("leaves a white label bare on a pattern and on a photo, its line and the words on it in ink", () => {
    const place = textEl("t").placement;
    const words = textEl("words", { color: NAVY, placement: { ...place, u: place.u + 16 } });
    const label = [shapeEl("label", { colors: [BARE, NAVY] }), words];
    const photo = imageEl("photo", { tone: "continuous", widthMm: 120, heightMm: 120 });
    for (const doc of [docWith(label, pattern([NAVY, YELLOW])), docWith([photo, ...label])]) {
      const one = designInOneInk(doc, plan());
      expect(find<ShapeElement>(one, "label").colors).toEqual([BARE, BLACK]);
      expect(find<TextElement>(one, "words").color).toBe(BLACK);
    }
  });

  it("keeps letters and their outline apart, the darker of the two in ink", () => {
    const text = (color: Hex, outline: Hex) =>
      letteringInInk(
        textEl("t", { color, outline: { color: outline, widthMm: 1 } }),
        undefined,
        plan(),
      );
    expect(text(YELLOW, NAVY)).toMatchObject({
      color: BARE,
      outline: { color: BLACK, widthMm: 1 },
    });
    expect(text(NAVY, YELLOW)).toMatchObject({ color: BLACK, outline: { color: BARE } });
  });

  it("shows what lies on a dark ground, and lets a pale ground go", () => {
    const text = textEl("t", { color: YELLOW });
    const dark = designInOneInk(docWith([text], { kind: "color", color: NAVY }), plan(NAVY));
    expect(front(dark).background).toEqual({ kind: "color", color: NAVY });
    expect(find<TextElement>(dark, "t").color).toBe(BARE);

    const doc = docWith([text], { kind: "color", color: "#FDE68A" });
    const pale = designInOneInk(doc, plan());
    expect(front(pale).background).toEqual({ kind: "none" });
    expect(find<TextElement>(pale, "t").color).toBe(BLACK);
    expect(front(designInColour(pale)).background).toEqual({ kind: "color", color: "#FDE68A" });
  });

  it("keeps a pattern the size it has got since", () => {
    const one = designInOneInk(docWith([], pattern([NAVY, YELLOW])), plan());
    expect(front(one).background).toMatchObject({ colors: [BLACK, BARE] });
    const ground = front(one).background;
    if (ground.kind !== "pattern") throw new Error("no pattern");
    const larger = setBackground(one, "FRONT", { ...ground, scale: 60 });
    expect(front(designInColour(larger)).background).toMatchObject({
      colors: [NAVY, YELLOW],
      scale: 60,
    });
  });

  it("keeps the ground the customer chose instead", () => {
    const one = designInOneInk(docWith([], { kind: "color", color: NAVY }), plan());
    const without = setBackground(one, "FRONT", { kind: "none" });
    expect(front(designInColour(without)).background).toEqual({ kind: "none" });
  });

  it("puts a drawing and its base in ink and bare, and takes both back", () => {
    const based = (colors: Hex[], base: Hex) =>
      docWith([shapeEl("s", { colors, base: { shape: "circle", color: base } })]);
    const lightOnDark = designInOneInk(based([YELLOW, RED], NAVY), plan());
    expect(find<ShapeElement>(lightOnDark, "s")).toMatchObject({
      base: { shape: "circle", color: BLACK },
      colors: [BARE, BLACK],
    });
    const darkOnLight = designInOneInk(based([NAVY, RED], YELLOW), plan());
    expect(find<ShapeElement>(darkOnLight, "s")).toMatchObject({
      base: { color: BARE },
      colors: [BLACK, BARE],
    });
    expect(find<ShapeElement>(designInColour(darkOnLight), "s")).toMatchObject({
      base: { shape: "circle", color: YELLOW },
      colors: [NAVY, RED],
    });
  });

  it("has no bare white on a dark stock: all is ink, and bases and outlines wait", () => {
    const doc = docWith([
      shapeEl("s", { base: { shape: "circle", color: YELLOW } }),
      textEl("t", { color: RED, outline: { color: BARE, widthMm: 0.5 } }),
    ]);
    const one = designInOneInk(doc, plan(BLACK, false));
    expect(usedColours(one)).toEqual([BLACK]);
    expect(find<ShapeElement>(one, "s").base).toBeUndefined();
    expect(find<TextElement>(one, "t").outline).toBeUndefined();
    expect(stored(designInColour(one)).surfaces).toEqual(doc.surfaces);
  });

  it("puts a label away with its pattern where the words on it would be lost, until it is in colour", () => {
    const words = textEl("words", { color: NAVY });
    const own = shapeEl("own", { hidden: true });
    const label = shapeEl("label", {
      colors: [BARE, NAVY],
      base: { shape: "circle", color: YELLOW },
    });
    const doc = docWith([own, label, words], pattern([NAVY, YELLOW]));
    const one = designInOneInk(doc, plan(BLACK, false));
    expect(front(one).elements.map(({ hidden }) => hidden)).toEqual([true, true, false]);
    expect(front(one).background).toEqual({ kind: "none" });
    expect(usedColours(one)).toEqual([BLACK]);
    expect(migrateDocument(stored(one))).toEqual(stored(one));
    for (const now of [one, stored(one), designInAnotherInk(one, RED)])
      expect(stored(designInColour(now))).toEqual(stored(doc));
  });

  it("keeps a drawing nothing lies on, and its pattern, on every stock", () => {
    const beside = textEl("t", { placement: { u: 20, v: 20, rotationDeg: 0, scale: 1 } });
    const one = designInOneInk(
      docWith([shapeEl("s"), beside], pattern([NAVY, YELLOW])),
      plan(BLACK, false),
    );
    expect(front(one).elements.some(({ hidden }) => hidden)).toBe(false);
    expect(front(one).background).toMatchObject({ kind: "pattern", colors: [BLACK, BLACK] });
  });

  it("leaves a label that was shown again by hand in sight", () => {
    const doc = docWith([shapeEl("label"), textEl("words")]);
    const one = designInOneInk(doc, plan(BLACK, false));
    const shown = updateElement(one, "FRONT", "label", { hidden: false });
    expect(find<ShapeElement>(keptInOneInk(shown, plan(BLACK, false), one), "label").hidden).toBe(
      false,
    );
    expect(find<ShapeElement>(designInColour(shown), "label").hidden).toBe(false);
  });

  it("changes its ink and leaves the bare parts bare", () => {
    const one = designInAnotherInk(designInOneInk(full, plan()), RED);
    expect(one.oneInk?.color).toBe(RED);
    expect(find<ShapeElement>(one, "leaf").colors).toEqual([RED, BARE]);
    expect(find<ImageElement>(one, "logo").oneInk?.color).toBe(RED);
    expect(one.print?.inks.map((ink) => ink.hex)).not.toContain(BLACK);
    expect(designInAnotherInk(full, RED)).toBe(full);
  });
});

describe("what is done in a design in one ink", () => {
  const start = designInOneInk(
    docWith([textEl("t", { placement: { u: 130, v: 140, rotationDeg: 0, scale: 1 } })]),
    plan(),
  );
  const add = (doc: DesignDocument, ...added: DesignElement[]): DesignDocument => ({
    ...doc,
    surfaces: { FRONT: { ...front(doc), elements: [...front(doc).elements, ...added] } },
  });

  it("changes nothing while nothing is out of that ink", () => {
    expect(keptInOneInk(start, plan())).toBe(start);
    const moved = updateElement(start, "FRONT", "t", {
      placement: { u: 60, v: 60, rotationDeg: 0, scale: 1 },
    });
    expect(keptInOneInk(moved, plan(), start)).toBe(moved);
  });

  it("takes in what is added, and gives it its colours with the rest", () => {
    const added = add(start, shapeEl("s"), imageEl("i", { tone: "flat", inks: [RED] }));
    const kept = keptInOneInk(added, plan(), start);
    expect(find<ShapeElement>(kept, "s").colors).toEqual([BLACK, BARE]);
    expect(find<ImageElement>(kept, "i").oneInk).toMatchObject({ color: BLACK });
    const back = designInColour(kept);
    expect(find<ShapeElement>(back, "s").colors).toEqual(["#1F4D3A", "#C98D4E"]);
    expect(find<ImageElement>(back, "i").oneInk).toBeUndefined();
  });

  it("turns what lies on a ground round when the ground becomes ink, details and all", () => {
    const drawn = keptInOneInk(add(start, shapeEl("s")), plan(), start);
    const grounded = setBackground(drawn, "FRONT", { kind: "color", color: "#9CA3AF" });
    const kept = keptInOneInk(grounded, plan(), drawn);
    expect(front(kept).background).toEqual({ kind: "color", color: BLACK });
    expect(find<TextElement>(kept, "t").color).toBe(BARE);
    expect(find<ShapeElement>(kept, "s").colors).toEqual([BARE, BLACK]);
    // And again when it goes.
    const bare = keptInOneInk(setBackground(kept, "FRONT", { kind: "none" }), plan(), kept);
    expect(find<TextElement>(bare, "t").color).toBe(BLACK);
    expect(find<ShapeElement>(bare, "s").colors).toEqual([BLACK, BARE]);
  });

  it("lets a plain ground go that would hide what is put on it, and gives it back", () => {
    const kraft = plan(BLACK, false);
    const empty = designInOneInk(docWith([], { kind: "color", color: NAVY }), kraft);
    expect(front(empty).background).toEqual({ kind: "color", color: BLACK });
    const named = keptInOneInk(addElement(empty, "FRONT", textEl("t")), kraft, empty);
    expect(front(named).background).toEqual({ kind: "none" });
    expect(front(designInColour(named)).background).toEqual({ kind: "color", color: NAVY });
    // White paper stays bare under the letters.
    const onWhite = designInOneInk(docWith([], { kind: "color", color: NAVY }), plan());
    const shown = keptInOneInk(addElement(onWhite, "FRONT", textEl("t")), plan(), onWhite);
    expect(front(shown).background).toEqual({ kind: "color", color: BLACK });
    expect(find<TextElement>(shown, "t").color).toBe(BARE);
  });

  it("shows a text dragged over a dark shape, and off it again", () => {
    const at = (u: number) => ({ u, v: 60, rotationDeg: 0, scale: 1 });
    const text = textEl("over", { color: BLACK, placement: at(30) });
    const doc = keptInOneInk(add(start, shapeEl("s", { placement: at(200) }), text), plan(), start);
    // Beside the leaf, on the box round it.
    const on = updateElement(doc, "FRONT", "over", { placement: at(184) });
    const shown = keptInOneInk(on, plan(), doc);
    expect(find<TextElement>(shown, "over").color).toBe(BARE);
    const off = updateElement(shown, "FRONT", "over", { placement: at(30) });
    expect(find<TextElement>(keptInOneInk(off, plan(), shown), "over").color).toBe(BLACK);
  });

  it("leaves the colours the customer chose: a drawing in outline, a text left bare", () => {
    const drawn = keptInOneInk(add(start, shapeEl("s")), plan(), start);
    const chosen = updateElement(drawn, "FRONT", "s", { colors: [BARE, BLACK] });
    expect(keptInOneInk(chosen, plan(), drawn)).toBe(chosen);
    const bare = updateElement(start, "FRONT", "t", { color: BARE });
    expect(keptInOneInk(bare, plan(), start)).toBe(bare);
  });

  it("shows a base put under a drawing of its own colour", () => {
    const drawn = keptInOneInk(add(start, shapeEl("s")), plan(), start);
    const inInk = updateElement(drawn, "FRONT", "s", { colors: [BLACK, BLACK] });
    const based = updateElement(inInk, "FRONT", "s", { base: { shape: "circle", color: BLACK } });
    expect(find<ShapeElement>(keptInOneInk(based, plan(), inInk), "s")).toMatchObject({
      base: { color: BLACK },
      colors: [BARE, BLACK],
    });
  });

  it("remembers a colour given by hand from outside, not the one before it", () => {
    const red = keptInOneInk(updateElement(start, "FRONT", "t", { color: RED }), plan(), start);
    expect(find<TextElement>(red, "t").color).toBe(BLACK);
    expect(find<TextElement>(designInColour(red), "t").color).toBe(RED);
  });

  it("takes a ground's own colours along to the other faces, and a face's to its copy", () => {
    const one = designInOneInk(docWith([textEl("t")], { kind: "color", color: NAVY }), plan());
    const twoFaces: DesignDocument = {
      ...one,
      surfaces: { ...one.surfaces, BACK: { background: { kind: "none" }, elements: [] } },
    };
    const all = setBackgroundAll(twoFaces, front(twoFaces).background);
    expect(designInColour(all).surfaces.BACK!.background).toEqual({ kind: "color", color: NAVY });
    const copied = copySurface(twoFaces, "FRONT", "BACK", () => "copy");
    const back = designInColour(copied).surfaces.BACK!;
    expect(back.background).toEqual({ kind: "color", color: NAVY });
    expect((back.elements[0] as TextElement).color).toBe(BLACK);
  });
});

describe("the colour behind an element", () => {
  it("is what lies under it, not over it", () => {
    const doc = docWith([textEl("t"), shapeEl("s"), textEl("u")], { kind: "color", color: NAVY });
    expect(colourBehind(doc, "FRONT", "t")).toBe(NAVY);
    expect(colourBehind(doc, "FRONT", "u")).toBe("#C98D4E");
    expect(colourBehind(doc, "FRONT", "gone")).toBeNull();
    expect(colourBehind(doc, "BACK", "t")).toBeNull();
  });

  it("is that of all there is for what is still to come", () => {
    const doc = docWith([shapeEl("s")], { kind: "color", color: NAVY });
    expect(colourAt(doc, "FRONT", { u: 130, v: 140 })).toBe("#C98D4E");
    expect(colourAt(doc, "FRONT", { u: 20, v: 20 })).toBe(NAVY);
    expect(colourAt(doc, "BACK", { u: 20, v: 20 })).toBeNull();
  });
});
