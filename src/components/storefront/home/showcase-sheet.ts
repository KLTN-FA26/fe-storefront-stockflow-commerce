import type { PrintAreaFact, PrintLayout } from "./data/print-facts";
import type { ProductLook } from "./data/product-looks";
import { DASH } from "./showcase/pick-out";
import { type Artwork, PICTURE } from "./showcase-print";

/**
 * The product's sheet laid flat beside it: a cup's wall unrolled into its fan, or a bag's strip of front, side, back
 * and side, with the same print on it and the area that may be printed marked by a dashed line. Its shape is worked
 * out from the thing as it stands on its photograph, so what is on the sheet is what is on the product.
 *
 * A place on the sheet is given by `u`, how far round the thing (0 to 1, and a little past 1 where a paper cup's flap
 * is glued under), and `v`, how far down it. Everything that changes between two sheets is a number in `Sheet`, so one
 * sheet can turn into any other on the way.
 */

export interface Sheet {
  /** Length once round, along the middle, and height; in pixels. */
  long: number;
  high: number;
  /** How sharply it bends, in radians a pixel of length: 0 for a bag's straight strip. */
  bend: number;
  /** The glued flap past the seam, in shares of `long`. */
  flap: number;
  /** The printed band, down the sheet. */
  top: number;
  foot: number;
  /** The one or two areas, from and to, round the thing; side by side or one over the other they are one. */
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  /**
   * 1: the areas are a frame of one width from top to foot, so on a cup, whose wall narrows, they take more of the way
   * round at the foot than at the top. 0: they run along the wall.
   */
  frame: number;
  /** The middle of the front and of the back print. */
  front: number;
  back: number;
  /** 0: prints of their own on the bare material. 1: the ground goes all the way round. */
  ground: number;
}

/** A product as the sheet needs it: its look, and its print on one front and all the way round. */
export interface Stock {
  look: ProductLook;
  front: Artwork["flat"];
  round: Artwork["flat"];
  /** A bag's side in shares of its front. */
  side: number;
}

/** The frame a cup is printed in on one or two sides when the configuration declares none, on a 12 oz cup's wall. */
const WALL_MM = 235.62;
const FRAME_MM = 60;
/** A paper cup's flap, a plastic cup's unprinted gap and the bare rim round a print, in shares of the way round. */
const FLAP = 0.05;
const GAP = 0.02;
const RIM = 0.011;
/** A bag's side when no template gives its size: about what the photographed bags have. */
const SIDE = 0.3;

export const sideOf = (areas: readonly PrintAreaFact[]): number => {
  const wide = (code: string) => areas.find((area) => area.code === code)?.widthMm;
  const [front, side] = [wide("FRONT"), wide("RIGHT") ?? wide("LEFT")];
  return front && side ? side / front : SIDE;
};

/** Where a bag's front has its middle and how wide it is, round the strip: side, front, side, back. */
const faceOf = (side: number) => {
  const face = 0.5 / (1 + side);
  return { face, middle: 0.5 - face / 2 };
};

/** The sheet of a product in a layout, as long as `long`. */
export function sheetOf(
  { look, side }: Pick<Stock, "look" | "side">,
  layout: PrintLayout,
  long = 1,
  frameMm = FRAME_MM,
): Sheet {
  const { width: w, height: h } = PICTURE;
  if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    const { face, middle } = faceOf(side);
    const high = (((bottom - top) * h) / ((right - left) * w)) * face * long;
    const half = face / 2 - RIM;
    const back = middle + 0.5;
    const lies = { long, high, bend: 0, flap: 0, top: 0.035, foot: 0.965, front: middle };
    if (layout === "FULL_WRAP")
      return { ...lies, a0: RIM, a1: 0.5, b0: 0.5, b1: 1 - RIM, back, frame: 0, ground: 1 };
    const [a0, a1] = [middle - half, middle + half];
    return layout === "ONE_SIDE"
      ? { ...lies, a0, a1, b0: a0, b1: a1, back: middle, frame: 0, ground: 0 }
      : { ...lies, a0, a1, b0: a0 + 0.5, b1: a1 + 0.5, back, frame: 0, ground: 0 };
  }
  const { wall } = look;
  const [upper, lower] = [
    ((wall.rightTop - wall.leftTop) / 2) * w,
    ((wall.rightBottom - wall.leftBottom) / 2) * w,
  ];
  const narrows = (upper - lower) / ((wall.bottom - wall.top) * h);
  // From under the lip to just over the foot's edge.
  const [from, to] = [look.top + 0.034, look.foot - 0.012];
  const radius = (y: number) => upper - (y - wall.top) * h * narrows;
  const slant = (to - from) * h * Math.hypot(1, narrows);
  const once = Math.PI * (radius(from) + radius(to));
  const paper = look.surface === "paper";
  const lies = {
    long,
    high: (slant / once) * long,
    bend: (2 * Math.PI * (radius(from) - radius(to))) / slant / long,
    flap: paper ? FLAP : 0,
    top: (wall.top - from) / (to - from),
    foot: (wall.bottom - from) / (to - from),
  };
  const half = Math.min(0.24, frameMm / WALL_MM / 2);
  if (layout === "FULL_WRAP") {
    const rim = paper ? RIM : GAP;
    const ends = { a0: rim, a1: 0.5, b0: 0.5, b1: 1 - (paper ? 0 : rim) };
    return { ...lies, ...ends, front: 0.25, back: 0.75, frame: 0, ground: 1 };
  }
  // One print stands in the sheet's middle, its seam at the back of the cup; two stand a half turn apart.
  const [front, back] = layout === "ONE_SIDE" ? [0.5, 0.5] : [0.25, 0.75];
  const areas = { a0: front - half, a1: front + half, b0: back - half, b1: back + half };
  return { ...lies, ...areas, front, back, frame: 1, ground: 0 };
}

type Point = readonly [x: number, y: number];

/** Where a place of the sheet lies, in pixels from the sheet's middle. */
export function placeOn(sheet: Sheet, u: number, v: number): Point {
  const along = (u - (1 + sheet.flap) / 2) * sheet.long;
  const up = (0.5 - v) * sheet.high;
  if (sheet.bend * sheet.long < 1e-4) return [along, -up];
  const radius = 1 / sheet.bend;
  const angle = along * sheet.bend;
  return [(radius + up) * Math.sin(angle), radius - (radius + up) * Math.cos(angle)];
}

/** The place of the sheet under a point, the other way round. */
export function placeUnder(sheet: Sheet, x: number, y: number): { u: number; v: number } {
  if (sheet.bend * sheet.long < 1e-4)
    return { u: x / sheet.long + (1 + sheet.flap) / 2, v: y / sheet.high + 0.5 };
  const radius = 1 / sheet.bend;
  const angle = Math.atan2(x, radius - y);
  return {
    u: angle / sheet.bend / sheet.long + (1 + sheet.flap) / 2,
    v: 0.5 - (Math.hypot(x, radius - y) - radius) / sheet.high,
  };
}

/** The sheet's box about its middle. */
export function boxOf(sheet: Sheet) {
  const right = placeOn(sheet, 1 + sheet.flap, 0)[0];
  const foot = Math.max(placeOn(sheet, 0, 1)[1], placeOn(sheet, 0.5, 1)[1]);
  return { half: right, top: -sheet.high / 2, foot };
}

/** The marked areas as they are now: one where the two touch or lie over each other. */
export const areasOf = ({ a0, a1, b0, b1 }: Sheet): (readonly [from: number, to: number])[] =>
  a1 >= b0 - 0.004
    ? [[Math.min(a0, b0), Math.max(a1, b1)]]
    : [
        [a0, a1],
        [b0, b1],
      ];

/** An edge of an area at a height of the sheet: it leans from its middle as the frame asks (`Sheet.frame`). */
export function edgeAt(sheet: Sheet, [from, to]: readonly [number, number], v: number) {
  const middle = (from + to) / 2;
  const wall = 1 + (0.5 - v) * sheet.high * sheet.bend;
  const half = ((to - from) / 2) * (1 + sheet.frame * (1 / wall - 1));
  return [middle - half, middle + half] as const;
}

type Ctx = CanvasRenderingContext2D;

/** A stretch of the sheet as a path; `edges` says where its sides are at a height. */
function stretch(
  sheet: Sheet,
  v0: number,
  v1: number,
  edges: (v: number) => readonly [from: number, to: number],
): Path2D {
  const path = new Path2D();
  const steps = 48;
  for (const [v, back] of [
    [v0, false],
    [v1, true],
  ] as const) {
    const [from, to] = edges(v);
    for (let i = 0; i <= steps; i += 1)
      path.lineTo(...placeOn(sheet, from + ((to - from) * (back ? steps - i : i)) / steps, v));
  }
  path.closePath();
  return path;
}

/** A line across the sheet, from its upper edge to its lower. */
function across(sheet: Sheet, u: number): Path2D {
  const path = new Path2D();
  path.moveTo(...placeOn(sheet, u, 0));
  path.lineTo(...placeOn(sheet, u, 1));
  return path;
}

const spare: { straight?: HTMLCanvasElement; bent?: HTMLCanvasElement } = {};
function cleared(which: "straight" | "bent", width: number, height: number): Ctx | null {
  const canvas = (spare[which] ??= document.createElement("canvas"));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx?.reset();
  return ctx;
}

/** The print as it lies on the sheet laid straight, once round by the sheet's height. */
function layStraight(sheet: Sheet, stock: Stock, width: number): HTMLCanvasElement | null {
  const height = Math.round((width * sheet.high) / sheet.long);
  const ctx = cleared("straight", width, height);
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  const bag = stock.look.shape === "BAG";
  const { face } = faceOf(stock.side);
  // A bag's print fills its face from fold to foot; a cup's fills the band.
  const [top, tall] = bag ? [0, height] : [sheet.top * height, (sheet.foot - sheet.top) * height];
  const clip = () => {
    ctx.beginPath();
    for (const area of areasOf(sheet)) {
      const [[a, b], [c, d]] = [edgeAt(sheet, area, sheet.top), edgeAt(sheet, area, sheet.foot)];
      ctx.moveTo(a * width, sheet.top * height);
      ctx.lineTo(b * width, sheet.top * height);
      ctx.lineTo(d * width, sheet.foot * height);
      ctx.lineTo(c * width, sheet.foot * height);
      ctx.closePath();
    }
    ctx.clip();
  };
  ctx.save();
  clip();
  if (sheet.ground < 1) {
    ctx.globalAlpha = 1 - sheet.ground;
    const wide = (bag ? face : 0.5) * width;
    const from = bag ? stock.front.width : stock.front.width / 2;
    for (const middle of sheet.back - sheet.front > 0.002
      ? [sheet.back, sheet.front]
      : [sheet.front])
      ctx.drawImage(
        stock.front,
        0,
        0,
        from,
        stock.front.height,
        middle * width - wide / 2,
        top,
        wide,
        tall,
      );
  }
  if (sheet.ground > 0) {
    ctx.globalAlpha = sheet.ground;
    const { round } = stock;
    if (bag) {
      const wide = face * width;
      const side = 0.5 * width - wide;
      for (const start of [0, 0.5 * width]) {
        // The bands meet at the folds; round the bag's side they run on level.
        ctx.drawImage(round, 0, 0, 1, round.height, start, top, side + 1, tall);
        ctx.drawImage(round, start + side, top, wide, tall);
      }
    } else ctx.drawImage(round, 0, top, width, tall);
  }
  ctx.restore();
  return ctx.canvas;
}

/** Bends the straight print to the sheet's own curve, strip by strip, on a clear canvas like `like`. */
function bendOn(like: HTMLCanvasElement, sheet: Sheet, art: HTMLCanvasElement, fine: boolean) {
  const ctx = cleared("bent", like.width, like.height);
  if (!ctx) return null;
  const strips = sheet.bend * sheet.long < 1e-4 ? 1 : fine ? 640 : 180;
  return {
    canvas: ctx.canvas,
    draw(at: DOMMatrix) {
      ctx.imageSmoothingQuality = "high";
      const wide = (sheet.long / strips) * (1 + (sheet.high / 2) * sheet.bend);
      const over = strips > 1 ? 0.7 : 0;
      const step = art.width / strips;
      for (let i = 0; i < strips; i += 1) {
        const u = (i + 0.5) / strips;
        const [x, y] = placeOn(sheet, u, 0.5);
        const angle = (u - (1 + sheet.flap) / 2) * sheet.long * sheet.bend;
        ctx.setTransform(
          at.multiply(
            new DOMMatrix([
              Math.cos(angle),
              Math.sin(angle),
              -Math.sin(angle),
              Math.cos(angle),
              x,
              y,
            ]),
          ),
        );
        ctx.drawImage(
          art,
          i * step,
          0,
          step,
          art.height,
          -(wide + over) / 2,
          -sheet.high / 2,
          wide + over,
          sheet.high,
        );
      }
      ctx.resetTransform();
    },
  };
}

export interface Showing {
  sheet: Sheet;
  /** The product laid flat, and, while one gives way to another, the one before it. */
  stock: Stock;
  before: Stock | null;
  /** How far the one has given way to the other, 0 to 1. */
  mix: number;
  /** The place of the sheet the product shows its front with, and how much the rest is dimmed for it. */
  facing: number;
  dim: number;
  /** The area pointed at (0 or 1), and how much the rest is dimmed for that. */
  picked: number;
  pickedBy: number;
}

/** How light clear plastic is across a sheet of it: as pale as the cups stand on the floor of the home page, … */
const ON_FLOOR = [
  [0, 86],
  [0.26, 80],
  [0.4, 92],
  [0.5, 82],
  [0.8, 80],
  [1, 86],
] as const;
/** … or, over a dark ground, a film one sees through, with the light of one lamp along it. */
const OVER_DARK = [
  [0, 24],
  [0.27, 13],
  [0.335, 14],
  [0.36, 36],
  [0.4, 30],
  [0.43, 14],
  [0.8, 12],
  [1, 22],
] as const;

/** Where a sheet is drawn: its middle, and how many canvas pixels there are to one of the page. */
export interface Place {
  x: number;
  y: number;
  ratio: number;
  fine: boolean;
  /**
   * It hangs by itself over a dark ground: paper is as white as it is, film is clear and has white printed under its
   * whole area, without which no ink would be seen on it.
   */
  overDark?: boolean;
}

/** Draws the sheet into the canvas, which it clears. */
export function drawSheet(
  canvas: HTMLCanvasElement,
  { sheet, stock, before, mix, facing, dim, picked, pickedBy }: Showing,
  { x, y, ratio, fine, overDark = false }: Place,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.reset();
  const at = new DOMMatrix([ratio, 0, 0, ratio, x * ratio, y * ratio]);
  const outline = stretch(sheet, 0, 1, () => [0, 1 + sheet.flap]);
  const clear = (each: Stock) => each.look.surface === "plastic";
  const both = before && mix < 1 ? [before, stock] : [stock];
  const shown = (each: Stock) => (each === stock ? (both.length > 1 ? mix : 1) : 1 - mix);

  for (const each of both) {
    ctx.setTransform(at);
    ctx.globalAlpha = each === before && !clear(stock) ? 1 : shown(each);
    if (clear(each)) {
      const [left, right] = [placeOn(sheet, 0, 0.5)[0], placeOn(sheet, 1, 0.5)[0]];
      const sheen = ctx.createLinearGradient(left, -sheet.high / 2, right, sheet.high / 2);
      for (const [stop, light] of overDark ? OVER_DARK : ON_FLOOR)
        sheen.addColorStop(stop, `rgb(214 215 223 / ${light}%)`);
      ctx.fillStyle = sheen;
      ctx.fill(outline);
      ctx.strokeStyle = `rgb(240 244 248 / ${overDark ? 78 : 60}%)`;
      ctx.lineWidth = overDark ? 1.25 : 1;
      ctx.stroke(outline);
      if (overDark) {
        ctx.fillStyle = "rgb(247 244 236)";
        for (const area of areasOf(sheet))
          ctx.fill(stretch(sheet, sheet.top, sheet.foot, (v) => edgeAt(sheet, area, v)));
      }
    } else {
      ctx.save();
      ctx.shadowColor = "rgb(0 0 0 / 55%)";
      ctx.shadowBlur = 22 * ratio;
      ctx.shadowOffsetY = 9 * ratio;
      ctx.fillStyle = overDark ? "rgb(246 243 235)" : each.look.stock;
      ctx.fill(outline);
      ctx.restore();
    }
    const width = Math.min(2400, Math.round(sheet.long * ratio * (fine ? 1.4 : 1)));
    const art = layStraight(sheet, each, width);
    const bent = art && bendOn(canvas, sheet, art, fine);
    if (!bent) continue;
    bent.draw(at);
    ctx.save();
    ctx.clip(outline);
    ctx.resetTransform();
    ctx.globalAlpha = shown(each) * (clear(each) ? 0.95 : 1);
    ctx.globalCompositeOperation = clear(each) ? "source-over" : "multiply";
    ctx.drawImage(bent.canvas, 0, 0);
    ctx.restore();
  }

  ctx.setTransform(at);
  ctx.globalAlpha = 1;
  // Light falls off across it as it does on the floor.
  const fall = ctx.createLinearGradient(
    -sheet.long / 2,
    -sheet.high / 2,
    sheet.long / 2,
    sheet.high / 2,
  );
  fall.addColorStop(0, "rgb(20 14 8 / 4%)");
  fall.addColorStop(1, `rgb(20 14 8 / ${overDark ? 14 : 26}%)`);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = fall;
  ctx.fill(outline);

  if (sheet.flap > 0.002) {
    // The flap goes under the other end and is glued there.
    ctx.fillStyle = "rgb(24 21 18 / 16%)";
    ctx.fill(stretch(sheet, 0, 1, () => [1, 1 + sheet.flap]));
  }
  const folds: [u: number, seen: number][] = [];
  for (const each of both) {
    if (each.look.shape === "BAG") {
      const { face } = faceOf(each.side);
      for (const u of [0.5 - face, 0.5, 1 - face]) folds.push([u, 0.42 * shown(each)]);
    }
  }
  if (sheet.flap > 0.002) folds.push([1, 0.95 * (sheet.flap / FLAP)]);
  ctx.strokeStyle = DASH.colour;
  ctx.lineWidth = 1;
  for (const [u, seen] of folds) {
    ctx.globalAlpha = seen;
    ctx.stroke(across(sheet, u));
  }
  ctx.globalAlpha = 1;

  if (dim > 0.005) {
    // The product is turning: what it shows is lit, the rest waits in the dark.
    const [from, to] = [0, 1 + sheet.flap];
    const angle = (u: number) => (u - (1 + sheet.flap) / 2) * sheet.long * sheet.bend;
    const [cx, cy] = [0, sheet.bend > 0 ? 1 / sheet.bend : 0];
    const curved = sheet.bend * sheet.long > 0.05;
    const veil = curved
      ? ctx.createConicGradient(angle(from) - Math.PI / 2, cx, cy)
      : ctx.createLinearGradient(placeOn(sheet, from, 0.5)[0], 0, placeOn(sheet, to, 0.5)[0], 0);
    const span = curved ? (angle(to) - angle(from)) / (2 * Math.PI) : 1;
    for (let i = 0; i <= 64; i += 1) {
      const off = from + ((to - from) * i) / 64 - facing;
      const away = Math.abs(off - Math.round(off));
      const dark = Math.max(0, Math.min(1, (away - 0.15) / 0.13));
      veil.addColorStop(
        Math.min(1, (span * i) / 64),
        `rgb(10 8 6 / ${(0.26 * dim * dark * dark * (3 - 2 * dark)).toFixed(3)})`,
      );
    }
    ctx.fillStyle = veil;
    ctx.fill(outline);
  }
  const areas = areasOf(sheet);
  if (pickedBy > 0.005) {
    const area = areas[picked] ?? areas[0]!;
    const rest = new Path2D(outline);
    rest.addPath(stretch(sheet, sheet.top, sheet.foot, (v) => edgeAt(sheet, area, v)));
    ctx.fillStyle = `rgb(10 8 6 / ${(0.1 * pickedBy).toFixed(3)})`;
    ctx.fill(rest, "evenodd");
  }

  // The area's line runs just outside the ink, on the bare material, where it can be seen.
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = DASH.colour;
  ctx.lineWidth = DASH.width;
  ctx.setLineDash(DASH.dash);
  const [du, dv] = [DASH.off / sheet.long, DASH.off / sheet.high];
  for (const area of areas)
    ctx.stroke(
      stretch(sheet, sheet.top - dv, sheet.foot + dv, (v) => {
        const [from, to] = edgeAt(sheet, area, v);
        return [from - du, to + du];
      }),
    );
}
