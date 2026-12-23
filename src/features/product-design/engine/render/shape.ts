import { basePath } from "../artwork/base-shape";
import { bendArt, parseArtPath, traceArt, transformArt } from "../artwork/path";
import type { DesignLibrary, LibraryDrawing, ShapeElement } from "../document/schema";
import { IDENTITY, type Mat2D } from "../geometry/affine";
import { elementMatrix, paintedBox, type ElementSizer } from "../geometry/element";
import { polarWarp, warpBounds, warpStretch, warpToFlat } from "../geometry/polar-warp";
import type { PrintSurface } from "../surfaces/types";
import type { Ctx2D, RenderEnv } from "./execute";
import type { DrawOp, ShapePath } from "./ops";
import { placed } from "./paint";
import { layerPx, rasterScale } from "./raster";

type ShapeOp = Extract<DrawOp, { op: "shape" }>;

/** The last op of each element (documents are immutable): a drag elsewhere does not lay out every shape again. */
const made = new WeakMap<
  ShapeElement,
  { surface: PrintSurface; drawing: LibraryDrawing | undefined; op: ShapeOp }
>();

/** The drawing's outlines in `colors`, laid over `w × h` mm centred on the origin. */
export function drawingPaths(
  drawing: LibraryDrawing,
  colors: ShapeElement["colors"],
  w: number,
  h: number,
): ShapePath[] {
  const fit: Mat2D = [w / drawing.width, 0, 0, h / drawing.height, -w / 2, -h / 2];
  return drawing.shapes.flatMap(({ slot, rule, d }) => {
    const color = colors[slot];
    return color ? [{ path: transformArt(parseArtPath(d), fit), rule, color }] : [];
  });
}

/**
 * The op of a library shape: its base, then its drawing, in local mm through the element's matrix; where it wraps the
 * cup, every outline bent through the same polar warp as an image's. A drawing the library lacks (the document's
 * schema refuses it) leaves an op that paints nothing, so the ops still match the elements one to one.
 */
export function shapeOp(
  el: ShapeElement,
  {
    surface,
    library,
    sizer,
  }: { surface: PrintSurface; library: DesignLibrary; sizer: ElementSizer },
): ShapeOp {
  const drawing = library[el.drawing];
  const last = made.get(el);
  if (last && last.surface === surface && last.drawing === drawing) return last.op;

  const { base, widthMm: w, heightMm: h } = el;
  const flat: ShapePath[] = [
    ...(base
      ? [{ path: basePath(base.shape, w, h), rule: "nonzero" as const, color: base.color }]
      : []),
    ...(drawing ? drawingPaths(drawing, el.colors, w, h) : []),
  ];
  const box = paintedBox(el, sizer);
  const warp = polarWarp(el, surface, box);
  const common = { op: "shape", id: el.id, opacity: el.opacity } as const;
  let op: ShapeOp = { ...common, matrix: elementMatrix(el, surface), box, paths: flat };
  if (warp) {
    const mmPerUnit = warp.scale * warpStretch(warp);
    const bend = (x: number, y: number) => warpToFlat(warp, x, y);
    const paths = flat.map((p) => ({ ...p, path: bendArt(p.path, bend, mmPerUnit) }));
    op = { ...common, matrix: IDENTITY, box: warpBounds(warp), paths };
  }
  made.set(el, { surface, drawing, op });
  return op;
}

export function fillPaths(ctx: Ctx2D, paths: readonly ShapePath[]): void {
  for (const { path, rule, color } of paths) {
    ctx.fillStyle = color;
    traceArt(ctx, path);
    ctx.fill(rule);
  }
}

/**
 * Fills the shape's outlines, base first. A translucent one is painted whole on its own layer and that is faded:
 * path by path the base and the colours below would show through.
 */
export function drawShape(ctx: Ctx2D, op: ShapeOp, env: RenderEnv): void {
  const { matrix, box, paths, opacity } = op;
  if (paths.length === 0) return;
  if (opacity >= 1 || paths.length === 1) {
    placed(ctx, matrix, opacity, () => fillPaths(ctx, paths));
    return;
  }
  if (ctx.form) {
    // The print file stays vector: the outlines in one transparency group.
    const spec = { key: `shape:${op.id}`, cell: box, group: true };
    ctx.form(spec, (form) => fillPaths(form, paths), [matrix], opacity);
    return;
  }
  const k = rasterScale(env.pxPerMm, Math.hypot(matrix[0], matrix[1]), box);
  if (k === undefined) return;
  const [w, h] = [layerPx(box.width, k), layerPx(box.height, k)];
  const layer = (env.scratchLayer ?? env.createLayer)(w, h);
  layer.ctx.scale(k, k);
  layer.ctx.translate(-box.x, -box.y);
  fillPaths(layer.ctx, paths);
  placed(ctx, matrix, opacity, () =>
    ctx.drawImage(
      layer.source,
      0,
      0,
      box.width * k,
      box.height * k,
      box.x,
      box.y,
      box.width,
      box.height,
    ),
  );
}
