import type { PathCmd, RectMm } from "./engine/geometry/types";
import { printFrames, windowPath } from "./engine/surfaces/print-frames";
import { createSurfaces } from "./engine/surfaces";
import type { CustomizationTemplate } from "./engine/template/schema";
import type { PrintOption } from "./print-option-schema";

// Where a print choice prints on the product, as SVG paths in flat mm (the launcher's coverage figure, SF-2): each
// print area's unrolled outline, the windows its layout prints (BE `PrintFrames`) and the seam it keeps clear.

export type CoverageFace = {
  code: string;
  bounds: RectMm;
  /** The whole wall (a cup) or side (a bag). */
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
  const cup = template.model.kind === "parametric-cup";
  return set.order.flatMap((code) => {
    const surface = set.byCode[code];
    if (!surface) return [];
    const frames = printFrames(option, surface, cup);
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

const GAP_RATIO = 0.08;

/**
 * The faces side by side for one figure, each moved to its slot and centred on the tallest; `width` and `tallest` size
 * the figure's view box.
 */
export function layoutFaces(faces: readonly CoverageFace[]): {
  placed: { face: CoverageFace; transform: string }[];
  width: number;
  tallest: number;
} {
  const tallest = Math.max(0, ...faces.map((f) => f.bounds.height));
  const gap = tallest * GAP_RATIO;
  const starts = faces.reduce<number[]>(
    (acc, face, i) => [
      ...acc,
      i === 0 ? 0 : (acc[i - 1] ?? 0) + (faces[i - 1]?.bounds.width ?? 0) + gap,
    ],
    [],
  );
  const placed = faces.map((face, i) => ({
    face,
    transform: `translate(${round((starts[i] ?? 0) - face.bounds.x)} ${round(-face.bounds.y + (tallest - face.bounds.height) / 2)})`,
  }));
  const last = faces.length - 1;
  const width = last < 0 ? 0 : (starts[last] ?? 0) + (faces[last]?.bounds.width ?? 0);
  return { placed, width, tallest };
}
