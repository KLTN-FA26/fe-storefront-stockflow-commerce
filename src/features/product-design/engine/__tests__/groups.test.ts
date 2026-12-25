// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  addElement,
  addElements,
  copySurface,
  duplicateElement,
  removeElement,
  removeElements,
  restackElement,
} from "../document/commands";
import { emptyDocument } from "../document/factory";
import { groupParts, layerUnits, normalizeGroups } from "../document/groups";
import { designDocumentSchema, type DesignElement, type TextElement } from "../document/schema";
import { elementOutline } from "../geometry/element";
import { anchoredPlacement, groupElement, moveGroup, placeOffset } from "../geometry/group";
import { bagFront, bagM, cupBody, shapeEl, sizer, textEl } from "./fixtures";

const part = (id: string, groupId = "g", overrides: Partial<TextElement> = {}) =>
  textEl(id, { groupId, ...overrides });
const at = (u: number, v: number, rest = {}) => ({ u, v, rotationDeg: 0, scale: 1, ...rest });
const docOf = (...elements: DesignElement[]) => addElements(emptyDocument(bagM), "FRONT", elements);
const ids = (doc: ReturnType<typeof docOf>) => doc.surfaces.FRONT!.elements.map((el) => el.id);
const groupsOf = (doc: ReturnType<typeof docOf>, code: "FRONT" | "BACK" = "FRONT") =>
  doc.surfaces[code]!.elements.map((el) => (el.type === "text" ? el.groupId : undefined));

describe("groups of texts in the document (docs 12 BR-28)", () => {
  it("reads a group in one piece, on top where its top part was, and no group of one", () => {
    const parsed = designDocumentSchema.parse(
      docOf(part("a"), textEl("x"), part("b"), part("c", "alone"), textEl("y")),
    );
    expect(ids(parsed)).toEqual(["x", "a", "b", "c", "y"]);
    expect(groupsOf(parsed)).toEqual([undefined, "g", "g", undefined, undefined]);
  });

  it("leaves a design without groups as it was", () => {
    const doc = docOf(textEl("a"), shapeEl("s"));
    expect(normalizeGroups(doc.surfaces.FRONT!.elements)).toBe(doc.surfaces.FRONT!.elements);
    const bare = docOf(textEl("a", { bold: true, fontCode: "lobster" }), textEl("b"));
    expect(designDocumentSchema.parse(bare)).toEqual(bare);
  });

  it("refuses an id the backend would", () => {
    for (const groupId of ["", "g".repeat(65)]) {
      expect(designDocumentSchema.safeParse(docOf(part("a", groupId))).success).toBe(false);
    }
  });

  it("frees the text left alone when the others go", () => {
    const doc = docOf(part("a"), part("b"), part("c"));
    const two = removeElement(doc, "FRONT", "b");
    expect(groupsOf(two)).toEqual(["g", "g"]);
    expect(groupsOf(removeElement(two, "FRONT", "a"))).toEqual([undefined]);
    expect(ids(removeElements(doc, "FRONT", ["a", "b", "c"]))).toEqual([]);
  });

  it("adds all of a template or none", () => {
    const full = docOf(...Array.from({ length: 199 }, (_, i) => textEl(`t${i}`)));
    expect(addElements(full, "FRONT", [part("a"), part("b")])).toBe(full);
    expect(addElement(full, "FRONT", textEl("a"))).not.toBe(full);
  });

  it("moves a group past a layer, a layer past a group, and a part among its own", () => {
    const doc = docOf(textEl("x"), part("a"), part("b"), textEl("y"));
    expect(layerUnits(doc.surfaces.FRONT!.elements).map((unit) => unit.length)).toEqual([1, 2, 1]);
    expect(ids(restackElement(doc, "FRONT", "a", 1, true))).toEqual(["x", "y", "a", "b"]);
    expect(ids(restackElement(doc, "FRONT", "x", 1))).toEqual(["a", "b", "x", "y"]);
    expect(ids(restackElement(doc, "FRONT", "a", 1))).toEqual(["x", "b", "a", "y"]);
    expect(restackElement(doc, "FRONT", "b", 1)).toBe(doc);
  });

  it("copies a part as a loose text above the group, and a face's groups under ids of their own", () => {
    const doc = docOf(part("a"), part("b"), textEl("y"));
    const copied = duplicateElement(doc, "FRONT", "a", "c");
    expect(ids(copied)).toEqual(["a", "b", "c", "y"]);
    expect(groupsOf(copied)).toEqual(["g", "g", undefined, undefined]);
    let n = 0;
    const back = copySurface(doc, "FRONT", "BACK", () => `n${++n}`);
    const [first, second, loose] = groupsOf(back, "BACK");
    expect(first).toBeDefined();
    expect(second).toBe(first);
    expect(first).not.toBe("g");
    expect(loose).toBeUndefined();
  });
});

const TWO = [
  part("a", "g", { placement: at(100, 90) }),
  part("b", "g", { placement: at(120, 130) }),
];
const placementsOf = (moved: Map<string, unknown>) => [...moved.values()];

describe("the box of a group", () => {
  it("holds its parts, centred on its own placement", () => {
    const box = groupElement(TWO, bagFront, sizer);
    const own = sizer(TWO[0]!);
    expect(box.placement).toEqual(at(110, 110));
    expect(box.widthMm).toBeCloseTo(own.width + 20);
    expect(box.heightMm).toBeCloseTo(own.height + 40);
  });

  it("is turned as its parts are, and upright when they are not turned alike", () => {
    const spun = (id: string, deg: number) =>
      part(id, "g", { placement: at(100, 90, { rotationDeg: deg }) });
    const box = groupElement([spun("a", 30), spun("b", 30)], bagFront, sizer);
    expect(box.placement.rotationDeg).toBe(30);
    expect(box.widthMm).toBeCloseTo(sizer(spun("a", 0)).width);
    expect(groupElement([spun("a", 30), spun("b", 0)], bagFront, sizer).placement.rotationDeg).toBe(
      0,
    );
  });

  it("is locked by one part and hidden by all", () => {
    const [a, b] = TWO as [TextElement, TextElement];
    const box = groupElement([{ ...a, locked: true, hidden: true }, b], bagFront, sizer);
    expect([box.locked, box.hidden]).toEqual([true, false]);
  });

  it("bends with parts that follow the cup, its outline reaching their ends", () => {
    const [v0, v1] = cupBody.vRange;
    const mid = (v0 + v1) / 2;
    const parts = [
      part("a", "g", { wrap: true, placement: at(100, mid - 15) }),
      part("b", "g", { wrap: true, placement: at(100, mid + 15) }),
    ];
    const box = groupElement(parts, cupBody, sizer);
    expect(box.wrap).toBe(true);
    const spanU = (el: DesignElement) =>
      elementOutline(el, cupBody, sizer(el)).map((p) => cupBody.fromFlat(p.x, p.y).u);
    const [us, ends] = [spanU(box), parts.flatMap(spanU)];
    expect(Math.min(...us)).toBeCloseTo(Math.min(...ends), 1);
    expect(Math.max(...us)).toBeCloseTo(Math.max(...ends), 1);
  });
});

describe("moving a group", () => {
  const box = groupElement(TWO, bagFront, sizer);

  it("carries every part by the same step", () => {
    const moved = moveGroup(TWO, box.placement, at(120, 100), bagFront);
    expect(placementsOf(moved)).toEqual([at(110, 80), at(130, 120)]);
    expect(moveGroup(TWO, box.placement, box.placement, bagFront).get("a")).toBe(TWO[0]!.placement);
  });

  it("scales the parts and the gaps between them, and turns them about the middle", () => {
    const [a, b] = placementsOf(
      moveGroup(TWO, box.placement, { ...box.placement, scale: 2 }, bagFront),
    );
    expect(a).toEqual(at(90, 70, { scale: 2 }));
    expect(b).toEqual(at(130, 150, { scale: 2 }));
    const spun = moveGroup(TWO, box.placement, { ...box.placement, rotationDeg: 90 }, bagFront);
    expect(spun.get("a")).toMatchObject({ rotationDeg: 90 });
    expect(spun.get("a")!.u).toBeCloseTo(130);
    expect(spun.get("a")!.v).toBeCloseTo(100);
  });

  it("keeps the gaps in millimetres at every height of a cup", () => {
    const [v0, v1] = cupBody.vRange;
    const from = at(60, v0 + 25);
    const parts = [-10, 10].map((x, i) =>
      part(`p${i}`, "g", {
        wrap: true,
        placement: at(0, 0, placeOffset(cupBody, from, { x, y: x / 2 })),
      }),
    );
    const flatGap = ([p, q]: { u: number; v: number }[]) => {
      const [a, b] = [cupBody.toFlat(p!.u, p!.v), cupBody.toFlat(q!.u, q!.v)];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = [...moveGroup(parts, from, at(60, v1 - 25), cupBody).values()];
    expect(down[1]!.v - down[0]!.v).toBeCloseTo(10);
    // Along the arc the gap is the same length; as a straight line it differs by the curve alone.
    expect(Math.abs(flatGap(down) - flatGap(parts.map((p) => p.placement)))).toBeLessThan(0.1);
    const back = moveGroup(
      parts.map((p, i) => ({ ...p, placement: down[i]! })),
      at(60, v1 - 25),
      from,
      cupBody,
    );
    expect(back.get("p0")!.u).toBeCloseTo(parts[0]!.placement.u, 9);
  });
});

describe("retyping a text of a group", () => {
  const typed = (start: TextElement, contents: string[], surface = bagFront) =>
    contents.reduce((el, content) => {
      const next = { ...el, content };
      return { ...next, placement: anchoredPlacement(el, next, surface, sizer, true) };
    }, start);
  // Telex: the word shortens and lengthens as the tone lands.
  const TELEX = ["C", "Ca", "Car", "Cả", "Cảm", "Cảm ", "Cảm o", "Cảm ow", "Cảm ơ", "Cảm ơn"];
  const edge = (el: TextElement, side: -1 | 1) =>
    el.placement.u + (side * sizer(el).width * el.placement.scale) / 2;

  it("keeps the edge the text is aligned to while a word is composed", () => {
    for (const [align, side] of [
      ["left", -1],
      ["right", 1],
    ] as const) {
      const start = part("a", "g", { align, placement: at(100, 90, { scale: 1.5 }) });
      expect(edge(typed(start, TELEX), side)).toBeCloseTo(edge(start, side), 9);
    }
    const centred = part("a", "g", { placement: at(100, 90) });
    expect(typed(centred, TELEX).placement).toBe(centred.placement);
  });

  it("keeps the top of a text that gains a line, turned or bent", () => {
    const start = part("a", "g", { placement: at(100, 90) });
    const two = typed(start, ["Xin chào\nbạn"]);
    expect(two.placement.v - sizer(two).height / 2).toBeCloseTo(90 - sizer(start).height / 2);
    const spun = part("a", "g", { align: "left", placement: at(100, 90, { rotationDeg: 90 }) });
    const after = typed(spun, ["Xin chào nhé"]);
    expect(after.placement.u).toBeCloseTo(100);
    expect(after.placement.v).toBeGreaterThan(90);
    const bent = part("a", "g", {
      align: "left",
      wrap: true,
      placement: at(60, cupBody.vRange[0] + 30),
    });
    const left = (el: TextElement) => elementOutline(el, cupBody, sizer(el))[0]!;
    const typedBent = typed(bent, TELEX, cupBody);
    expect(left(typedBent).x).toBeCloseTo(left(bent).x, 6);
    expect(left(typedBent).y).toBeCloseTo(left(bent).y, 6);
  });

  it("lists the parts of a group", () => {
    expect(groupParts([...TWO, textEl("x")], "g").map((el) => el.id)).toEqual(["a", "b"]);
  });
});
