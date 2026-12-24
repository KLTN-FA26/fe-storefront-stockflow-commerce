import type { Placement, ShapeElement, TextElement } from "../document/schema";
import type { PrintSurface } from "../surfaces/types";
import { arcOffsetU, elementMatrix, isWrapped, uPerFlatMm, type ElementSizer } from "./element";
import { applyToPoint } from "./affine";
import { boundsOf } from "./polygon";
import type { PointMm } from "./types";

// Moving a group of texts as one (docs 12 BR-28). A group has no box of its own in the document: `groupElement` makes
// one from its parts, everything the customer does to the group changes where that box is, and `moveGroup` carries the
// parts along. One rule for dragging, scaling, turning, centring and nudging, so the parts never drift apart.

const RAD = Math.PI / 180;
/** Rounds of putting a retyped text back on its edge; each leaves a small part of the error of the one before. */
const ANCHOR_ROUNDS = 6;

const turned = ({ x, y }: PointMm, rad: number): PointMm => ({
  x: x * Math.cos(rad) - y * Math.sin(rad),
  y: x * Math.sin(rad) + y * Math.cos(rad),
});

/** The corners of a part in `(u, v)`. */
function cornersOf(part: TextElement, surface: PrintSurface, sizer: ElementSizer) {
  const { u, v, scale, rotationDeg } = part.placement;
  const { x, y, width, height } = sizer(part);
  const rad = isWrapped(part, surface) ? 0 : rotationDeg * RAD;
  const perMm = uPerFlatMm(surface, u, v);
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ].map((corner) => {
    const at = turned(corner, rad);
    return { u: u + at.x * scale * perMm, v: v + at.y * scale };
  });
}

/**
 * The group as one element: the box around its parts, turned as they are when all are turned alike. It is never in a
 * document; the stage frames it, hit-tests it and drags it as it does a shape. Locked when a part is, so a locked part
 * holds the whole group.
 */
export function groupElement(
  parts: readonly TextElement[],
  surface: PrintSurface,
  sizer: ElementSizer,
): ShapeElement {
  const [first] = parts;
  if (!first) throw new Error("A group needs a part");
  const wrapped = parts.every((part) => isWrapped(part, surface));
  const { rotationDeg } = first.placement;
  const alike = parts.every((part) => part.placement.rotationDeg === rotationDeg);
  const turn = alike && !wrapped ? rotationDeg : 0;
  const corners = parts.flatMap((part) => cornersOf(part, surface, sizer));

  /** The box about `at`, in mm there, and where its middle is. */
  const around = (at: { u: number; v: number }) => {
    const perMm = uPerFlatMm(surface, at.u, at.v);
    const box = boundsOf(
      corners.map(({ u, v }) => turned({ x: (u - at.u) / perMm, y: v - at.v }, -turn * RAD)),
    );
    const middle = turned({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, turn * RAD);
    return { box, u: at.u + middle.x * perMm, v: at.v + middle.y };
  };
  // Twice: on a cup a millimetre is measured at the box's own middle, known only after the first time.
  const { u, v } = around(first.placement);
  const { box } = around({ u, v });

  return {
    id: first.groupId ?? first.id,
    type: "shape",
    name: first.name,
    hidden: parts.every((part) => part.hidden),
    locked: parts.some((part) => part.locked),
    opacity: first.opacity,
    placement: { u, v, rotationDeg: turn, scale: 1 },
    ...(wrapped ? { wrap: true } : {}),
    drawing: "",
    colors: [],
    widthMm: box.width,
    heightMm: box.height,
    flipX: false,
    flipY: false,
  };
}

/** Where a part sits on the group's box placed `at`: `offset` mm from its middle, along the surface's own upright. */
export function placeOffset(
  surface: PrintSurface,
  at: { u: number; v: number },
  offset: PointMm,
): { u: number; v: number } {
  const v = at.v + offset.y;
  // Along a cup a millimetre is more of its circumference the lower it is: measured at the part's own height.
  return { u: at.u + offset.x * uPerFlatMm(surface, at.u, v), v };
}

/** Where each part goes, by id, when the group's box goes `from` one placement `to` another, on `target` if that is another surface. */
export function moveGroup(
  parts: readonly TextElement[],
  from: Placement,
  to: Placement,
  surface: PrintSurface,
  target: PrintSurface = surface,
): Map<string, Placement> {
  const still =
    target === surface &&
    from.u === to.u &&
    from.v === to.v &&
    from.rotationDeg === to.rotationDeg &&
    from.scale === to.scale;
  const factor = to.scale / from.scale;
  const turn = to.rotationDeg - from.rotationDeg;
  return new Map(
    parts.map(({ id, placement: p }) => {
      if (still) return [id, p];
      const offset = { x: (p.u - from.u) / uPerFlatMm(surface, p.u, p.v), y: p.v - from.v };
      const moved = turned({ x: offset.x * factor, y: offset.y * factor }, turn * RAD);
      const rotationDeg =
        turn === 0 ? p.rotationDeg : ((((p.rotationDeg + turn) % 360) + 540) % 360) - 180;
      return [id, { ...placeOffset(target, to, moved), rotationDeg, scale: p.scale * factor }];
    }),
  );
}

/**
 * Where a text goes when an edit changes its size and the edge it is aligned to must stay: the left edge of a
 * left-aligned text, the right one of a right-aligned, the middle of a centred. With `keepTop` its top edge stays too.
 */
export function anchoredPlacement(
  before: TextElement,
  after: TextElement,
  surface: PrintSurface,
  sizer: ElementSizer,
  keepTop: boolean,
): Placement {
  const p = before.placement;
  const wrapped = isWrapped(after, surface);
  /** What stays: the middle of the edge the text is aligned to, or that edge's top corner, in its own mm. */
  const anchorOf = (el: TextElement): PointMm => {
    const { width, height } = sizer(el);
    const side = { left: -1, center: 0, right: 1 }[after.align];
    return { x: (side * width) / 2, y: keepTop ? -height / 2 : 0 };
  };
  const [was, is] = [anchorOf(before), anchorOf(after)];
  if (was.x === is.x && was.y === is.y) return p;
  if (wrapped)
    return { ...p, u: arcOffsetU(surface, p, was.x - is.x), v: p.v + (was.y - is.y) * p.scale };
  const target = applyToPoint(elementMatrix(before, surface), was);
  let at = p;
  // On a cup a flat text leans with the place its middle is at: moving it turns it a little, so it is put again.
  for (let round = 0; round < ANCHOR_ROUNDS; round++) {
    const now = applyToPoint(elementMatrix({ ...after, placement: at }, surface), is);
    const middle = surface.toFlat(at.u, at.v);
    const next = surface.fromFlat(middle.x + target.x - now.x, middle.y + target.y - now.y);
    at = { ...p, ...next };
  }
  return at;
}
