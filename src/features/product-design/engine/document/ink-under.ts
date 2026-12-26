import { basePath } from "../artwork/base-shape";
import { parseArtPath, type ArtCmd } from "../artwork/path";
import { pointInPolygon } from "../geometry/polygon";
import type { PointMm } from "../geometry/types";
import {
  slotCount,
  type Background,
  type DesignElement,
  type DesignLibrary,
  type Hex,
  type ImageElement,
  type LibraryDrawing,
  type ShapeElement,
} from "./schema";

// In one ink a thing shows only where it differs from what it lies on: ink on bare paper, or bare on ink. This is the
// "what it lies on": the topmost colour under a point.

/** A curve as this many chords is near enough to say on which side a point lies. */
const CHORDS = 4;

/** The rings of a shape and the box around them. */
type Outline = { rings: PointMm[][]; box: { x0: number; y0: number; x1: number; y1: number } };

/** The outline of `path`, its curves as chords. */
function outlineOf(path: readonly ArtCmd[]): Outline {
  const rings: PointMm[][] = [];
  let ring: PointMm[] = [];
  for (const cmd of path) {
    if (cmd.c === "M") rings.push((ring = [{ x: cmd.x, y: cmd.y }]));
    else if (cmd.c === "L") ring.push({ x: cmd.x, y: cmd.y });
    else if (cmd.c === "C") {
      const from = ring.at(-1) ?? { x: cmd.x, y: cmd.y };
      for (let i = 1; i <= CHORDS; i++) {
        const t = i / CHORDS;
        const s = 1 - t;
        const at = (a: number, b: number, c: number, d: number) =>
          s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
        ring.push({
          x: at(from.x, cmd.x1, cmd.x2, cmd.x),
          y: at(from.y, cmd.y1, cmd.y2, cmd.y),
        });
      }
    }
  }
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const { x, y } of rings.flat()) {
    box.x0 = Math.min(box.x0, x);
    box.y0 = Math.min(box.y0, y);
    box.x1 = Math.max(box.x1, x);
    box.y1 = Math.max(box.y1, y);
  }
  return { rings, box };
}

/** Holes are drawn as rings inside rings, so an odd number of them round the point is paint whatever the fill rule. */
const covers = ({ rings, box }: Outline, point: PointMm) =>
  point.x >= box.x0 &&
  point.x <= box.x1 &&
  point.y >= box.y0 &&
  point.y <= box.y1 &&
  rings.filter((ring) => pointInPolygon(point, ring)).length % 2 === 1;

/** What `read` says of a drawing, asked once: a library drawing never changes. */
function oncePerDrawing<T>(read: (drawing: LibraryDrawing) => T): (drawing: LibraryDrawing) => T {
  const known = new WeakMap<LibraryDrawing, { value: T }>();
  return (drawing) => {
    const kept = known.get(drawing) ?? { value: read(drawing) };
    known.set(drawing, kept);
    return kept.value;
  };
}

const outlinesOf = oncePerDrawing(({ shapes }) =>
  shapes.map(({ d }) => outlineOf(parseArtPath(d))),
);

/** The slot painted at `point` (the drawing's own units) by the first `count` shapes, the last on top. */
function slotAt(drawing: LibraryDrawing, point: PointMm, count = drawing.shapes.length) {
  const outlines = outlinesOf(drawing);
  for (let i = count - 1; i >= 0; i--) {
    const outline = outlines[i];
    if (outline && covers(outline, point)) return drawing.shapes[i]?.slot;
  }
  return undefined;
}

type Point = { u: number; v: number };

/** `point` of the surface in the element's own frame, in its mm before its scale. */
function localPoint({ placement, flipX, flipY }: ShapeElement | ImageElement, point: Point) {
  const angle = (-placement.rotationDeg * Math.PI) / 180;
  const [dx, dy] = [point.u - placement.u, point.v - placement.v];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return {
    x: ((dx * cos - dy * sin) / placement.scale) * (flipX ? -1 : 1),
    y: ((dx * sin + dy * cos) / placement.scale) * (flipY ? -1 : 1),
  };
}

/** The slot the drawing of `el`, its base aside, paints at `local` (its own mm), if any. */
function slotOf(el: ShapeElement, library: DesignLibrary, local: PointMm) {
  const drawing = library[el.drawing];
  return (
    drawing &&
    slotAt(drawing, {
      x: (local.x / el.widthMm + 0.5) * drawing.width,
      y: (local.y / el.heightMm + 0.5) * drawing.height,
    })
  );
}

/** The colour a shape paints at `point`, if any. */
function shapeColourAt(el: ShapeElement, library: DesignLibrary, point: Point) {
  const local = localPoint(el, point);
  const slot = slotOf(el, library, local);
  if (slot !== undefined) return el.colors[slot];
  const { base } = el;
  return base && covers(outlineOf(basePath(base.shape, el.widthMm, el.heightMm)), local)
    ? base.color
    : undefined;
}

function isInFrame(el: ImageElement, point: Point) {
  const { x, y } = localPoint(el, point);
  return Math.abs(x) <= el.widthMm / 2 && Math.abs(y) <= el.heightMm / 2;
}

/**
 * The colour under `point`: of the topmost shape of `below` there, else the ground's; `null` is the bare stock.
 * `plain` is false where a picture or a pattern lies there: that may show anything, and only the customer can tell.
 * Texts and brush strokes are too thin to lie on.
 */
export function colourUnder(
  point: Point,
  below: readonly DesignElement[],
  library: DesignLibrary,
  ground: Background,
): { under: Hex | null; plain: boolean } {
  let plain = ground.kind !== "pattern";
  for (const el of below.toReversed()) {
    if (el.hidden) continue;
    if (el.type === "image" && isInFrame(el, point)) plain = false;
    const colour = el.type === "shape" ? shapeColourAt(el, library, point) : undefined;
    if (colour) return { under: colour, plain };
  }
  return { under: ground.kind === "color" ? ground.color : null, plain };
}

/** A shape is a plate where it is painted this far round a point, in shares of its shorter side. */
const PLATE_ROUND = 0.1;
const TRIED_ROUND = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Whether the drawing of `el` is plain paint round `point`: words there lie on it, not between its details. */
function isPlateAt(el: ShapeElement, library: DesignLibrary, point: Point): boolean {
  const { x, y } = localPoint(el, point);
  const reach = PLATE_ROUND * Math.min(el.widthMm, el.heightMm);
  return TRIED_ROUND.every(
    ([dx, dy]) => slotOf(el, library, { x: x + dx * reach, y: y + dy * reach }) !== undefined,
  );
}

/** The ids of the shapes of `elements` that another of them lies on, as words do on a label. */
export function platesOf(
  elements: readonly DesignElement[],
  library: DesignLibrary,
): ReadonlySet<string> {
  const shown = elements.filter((el) => !el.hidden);
  return new Set(
    shown.flatMap(({ placement }, i) =>
      shown
        .slice(0, i)
        .flatMap((el) => (el.type === "shape" && isPlateAt(el, library, placement) ? [el.id] : [])),
    ),
  );
}

/** Points of a shape's outline tried against the shapes below it; more would tell nothing new. */
const TRIED = 24;

/**
 * For every slot of the drawing, the slot most of it lies on (`null`: on nothing of the drawing). A leaf's vein lies
 * on the leaf; in the leaf's own ink it would be gone.
 */
export const slotsBelow = oncePerDrawing((drawing): (number | null)[] => {
  const votes = Array.from({ length: slotCount(drawing) }, () => new Map<number | null, number>());
  outlinesOf(drawing).forEach(({ rings }, i) => {
    const slot = drawing.shapes[i]?.slot ?? 0;
    const points = rings.flat();
    const step = Math.max(1, Math.floor(points.length / TRIED));
    for (let k = 0; k < points.length; k += step) {
      const point = points[k];
      if (!point) continue;
      const under = slotAt(drawing, point, i) ?? null;
      // On its own colour it is one shape in two parts, which says nothing.
      if (under === slot) continue;
      const own = votes[slot];
      own?.set(under, (own.get(under) ?? 0) + 1);
    }
  });
  return votes.map((counts) => {
    const [most] = [...counts].sort((a, b) => b[1] - a[1]);
    return most?.[0] ?? null;
  });
});
