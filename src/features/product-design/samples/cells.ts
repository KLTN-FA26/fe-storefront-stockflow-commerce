import { uPerFlatMm } from "../engine/geometry/element";
import type { PrintSurface, SurfaceSet } from "../engine/surfaces";
import { printFrames, type FrameWindow, type PrintFrames } from "../engine/surfaces/print-frames";
import type { CustomizationTemplate, PrintAreaCode, ProductKind } from "../engine/template/schema";
import type { PrintOption } from "../print-option-schema";

// Where a sample may put things. A face of a bag or a box is one cell. A cup's wall is three or more, side by side
// between the strips of its seam: whoever holds it reads the name, and nothing lies where the ends are glued. A cup
// printed in frames has one cell a frame.

/** What a cell is to the product: `main` is where it is looked at first. */
export type Place = "main" | "wall" | "side" | "foot";

export type Cell = {
  code: PrintAreaCode;
  place: Place;
  /** Its middle and its lower edge, in surface coordinates. */
  u: number;
  v: number;
  foot: number;
  /** How far it reaches along `u`. */
  span: number;
  /** As it lies on the product, in mm: across its middle, and down. */
  width: number;
  height: number;
  /** How wide it is at the row `v`: the wall of a tapered cup is wider at the rim. */
  widthAt(v: number): number;
};

/** What a sample has to know of the product to be laid on it. */
export type SampleProduct = {
  template: CustomizationTemplate;
  surfaces: SurfaceSet;
  /** The chosen way of printing; absent when the design has none. */
  option: PrintOption | undefined;
  /** The design is printed in one ink ("1 màu"). */
  isOneInk: boolean;
};

/** How many cells stand round a cup's wall. */
export type Around = (wall: Cell) => number;
const THREE: Around = () => 3;

const PLACES: Record<ProductKind, Partial<Record<PrintAreaCode, Place>>> = {
  "parametric-cup": {},
  "parametric-bag": { LEFT: "side", RIGHT: "side" },
  "parametric-box": { FRONT: "wall", BACK: "wall", LEFT: "side", RIGHT: "side", BOTTOM: "foot" },
  gltf: {},
};

function cellOn(surface: PrintSurface, w: FrameWindow, place: Place): Cell {
  const [u, v] = [(w.u0 + w.u1) / 2, (w.v0 + w.v1) / 2];
  const span = w.u1 - w.u0;
  const widthAt = (row: number) => span / uPerFlatMm(surface, u, row);
  return {
    code: surface.code,
    place,
    u,
    v,
    foot: w.v1,
    span,
    width: widthAt(v),
    height: w.v1 - w.v0,
    widthAt,
  };
}

/** The stretches of `surface` a sample fills. */
function stretches(
  surface: PrintSurface,
  frames: PrintFrames | null,
  kind: ProductKind,
  around: Around,
): FrameWindow[] {
  const [u0, u1] = surface.uRange;
  const [v0, v1] = surface.vRange;
  const windows = frames?.windows ?? [{ u0, u1, v0, v1 }];
  const [first] = windows;
  const allRound = first !== undefined && first.u0 === u0 && first.u1 === u1;
  if (kind !== "parametric-cup" || !allRound) return windows;
  const { from, to } = frames?.seam ?? { from: u0, to: u1 };
  const count = around(cellOn(surface, { ...first, u0: from, u1: to }, "main"));
  const step = (to - from) / count;
  return Array.from({ length: count }, (_, i) => ({
    ...first,
    u0: from + i * step,
    u1: from + (i + 1) * step,
  }));
}

/** The cells of the product in the order of its print areas; none on a face `option` does not print. */
export function cellsOf(
  { template, surfaces, option }: SampleProduct,
  around: Around = THREE,
): Cell[] {
  const { kind } = template.model;
  return template.printAreas.flatMap(({ code }) => {
    const surface = surfaces.byCode[code];
    if (!surface) return [];
    const frames = option ? printFrames(option, surface, kind) : null;
    if (frames && !frames.printed) return [];
    const place = PLACES[kind][code] ?? "main";
    return stretches(surface, frames, kind, around).map((w) => cellOn(surface, w, place));
  });
}

/**
 * `count` copies of a drawing side by side from edge to edge of the cell, standing on its foot: how large each is, and
 * the row of its middle. The drawing is `ratio` times as high as it is wide, and takes `share` of the width there is for
 * each.
 */
export function standingRow(cell: Cell, ratio: number, count: number, share = 1) {
  // On a cup the row a thing is as wide as asked on is the one of its own middle, which hangs on how high it is.
  let width = (cell.width / count) * share;
  for (let i = 0; i < 4; i++)
    width = (cell.widthAt(cell.foot - (width * ratio) / 2) / count) * share;
  const height = width * ratio;
  return { width, height, v: cell.foot - height / 2 };
}
