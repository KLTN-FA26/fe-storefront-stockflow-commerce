import type { ProductLook } from "../data/product-looks";
import { PICTURE, sagOf } from "../showcase-print";

/** An area of the wall, in turns (a front's middle is at a quarter), marked on the product; `by`, 0 to 1. */
export interface Lit {
  from: number;
  to: number;
  by: number;
}

/** The dashed line round an area that may be printed, on the sheet and on the product alike; in pixels of the page. */
export const DASH = {
  colour: "rgb(24 21 18 / 82%)",
  width: 1.25,
  dash: [5, 3.5],
  off: 2.5,
} as const;
/** How far the rest of the product is dimmed for the area pointed at. */
const DIMMED = 0.1;

/** The area pointed at as it lies on the photographed thing: its ground, and its line `px` canvas pixels to the page's. */
function areaOn(look: ProductLook, { from, to }: Lit, turn: number, px: number) {
  const { width: w, height: h } = PICTURE;
  const [ground, line] = [new Path2D(), new Path2D()];
  const off = DASH.off * px;
  if (look.shape === "BAG") {
    // Only the front is to be seen, and its area ends just inside the paper.
    if ((from + to) / 2 > 0.5 && to - from < 0.9) return null;
    const { left, right, top, bottom } = look.panel;
    const inside = 0.022 * w;
    ground.rect(left * w, top * h, (right - left) * w, (bottom - top) * h);
    line.rect(
      left * w + inside,
      top * h + inside,
      (right - left) * w - 2 * inside,
      (bottom - top) * h - 2 * inside,
    );
    return { ground, line };
  }
  const { wall } = look;
  const sags = sagOf(look);
  const tall = (wall.bottom - wall.top) * h;
  const side = (t: number) => {
    const left = (wall.leftTop + (wall.leftBottom - wall.leftTop) * t) * w;
    const right = (wall.rightTop + (wall.rightBottom - wall.rightTop) * t) * w;
    return { middle: (left + right) / 2, radius: (right - left) / 2 };
  };
  /** A place of the wall, `angle` round from what faces the lens. */
  const at = (angle: number, t: number, down = 0): [number, number] => {
    const { middle, radius } = side(t);
    const sag = (sags[0] + (sags[1] - sags[0]) * t) * h * Math.cos(angle);
    return [middle + radius * Math.sin(angle), wall.top * h + t * tall + sag + down];
  };
  const round = to - from > 0.9;
  let middle = (from + to) / 2 - 0.25 - turn;
  middle = round ? 0 : middle - Math.round(middle);
  const EDGE = Math.PI / 2;
  const mean = side(0.5).radius;
  // A frame of one width all the way down, as far round as the lens can see.
  const reach = (t: number, more: number) => {
    const half = round
      ? Infinity
      : (((to - from) / 2) * 2 * Math.PI * mean + more) / side(t).radius;
    const see = (angle: number) => Math.max(-EDGE, Math.min(EDGE, angle));
    return [see(middle * 2 * Math.PI - half), see(middle * 2 * Math.PI + half)] as const;
  };
  if (reach(0.5, 0)[0] === reach(0.5, 0)[1]) return null;
  const steps = 40;
  for (const [path, more] of [
    [ground, 0],
    [line, off],
  ] as const) {
    const [a, b] = reach(0, more);
    const [c, d] = reach(1, more);
    for (let i = 0; i <= steps; i += 1) path.lineTo(...at(a + ((b - a) * i) / steps, 0, -more));
    const closed = path === ground;
    const start = at(d, 1, more);
    // Where the area goes on round the back it has no side to draw.
    if (closed || (b < EDGE && d < EDGE)) path.lineTo(...start);
    else path.moveTo(...start);
    for (let i = 0; i <= steps; i += 1) path.lineTo(...at(d + ((c - d) * i) / steps, 1, more));
    if (closed || (a > -EDGE && c > -EDGE)) path.closePath();
  }
  return { ground, line };
}

/**
 * Marks the area pointed at on the thing itself, as it is marked on its sheet; `shown` is how wide the photograph is on
 * the page, in pixels.
 */
export function pickOut(
  ctx: CanvasRenderingContext2D,
  look: ProductLook,
  lit: Lit,
  turn: number,
  shown: number,
) {
  const { width: w, height: h } = PICTURE;
  const px = w / shown;
  const area = areaOn(look, lit, turn, px);
  if (!area) return;
  const rest = new Path2D();
  rest.rect(0, 0, w, h);
  rest.addPath(area.ground);
  ctx.save();
  ctx.scale(ctx.canvas.width / w, ctx.canvas.width / w);
  ctx.globalAlpha = lit.by * DIMMED;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "#000";
  ctx.fill(rest, "evenodd");
  ctx.globalAlpha = lit.by;
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = DASH.colour;
  ctx.lineWidth = DASH.width * px;
  ctx.setLineDash(DASH.dash.map((each) => each * px));
  ctx.stroke(area.line);
  ctx.restore();
}
