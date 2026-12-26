import type { PathCmd } from "../geometry/types";
import type { Guide } from "../surfaces/types";
import type { ChromeColors, Ctx2D, RenderEnv } from "./execute";
import type { DrawOp } from "./ops";
import { tracePath } from "./paint";

/** Reach of the outside-the-area shade: far beyond any surface, the canvas clips the rest. */
const SHADE_EXTENT_MM = 10_000;

/** How much of the artwork outside the frame goes where the product's picture lies under it: only the opacity counts. */
const FADE = "rgba(0, 0, 0, 0.75)";

const guideColor = (chrome: ChromeColors, kind: Guide["kind"]): string => chrome[kind];

const tracePaths = (ctx: Ctx2D, paths: readonly PathCmd[][]) => {
  for (const path of paths) {
    tracePath(ctx, path);
    ctx.stroke();
  }
};

/**
 * SF-7: where the chosen print layout prints on the area - a face it does not print veiled whole, the seam strips
 * veiled, each frame a solid red line, its bleed a dotted one, its safe line a dashed gray one, all one px wide.
 */
export function drawFrames(
  ctx: Ctx2D,
  op: Extract<DrawOp, { op: "frames" }>,
  env: RenderEnv,
): void {
  const { frames } = op;
  const px = 1 / env.pxPerMm;
  ctx.save();
  ctx.fillStyle = env.chrome.shade;
  if (frames.unprinted) {
    tracePath(ctx, op.outline);
    ctx.fill();
  }
  for (const strip of frames.seam) {
    tracePath(ctx, strip);
    ctx.fill();
  }
  ctx.lineWidth = px;
  ctx.strokeStyle = env.chrome.area;
  tracePaths(ctx, frames.frame);
  ctx.setLineDash?.([px, 3 * px]);
  tracePaths(ctx, frames.bleed);
  ctx.strokeStyle = env.chrome.product;
  ctx.setLineDash?.([4 * px, 2 * px]);
  tracePaths(ctx, frames.safe);
  ctx.restore();
}

/**
 * The editor's overlay: the veil outside the print area, then the two lines one output px wide —
 * the product's outline (gray) and the print area's (red). With `fade` the artwork out there fades instead.
 */
export function drawGuides(
  ctx: Ctx2D,
  op: Extract<DrawOp, { op: "guides" }>,
  env: RenderEnv,
): void {
  ctx.save();
  if (op.shadeOutside.length > 0) {
    const e = SHADE_EXTENT_MM;
    const everything: PathCmd[] = [
      { c: "M", x: -e, y: -e },
      { c: "L", x: e, y: -e },
      { c: "L", x: e, y: e },
      { c: "L", x: -e, y: e },
      { c: "Z" },
    ];
    ctx.fillStyle = op.fade ? FADE : env.chrome.shade;
    if (op.fade) ctx.globalCompositeOperation = "destination-out";
    tracePath(ctx, [...everything, ...op.shadeOutside]);
    ctx.fill("evenodd");
    if (op.fade) ctx.globalCompositeOperation = "source-over";
  }
  ctx.lineWidth = 1 / env.pxPerMm;
  for (const guide of op.guides) {
    ctx.strokeStyle = guideColor(env.chrome, guide.kind);
    tracePath(ctx, guide.path);
    ctx.stroke();
  }
  ctx.restore();
}
