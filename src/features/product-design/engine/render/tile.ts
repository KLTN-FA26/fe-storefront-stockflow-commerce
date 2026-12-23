import type { Background, DesignLibrary, LibraryDrawing } from "../document/schema";
import { applyToPoint, invert, multiply, rotate, translate, type Mat2D } from "../geometry/affine";
import type { PointMm, RectMm } from "../geometry/types";
import type { PrintSurface } from "../surfaces/types";
import type { Ctx2D, RenderEnv } from "./execute";
import { keptLayers, recallLayer, rememberLayer } from "./layer-cache";
import type { DrawOp } from "./ops";
import { drawingPaths, fillPaths } from "./shape";

type PatternOp = Extract<DrawOp, { op: "pattern" }>;
type TileMm = PatternOp["tileMm"];
/** What a tile needs of the env: its resolution, its layers and where they are kept. */
type TileEnv = Pick<RenderEnv, "pxPerMm" | "createLayer" | "layerCache" | "transientResolution">;

/** How far a tile drawn cell by cell reaches past its edges, so no hairline shows between two. */
export const TILE_BLEED_MM = 0.3;
/** Largest tile (px) repeated by the canvas; a bigger one has few repeats and is drawn cell by cell. */
const MAX_TILE_PIXELS = 2048 * 2048;

type PatternBackground = Extract<Background, { kind: "pattern" }>;

/** The last op of each background (documents are immutable): a drag over it does not lay its tile out again. */
const made = new WeakMap<
  PatternBackground,
  { surface: PrintSurface; drawing: LibraryDrawing | undefined; op: PatternOp }
>();

/**
 * The op of a pattern background. The lattice starts from the middle of the print area, which is the same place on the
 * studio's surface and on the print page, so the file repeats it where the customer saw it.
 */
export function patternOp(
  background: PatternBackground,
  surface: PrintSurface,
  library: DesignLibrary,
): PatternOp {
  const { drawing: key, colors, scale: w, rotationDeg } = background;
  const drawing = library[key];
  const last = made.get(background);
  if (last && last.surface === surface && last.drawing === drawing) return last.op;
  const h = drawing ? (w * drawing.height) / drawing.width : w;
  const { x, y, width, height } = surface.areaBounds;
  const op: PatternOp = {
    op: "pattern",
    bounds: surface.flatBounds,
    origin: { x: x + width / 2, y: y + height / 2 },
    key,
    colors,
    paths: drawing ? drawingPaths(drawing, colors, w, h) : [],
    tileMm: { w, h },
    rotationDeg,
  };
  made.set(background, { surface, drawing, op });
  return op;
}

const corners = ({ x, y, width, height }: RectMm): PointMm[] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];
const span = (values: number[]): [number, number] => [Math.min(...values), Math.max(...values)];
/** Float noise off a cell's edge is not another cell. */
const EPS = 1e-6;

/** The matrix from the pattern's frame (its origin in the middle of a tile) to flat mm. */
const frameOf = (origin: PointMm, rotationDeg: number): Mat2D =>
  multiply(translate(origin.x, origin.y), rotate((rotationDeg * Math.PI) / 180));

/**
 * Where each repeat of a tile goes to cover `bounds` (flat mm): matrices from the tile's own mm, centred on its middle,
 * to flat mm. One tile has its middle at `origin`, and the lattice turns about it. A tile wholly off the bounds is left
 * out.
 */
export function tileCells(
  bounds: RectMm,
  origin: PointMm,
  { w, h }: TileMm,
  rotationDeg: number,
): Mat2D[] {
  const frame = frameOf(origin, rotationDeg);
  const back = invert(frame);
  if (!back || !(w > 0) || !(h > 0)) return [];
  const inFrame = corners(bounds).map((p) => applyToPoint(back, p));
  const range = (values: number[], size: number): [number, number] => {
    const [min, max] = span(values);
    return [Math.ceil(min / size - 0.5 + EPS) - 1, Math.floor(max / size + 0.5 - EPS)];
  };
  const [i0, i1] = range(
    inFrame.map((p) => p.x),
    w,
  );
  const [j0, j1] = range(
    inFrame.map((p) => p.y),
    h,
  );
  const cells: Mat2D[] = [];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const cell = multiply(frame, translate(i * w, j * h));
      const outline = corners({ x: -w / 2, y: -h / 2, width: w, height: h }).map((p) =>
        applyToPoint(cell, p),
      );
      const [x0, x1] = span(outline.map((p) => p.x));
      const [y0, y1] = span(outline.map((p) => p.y));
      const off =
        x1 <= bounds.x + EPS ||
        x0 >= bounds.x + bounds.width - EPS ||
        y1 <= bounds.y + EPS ||
        y0 >= bounds.y + bounds.height - EPS;
      if (!off) cells.push(cell);
    }
  return cells;
}

/** The box a tile is drawn in when it is placed cell by cell: its own and the bleed. */
export const tileBox = ({ w, h }: TileMm): RectMm => ({
  x: -w / 2 - TILE_BLEED_MM,
  y: -h / 2 - TILE_BLEED_MM,
  width: w + 2 * TILE_BLEED_MM,
  height: h + 2 * TILE_BLEED_MM,
});

function clipTo(ctx: Ctx2D, rect: RectMm): void {
  ctx.beginPath();
  corners(rect).forEach(({ x, y }, i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.clip();
}

type PatternCtx = Ctx2D & Pick<CanvasRenderingContext2D, "createPattern">;
const canPattern = (ctx: Ctx2D): ctx is PatternCtx =>
  typeof (ctx as Partial<PatternCtx>).createPattern === "function";

/** One tile rastered to `px` whole pixels, kept in the layer cache by drawing, colours, size and resolution. */
function tileRaster(op: PatternOp, [pw, ph]: [number, number], env: TileEnv): CanvasImageSource {
  const { w, h } = op.tileMm;
  const cache = keptLayers(env);
  const key = `pattern:${op.key}:${op.colors.join()}:${w}x${h}@${env.pxPerMm}`;
  const cached = cache && recallLayer(cache, key);
  if (cached) return cached;
  const tile = env.createLayer(pw, ph);
  tile.ctx.scale(pw / w, ph / h);
  tile.ctx.translate(w / 2, h / 2);
  fillPaths(tile.ctx, op.paths);
  if (cache) rememberLayer(cache, key, tile.source);
  return tile.source;
}

/**
 * Fills the bounds from one tile repeated by the canvas. The tile has a whole number of pixels and is scaled so that it
 * repeats after exactly one tile in mm. `false` where it cannot (no `createPattern`, a tile too big): the caller draws
 * the cells.
 */
function tiledFill(ctx: Ctx2D, op: PatternOp, env: TileEnv | undefined): boolean {
  if (!env || !canPattern(ctx) || !(env.pxPerMm > 0)) return false;
  const { w, h } = op.tileMm;
  const px: [number, number] = [
    Math.max(1, Math.ceil(w * env.pxPerMm)),
    Math.max(1, Math.ceil(h * env.pxPerMm)),
  ];
  if (px[0] * px[1] > MAX_TILE_PIXELS) return false;
  const pattern = ctx.createPattern(tileRaster(op, px, env), "repeat");
  if (pattern === null || typeof pattern.setTransform !== "function") return false;
  pattern.setTransform({ a: w / px[0], b: 0, c: 0, d: h / px[1], e: -w / 2, f: -h / 2 });
  const { x, y, width, height } = op.bounds;
  const reach = Math.hypot(width, height) + Math.hypot(op.origin.x - x, op.origin.y - y);
  ctx.transform(...frameOf(op.origin, op.rotationDeg));
  ctx.fillStyle = pattern;
  ctx.fillRect(-reach, -reach, 2 * reach, 2 * reach);
  return true;
}

/**
 * Paints a pattern background: its library drawing repeated over `op.bounds`, nothing under it (the stock shows between
 * the motifs). With an `env` and a context that makes patterns the tile is rastered once and repeated by the canvas;
 * otherwise every cell is drawn as outlines.
 */
export function drawPattern(ctx: Ctx2D, op: PatternOp, env?: TileEnv): void {
  if (op.paths.length === 0) return;
  ctx.save();
  clipTo(ctx, op.bounds);
  if (!tiledFill(ctx, op, env)) {
    const box = tileBox(op.tileMm);
    for (const cell of tileCells(op.bounds, op.origin, op.tileMm, op.rotationDeg)) {
      ctx.save();
      ctx.transform(...cell);
      clipTo(ctx, box);
      fillPaths(ctx, op.paths);
      ctx.restore();
    }
  }
  ctx.restore();
}
