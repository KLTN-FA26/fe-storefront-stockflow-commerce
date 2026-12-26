import type { PathCmd, PointMm, PrintSurface } from "../../engine";
import { tracePath } from "../../engine/render/paint";

/** What is drawn over a print area on the 3D product for the customer who works on it, in flat mm. */
export type SurfaceMarks = {
  /** The closed paths of the part a new element may take, while the pointer is on it. */
  frames: readonly PathCmd[][];
  /** Something is held over the part and would land there. */
  landing: boolean;
  /** What is selected: a solid line; dashed the group round one of its texts, and a hidden element. */
  outlines: readonly { points: readonly PointMm[]; dashed: boolean }[];
  /** The lines a dragged element snapped to. */
  guides: readonly (readonly PointMm[])[];
  /** Where the next new element goes, and which way is up there. */
  target: (PointMm & { uprightRad: number }) | null;
};

export type MarkColours = { line: string; halo: string; guide: string };

/** Sizes on screen, in CSS px: as the drawing's own overlay has them (`interaction-overlay.tsx`). */
const LINE_PX = 1.5;
const HALO_PX = 4;
const DASH_PX = [5, 4];
export const TARGET_RADIUS_PX = 10;
export const TARGET_ARM_PX = 4.5;
const LANDING_FILL_ALPHA = 0.12;
const HALO_ALPHA = 0.7;
/** The bitmap has this many px for one on screen: the near side of the product is larger than its middle. */
const DETAIL = 1.25;
/**
 * Its longest side at most, for a product seen close up; less while the design changes from frame to frame, as sending
 * a large one to the graphics card takes several frames' time.
 */
const MAX_EDGE_PX = { still: 2048, moving: 1024 } as const;
/** Below this many bitmap px a line would break up between two of them. */
const MIN_LINE_PX = 1.25;

export const hasMarks = ({ frames, outlines, guides, target }: SurfaceMarks): boolean =>
  frames.length > 0 || outlines.length > 0 || guides.length > 0 || target !== null;

function traceLine(ctx: CanvasRenderingContext2D, points: readonly PointMm[], closed: boolean) {
  ctx.beginPath();
  points.forEach(({ x, y }, i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (closed) ctx.closePath();
}

/** How the product is seen: CSS px per mm there, the screen's own px per CSS px, and whether the design is changing. */
export type MarksView = { pxPerMm: number; dpr: number; moving: boolean };

/** Px per mm of the bitmap of an area `longest` mm long: it grows in few steps, not with each turn of the wheel. */
function resolutionOf({ pxPerMm, dpr, moving }: MarksView, longest: number): number {
  const steps = Math.ceil(Math.log2(pxPerMm * dpr * DETAIL) * 2);
  return Math.min(2 ** (steps / 2), MAX_EDGE_PX[moving ? "moving" : "still"] / longest);
}

/**
 * Paints `marks` on `canvas`, which spans the surface's flat box like its artwork's texture. Every line keeps its width
 * on screen and has a light edge, so it reads on any colour printed under it.
 */
export function paintMarks(
  canvas: HTMLCanvasElement,
  { flatBounds }: Pick<PrintSurface, "flatBounds">,
  marks: SurfaceMarks,
  view: MarksView,
  colours: MarkColours,
): void {
  const { pxPerMm } = view;
  if (!(pxPerMm > 0)) return;
  const { width, height } = flatBounds;
  const k = resolutionOf(view, Math.max(width, height));
  const [w, h] = [Math.round(width * k), Math.round(height * k)];
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  /** `px` on screen in mm, never thinner than the bitmap can draw. */
  const mm = (px: number) => Math.max(px / pxPerMm, MIN_LINE_PX / k);

  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineJoin = "round";
  /** Strokes what `trace` starts and draws. */
  const line = (trace: () => void, colour: string, dashed: boolean) => {
    trace();
    ctx.setLineDash([]);
    ctx.globalAlpha = HALO_ALPHA;
    ctx.strokeStyle = colours.halo;
    ctx.lineWidth = mm(HALO_PX);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.setLineDash(dashed ? DASH_PX.map(mm) : []);
    ctx.strokeStyle = colour;
    ctx.lineWidth = mm(LINE_PX);
    ctx.stroke();
  };

  for (const path of marks.frames) {
    if (marks.landing) {
      tracePath(ctx, path);
      ctx.globalAlpha = LANDING_FILL_ALPHA;
      ctx.fillStyle = colours.line;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    line(() => tracePath(ctx, path), colours.line, !marks.landing);
  }
  for (const points of marks.guides) line(() => traceLine(ctx, points, false), colours.guide, true);
  for (const { points, dashed } of marks.outlines) {
    line(() => traceLine(ctx, points, true), colours.line, dashed);
  }

  const { target } = marks;
  if (!target) return;
  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.rotate(target.uprightRad);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, mm(TARGET_RADIUS_PX), 0, 2 * Math.PI);
  ctx.fillStyle = colours.halo;
  ctx.fill();
  const arm = mm(TARGET_ARM_PX);
  ctx.moveTo(-arm, 0);
  ctx.lineTo(arm, 0);
  ctx.moveTo(0, -arm);
  ctx.lineTo(0, arm);
  ctx.strokeStyle = colours.line;
  ctx.lineWidth = mm(LINE_PX);
  ctx.stroke();
  ctx.restore();
}
