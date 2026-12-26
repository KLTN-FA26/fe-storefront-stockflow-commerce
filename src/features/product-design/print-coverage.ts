import type { PathCmd, RectMm } from "./engine/geometry/types";
import { netOf } from "./engine/surfaces/net";
import { printFrames, windowPath } from "./engine/surfaces/print-frames";
import { createSurfaces } from "./engine/surfaces";
import type { CustomizationTemplate, ProductKind } from "./engine/template/schema";
import type { PrintOption } from "./print-option-schema";

// Where a print choice prints on the product, as SVG paths in flat mm (the launcher's coverage figure, SF-2): each
// print area's unrolled outline, the windows its layout prints (BE `PrintFrames`) and the seam it keeps clear.

export type CoverageFace = {
  code: string;
  bounds: RectMm;
  /** The whole wall (a cup), side (a bag) or face (a box). */
  product: string;
  /** The print area. */
  area: string;
  /** What this choice prints: its frames, or the whole area when it has none. Empty when the face is left out. */
  printed: string[];
  /** The seam strips a wrap keeps clear. */
  seams: string[];
};

const TAU = Math.PI * 2;
const round = (n: number) => Math.round(n * 100) / 100;
const at = (x: number, y: number) => `${round(x)} ${round(y)}`;

/** A canvas arc (angle 0 is +x, positive turns clockwise on screen) as SVG arc segments from the current point. */
function arc(cmd: Extract<PathCmd, { c: "A" }>, first: boolean): string {
  const point = (angle: number) =>
    at(cmd.cx + cmd.r * Math.cos(angle), cmd.cy + cmd.r * Math.sin(angle));
  const raw = cmd.ccw ? cmd.start - cmd.end : cmd.end - cmd.start;
  const sweep = raw >= TAU ? TAU : ((raw % TAU) + TAU) % TAU;
  const turn = cmd.ccw ? -1 : 1;
  const r = round(cmd.r);
  const flag = cmd.ccw ? 0 : 1;
  const lead = `${first ? "M" : "L"}${point(cmd.start)}`;
  if (sweep >= TAU - 1e-9) {
    // A full circle cannot be one SVG arc: two halves.
    const half = cmd.start + (turn * TAU) / 2;
    return `${lead}A${r} ${r} 0 1 ${flag} ${point(half)}A${r} ${r} 0 1 ${flag} ${point(cmd.start)}`;
  }
  return `${lead}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} ${flag} ${point(cmd.start + turn * sweep)}`;
}

/** An engine path as an SVG `d`. */
export function svgPath(path: readonly PathCmd[]): string {
  return path
    .map((cmd, i) => {
      if (cmd.c === "Z") return "Z";
      if (cmd.c === "A") return arc(cmd, i === 0);
      return `${cmd.c}${at(cmd.x, cmd.y)}`;
    })
    .join("");
}

/** The faces of `template` with what `option` prints on each, in print-area order. */
export function printCoverage(
  template: CustomizationTemplate,
  option: PrintOption,
): CoverageFace[] {
  const set = createSurfaces(template);
  return set.order.flatMap((code) => {
    const surface = set.byCode[code];
    if (!surface) return [];
    const frames = printFrames(option, surface, template.model.kind);
    const printed = !frames.printed
      ? []
      : frames.framed
        ? frames.windows.map((w) => svgPath(windowPath(surface, w)))
        : [svgPath(surface.outline())];
    const seams = frames.seam
      ? [
          { u0: surface.uRange[0], u1: frames.seam.from },
          { u0: frames.seam.to, u1: surface.uRange[1] },
        ].map((strip) =>
          svgPath(windowPath(surface, { ...strip, v0: surface.vRange[0], v1: surface.vRange[1] })),
        )
      : [];
    return [
      {
        code,
        bounds: surface.flatBounds,
        product: svgPath(surface.productOutline()),
        area: svgPath(surface.outline()),
        printed,
        seams,
      },
    ];
  });
}

/** Air between the faces, as a share of the tallest one: which one prints is told apart at the size of a card. */
const GAP_RATIO = 0.08;

/** The faces of a product laid out for one figure, each moved to its place; `width` and `height` size its view box. */
export function layoutFaces(
  faces: readonly CoverageFace[],
  kind: ProductKind,
): {
  placed: { face: CoverageFace; transform: string }[];
  width: number;
  height: number;
} {
  const gap = Math.max(0, ...faces.map(({ bounds }) => bounds.height)) * GAP_RATIO;
  const net = netOf(
    kind,
    faces.map(({ code, bounds: { width, height } }) => ({ code, width, height })),
    gap,
  );
  const placed = net.places.flatMap(({ code, x, y, quarters }) => {
    const face = faces.find((each) => each.code === code);
    if (!face) return [];
    const { bounds } = face;
    const middle = at(-bounds.x - bounds.width / 2, -bounds.y - bounds.height / 2);
    const turn = quarters ? ` rotate(${quarters * 90})` : "";
    return [{ face, transform: `translate(${at(x, y)})${turn} translate(${middle})` }];
  });
  return { placed, width: net.width, height: net.height };
}
