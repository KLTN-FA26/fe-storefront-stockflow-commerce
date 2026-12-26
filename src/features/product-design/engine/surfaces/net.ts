import type { ProductKind } from "../template/schema";

// The faces of a product laid flat beside one another, as the sheet it is folded from: a bag's in one row, a box's as a
// cross round its lid. What runs over an edge of the product runs on over the same edge here.

/** A face as wide and as tall as its flat drawing, in mm. */
type Face = { code: string; width: number; height: number };

/** A face's middle in the net, and how many quarters it is turned clockwise there. */
export type NetPlace = { code: string; x: number; y: number; quarters: 0 | 1 | 2 | 3 };
export type Net = { width: number; height: number; places: NetPlace[] };

/** Round a bag from its front, seen from outside: each face's right edge is the next one's left edge. */
const BAG_ROUND = ["FRONT", "RIGHT", "BACK", "LEFT"];

const roundOrder = (code: string) => {
  const at = BAG_ROUND.indexOf(code);
  return at < 0 ? BAG_ROUND.length : at;
};

/** One beside the other, their middles in line. */
function row(faces: readonly Face[], gap: number): Net {
  const height = Math.max(0, ...faces.map((face) => face.height));
  let right = 0;
  const places = faces.map(({ code, width }, i): NetPlace => {
    const left = i === 0 ? 0 : right + gap;
    right = left + width;
    return { code, x: left + width / 2, y: height / 2, quarters: 0 };
  });
  return { width: right, height, places };
}

/**
 * The box opened round its lid: down the middle the back (its top edge is the hinge, so it stands on its head), the
 * lid, the front and the base; the two sides beside the lid, turned so that their top edges meet it.
 */
function cross(byCode: ReadonlyMap<string, Face>, gap: number): Net | null {
  const [top, front, back, left, right, bottom] = [
    "TOP",
    "FRONT",
    "BACK",
    "LEFT",
    "RIGHT",
    "BOTTOM",
  ].map((code) => byCode.get(code));
  if (!top || !front || !back || !left || !right || !bottom) return null;
  const lidLeft = left.height + gap;
  const middle = lidLeft + top.width / 2;
  const lidTop = back.height + gap;
  const frontTop = lidTop + top.height + gap;
  const bottomTop = frontTop + front.height + gap;
  const beside = lidTop + top.height / 2;
  return {
    width: lidLeft + top.width + gap + right.height,
    height: bottomTop + bottom.height,
    places: [
      { code: "TOP", x: middle, y: beside, quarters: 0 },
      { code: "FRONT", x: middle, y: frontTop + front.height / 2, quarters: 0 },
      { code: "BACK", x: middle, y: back.height / 2, quarters: 2 },
      { code: "LEFT", x: left.height / 2, y: beside, quarters: 1 },
      { code: "RIGHT", x: lidLeft + top.width + gap + right.height / 2, y: beside, quarters: 3 },
      { code: "BOTTOM", x: middle, y: bottomTop + bottom.height / 2, quarters: 0 },
    ],
  };
}

/** The net of a product of a kind; `gap` mm of air between its faces, none where they are to touch as on the sheet. */
export function netOf(kind: ProductKind, faces: readonly Face[], gap = 0): Net {
  const box =
    kind === "parametric-box" ? cross(new Map(faces.map((face) => [face.code, face])), gap) : null;
  if (box) return box;
  const inOrder = [...faces].sort((a, b) => roundOrder(a.code) - roundOrder(b.code));
  return row(inOrder, gap);
}
