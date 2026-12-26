import { describe, expect, it } from "vitest";

import { copyFace } from "../components/studio/element-actions";
import {
  addElement,
  createEditor,
  createSurfaces,
  emptyDocument,
  type DesignElement,
  type PrintAreaCode,
} from "../engine";
import { boxM, sizer, textEl } from "../engine/__tests__/fixtures";

// "Sao chép sang mặt khác" between faces of different shapes: a box's lid is 200 x 150 mm, its front 200 x 80 mm.

const surfaces = createSurfaces(boxM);

/** A point of the face `code`, by its shares of the width and the height. */
function pointOf(code: PrintAreaCode, across: number, down: number) {
  const { uRange, vRange } = surfaces.byCode[code]!;
  const at = ([from, to]: [number, number], share: number) => from + share * (to - from);
  return { u: at(uRange, across), v: at(vRange, down), rotationDeg: 0, scale: 1 };
}

function copied(elements: DesignElement[], from: PrintAreaCode, to: PrintAreaCode) {
  const document = elements.reduce((doc, el) => addElement(doc, from, el), emptyDocument(boxM));
  const editor = createEditor({ template: boxM, document });
  copyFace({ editor, surfaces, sizer }, from, to);
  return editor.store.getState().document.surfaces[to]!.elements.map(({ placement }) => placement);
}

describe("a face copied to another one of the box", () => {
  it("keeps each element's place across the face and down it", () => {
    const elements = [
      textEl("middle", { placement: pointOf("TOP", 0.5, 0.5) }),
      textEl("low", { placement: pointOf("TOP", 0.25, 0.8) }),
    ];
    const [middle, low] = copied(elements, "TOP", "FRONT");
    expect(middle).toMatchObject(pointOf("FRONT", 0.5, 0.5));
    expect(low!.u).toBeCloseTo(pointOf("FRONT", 0.25, 0.8).u, 6);
    expect(low!.v).toBeCloseTo(pointOf("FRONT", 0.25, 0.8).v, 6);
  });

  it("keeps a group together", () => {
    const { u, v } = pointOf("TOP", 0.5, 0.5);
    const line = (id: string, dy: number) =>
      textEl(id, { groupId: "g", placement: { u, v: v + dy, rotationDeg: 0, scale: 1 } });
    const [first, second] = copied([line("a", -8), line("b", 8)], "TOP", "FRONT");
    expect(second!.v - first!.v).toBeCloseTo(16, 6);
    expect(first!.u).toBeCloseTo(pointOf("FRONT", 0.5, 0.5).u, 6);
  });
});
