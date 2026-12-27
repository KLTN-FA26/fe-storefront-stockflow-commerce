import type { PathCmd } from "../geometry/types";
import type { ProductKind } from "../template/schema";
import type { PrintSurface, SurfacePoint } from "./types";

// Where a print layout lets a design print on one print area (FE-02 §A1, SF-7), as BE `PrintFrames` works it out, in
// the area's surface coordinates: the frames an element must sit in, the seam it must keep out of, the safe lines it
// should keep inside, the bleed it may reach into past a frame's edge.
//  - A cup on one side: one frame `frameWidthMm` wide, centred on the front (the middle of the unrolled band).
//  - A cup on two sides: two frames at a quarter and three quarters of the band.
//  - A cup all round: the whole band; the seam is the strip `seamGapMm` wide where the band's ends meet, half at each
//    end of the canvas. A paper cup's ends are glued there; a plastic cup's print leaves a gap (`gapClip`).
//  - A frame is `frameHeightMm` tall (the band when none), centred on the band; one wider or taller is cut to it.
//  - A bag: each face is its own frame; one side prints FRONT, two sides FRONT and BACK, all round every face.
//  - A box: as a bag, but it is the lid that is seen first: one side prints TOP, two sides TOP and FRONT.

/** The rules of a print option the frames need (`PrintOption`). */
export type FrameRules = {
  printLayout: string;
  frameWidthMm?: number | null | undefined;
  frameHeightMm?: number | null | undefined;
  seamMode?: string | null | undefined;
  seamGapMm?: number | null | undefined;
  safeTopMm?: number | null | undefined;
  safeBottomMm?: number | null | undefined;
  safeSideMm?: number | null | undefined;
  bleedMm?: number | null | undefined;
};

/** A rectangle of surface coordinates: `u` across, `v` down. */
export type FrameWindow = { u0: number; u1: number; v0: number; v1: number };

export type PrintFrames = {
  /** The layout prints this area (a face of a bag or a box it leaves out does not). */
  printed: boolean;
  windows: FrameWindow[];
  /** The frames are narrower than the area: being on the area is not enough. */
  framed: boolean;
  /** The seam strip's inner edges, and its mode; null without one. */
  seam: { from: number; to: number; mode: string } | null;
  safe: { top: number; bottom: number; side: number };
  bleed: number;
};

/** The faces a layout prints where it does not print them all (BE `PrintFrames.BAG_FACES`, `BOX_FACES`). */
const SOME_FACES: Partial<Record<ProductKind, Readonly<Record<string, readonly string[]>>>> = {
  "parametric-bag": { ONE_SIDE: ["FRONT"], TWO_SIDES: ["FRONT", "BACK"] },
  "parametric-box": { ONE_SIDE: ["TOP"], TWO_SIDES: ["TOP", "FRONT"] },
};

/**
 * Whether a design printed in `layout` prints on the print area `code` of a product: every area of a cup, and every
 * face of a bag or a box but those its layout leaves out. Without a print choice (`layout` undefined) every area
 * prints.
 */
export function facePrinted(layout: string | undefined, code: string, kind: ProductKind): boolean {
  const faces = layout === undefined ? undefined : SOME_FACES[kind]?.[layout];
  return faces === undefined || faces.includes(code);
}

/** The frames of `rules` on `surface`, a cup's band or a face of a bag or a box. */
export function printFrames(
  rules: FrameRules,
  surface: PrintSurface,
  kind: ProductKind,
): PrintFrames {
  const [u0, u1] = surface.uRange;
  const [v0, v1] = surface.vRange;
  const safe = {
    top: rules.safeTopMm ?? 0,
    bottom: rules.safeBottomMm ?? 0,
    side: rules.safeSideMm ?? 0,
  };
  const bleed = rules.bleedMm ?? 0;
  const whole: FrameWindow = { u0, u1, v0, v1 };
  if (kind !== "parametric-cup") {
    const printed = facePrinted(rules.printLayout, surface.code, kind);
    return { printed, windows: [whole], framed: false, seam: null, safe, bleed };
  }
  const around = u1 - u0;
  const band = v1 - v0;
  const height = Math.min(rules.frameHeightMm ?? band, band);
  const top = v0 + (band - height) / 2;
  const bottom = top + height;
  const frame = (mid: number, width: number): FrameWindow => ({
    u0: mid - width / 2,
    u1: mid + width / 2,
    v0: top,
    v1: bottom,
  });
  if (rules.printLayout === "ONE_SIDE") {
    const width = Math.min(rules.frameWidthMm ?? around, around);
    return {
      printed: true,
      windows: [frame(u0 + around / 2, width)],
      framed: true,
      seam: null,
      safe,
      bleed,
    };
  }
  if (rules.printLayout === "TWO_SIDES") {
    const width = Math.min(rules.frameWidthMm ?? around / 2, around / 2);
    const windows = [frame(u0 + around / 4, width), frame(u0 + (3 * around) / 4, width)];
    return { printed: true, windows, framed: true, seam: null, safe, bleed };
  }
  const gap = Math.min(rules.seamGapMm ?? 0, around);
  const seam =
    rules.seamMode && gap > 0
      ? { from: u0 + gap / 2, to: u1 - gap / 2, mode: rules.seamMode }
      : null;
  return {
    printed: true,
    windows: [{ u0, u1, v0: top, v1: bottom }],
    framed: height < band,
    seam,
    safe,
    bleed,
  };
}

/** Whether every point sits in one frame, grown by the bleed past its edges (not past a seam). */
export function inFrame(frames: PrintFrames, points: readonly SurfacePoint[]): boolean {
  const sides = frames.seam ? 0 : frames.bleed;
  return frames.windows.some((w) =>
    points.every(
      (p) =>
        p.u >= w.u0 - sides &&
        p.u <= w.u1 + sides &&
        p.v >= w.v0 - frames.bleed &&
        p.v <= w.v1 + frames.bleed,
    ),
  );
}

/** Whether any point lies on the seam strip. */
export function onSeam(frames: PrintFrames, points: readonly SurfacePoint[]): boolean {
  const { seam } = frames;
  return seam !== null && points.some((p) => p.u < seam.from || p.u > seam.to);
}

const STEPS = 48;

/** A closed path along the rectangle `w` of surface coordinates, in flat mm (sampled: a cup's band is curved). */
export function windowPath(surface: PrintSurface, w: FrameWindow): PathCmd[] {
  const points: SurfacePoint[] = [];
  for (let i = 0; i <= STEPS; i++) points.push({ u: w.u0 + ((w.u1 - w.u0) * i) / STEPS, v: w.v0 });
  for (let i = 0; i <= STEPS; i++) points.push({ u: w.u1, v: w.v0 + ((w.v1 - w.v0) * i) / STEPS });
  for (let i = 0; i <= STEPS; i++) points.push({ u: w.u1 - ((w.u1 - w.u0) * i) / STEPS, v: w.v1 });
  for (let i = 0; i <= STEPS; i++) points.push({ u: w.u0, v: w.v1 - ((w.v1 - w.v0) * i) / STEPS });
  return [
    ...points.map((p, i) => {
      const f = surface.toFlat(p.u, p.v);
      return i === 0 ? { c: "M" as const, x: f.x, y: f.y } : { c: "L" as const, x: f.x, y: f.y };
    }),
    { c: "Z" as const },
  ];
}

/**
 * What prints of a cup printed all round whose print leaves a gap where its two ends meet (a plastic cup, printed when
 * it is formed), grown by `bleed` above and below; null for any other. The gap is bare on the cup and in the print file
 * alike, the background too (owner decision 2026-12-27). A paper cup's ends are glued one over the other: nothing of
 * the wall stays bare there.
 */
export function gapClip(surface: PrintSurface, frames: PrintFrames, bleed = 0): PathCmd[] | null {
  const { seam } = frames;
  if (seam?.mode !== "GAP") return null;
  const [v0, v1] = surface.vRange;
  return windowPath(surface, { u0: seam.from, u1: seam.to, v0: v0 - bleed, v1: v1 + bleed });
}

/**
 * What the print choice prints on `surface`, as a clip for the views of the finished product (the 3D texture, the flat
 * and review previews): the frames grown by the bleed (what preflight lets an element reach), nothing on a face the
 * layout leaves out (`[]`), what is between the ends of a print that leaves a gap (`gapClip`), or null when the whole
 * print area prints (all round, a face it prints) and the area's own clip is enough. Like the large print shops' proofs, the preview shows only what is printed; the editor still
 * shows everything, under its guides.
 */
export function printedClip(surface: PrintSurface, frames: PrintFrames): PathCmd[] | null {
  if (!frames.printed) return [];
  if (!frames.framed) return gapClip(surface, frames);
  const { bleed } = frames;
  const gap = frames.seam?.mode === "GAP" ? frames.seam : null;
  return frames.windows.flatMap((w) =>
    windowPath(surface, {
      u0: gap ? gap.from : w.u0 - bleed,
      u1: gap ? gap.to : w.u1 + bleed,
      v0: w.v0 - bleed,
      v1: w.v1 + bleed,
    }),
  );
}

/**
 * The lines the editor draws for the frames (SF-7): each frame, its safe line (measured from the seam's edges where
 * there is one, as BE `PrintFrames.safeLinesCrossed`), its bleed, the seam strips.
 */
export function frameGuides(surface: PrintSurface, frames: PrintFrames) {
  const { safe, bleed } = frames;
  const grow = (
    w: FrameWindow,
    by: { top: number; bottom: number; side: number },
    sign: 1 | -1,
  ): FrameWindow => ({
    u0: w.u0 - sign * by.side,
    u1: w.u1 + sign * by.side,
    v0: w.v0 - sign * by.top,
    v1: w.v1 + sign * by.bottom,
  });
  const frame = frames.framed ? frames.windows.map((w) => windowPath(surface, w)) : [];
  const safeLines =
    safe.top > 0 || safe.bottom > 0 || safe.side > 0
      ? frames.windows
          .map((w) => (frames.seam ? { ...w, u0: frames.seam.from, u1: frames.seam.to } : w))
          .map((w) => windowPath(surface, grow(w, safe, -1)))
      : [];
  const bleedLines =
    frames.framed && bleed > 0
      ? frames.windows.map((w) =>
          windowPath(surface, grow(w, { top: bleed, bottom: bleed, side: bleed }, 1)),
        )
      : [];
  const seamStrips = frames.seam
    ? [
        windowPath(surface, {
          u0: surface.uRange[0],
          u1: frames.seam.from,
          v0: surface.vRange[0],
          v1: surface.vRange[1],
        }),
        windowPath(surface, {
          u0: frames.seam.to,
          u1: surface.uRange[1],
          v0: surface.vRange[0],
          v1: surface.vRange[1],
        }),
      ]
    : [];
  return {
    frame,
    safe: safeLines,
    bleed: bleedLines,
    seam: seamStrips,
    unprinted: !frames.printed,
  };
}
export type FrameGuides = ReturnType<typeof frameGuides>;
