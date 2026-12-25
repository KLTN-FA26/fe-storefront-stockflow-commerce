import type { ArtCmd } from "./path";

/**
 * The flat piece a customer may lay under a shape so it reads on a busy ground ("Miếng lót"). Sized from the shape's
 * own box so every corner is covered with room to spare; the backend measures with the same table (docs 12 §4.13).
 */
export const BASE_SHAPES = ["circle", "ellipse", "square", "rounded", "hexagon", "seal"] as const;
export type BaseShape = (typeof BASE_SHAPES)[number];

/** Room around the shape. */
const MARGIN = 1.1;
/** Corner radius of the rounded square, of its side. */
const ROUNDED = 0.15;
const SEAL_TEETH = 24;
/** The seal's teeth reach this much past its circle. */
const SEAL_REACH = 1.08;
/** A quarter circle as one cubic. */
const KAPPA = 0.5522847498;

const diameter = (w: number, h: number) => MARGIN * Math.hypot(w, h);
const side = (w: number, h: number) => MARGIN * Math.max(w, h);
/** Half the hexagon's height (its inradius): high enough, and wide enough at the shape's corners. */
const inradius = (w: number, h: number) =>
  Math.max((MARGIN * h) / 2, (MARGIN * (Math.sqrt(3) * w + h)) / 4);

/** The base's box for a shape of `w × h`, centred like it. */
export function baseSize(
  shape: BaseShape,
  w: number,
  h: number,
): { width: number; height: number } {
  switch (shape) {
    case "circle":
      return { width: diameter(w, h), height: diameter(w, h) };
    case "ellipse":
      return { width: MARGIN * Math.SQRT2 * w, height: MARGIN * Math.SQRT2 * h };
    case "square":
    case "rounded":
      return { width: side(w, h), height: side(w, h) };
    case "hexagon":
      return { width: (4 * inradius(w, h)) / Math.sqrt(3), height: 2 * inradius(w, h) };
    case "seal":
      return { width: SEAL_REACH * diameter(w, h), height: SEAL_REACH * diameter(w, h) };
  }
}

const polygon = (points: readonly (readonly [number, number])[]): ArtCmd[] => [
  ...points.map(([x, y], i): ArtCmd => ({ c: i === 0 ? "M" : "L", x, y })),
  { c: "Z" },
];

/** A box with elliptical corners of `rx × ry`; an ellipse when they are half the box. */
function roundBox(width: number, height: number, rx: number, ry: number): ArtCmd[] {
  const [x, y] = [width / 2, height / 2];
  const [kx, ky] = [rx * (1 - KAPPA), ry * (1 - KAPPA)];
  const line = (lx: number, ly: number): ArtCmd => ({ c: "L", x: lx, y: ly });
  const curve = (...p: [number, number, number, number, number, number]): ArtCmd => ({
    c: "C",
    x1: p[0],
    y1: p[1],
    x2: p[2],
    y2: p[3],
    x: p[4],
    y: p[5],
  });
  return [
    { c: "M", x: -x + rx, y: -y },
    line(x - rx, -y),
    curve(x - kx, -y, x, -y + ky, x, -y + ry),
    line(x, y - ry),
    curve(x, y - ky, x - kx, y, x - rx, y),
    line(-x + rx, y),
    curve(-x + kx, y, -x, y - ky, -x, y - ry),
    line(-x, -y + ry),
    curve(-x, -y + ky, -x + kx, -y, -x + rx, -y),
    { c: "Z" },
  ];
}

/** The base's outline for a shape of `w × h`, centred on the origin. */
export function basePath(shape: BaseShape, w: number, h: number): ArtCmd[] {
  const { width, height } = baseSize(shape, w, h);
  switch (shape) {
    case "circle":
    case "ellipse":
      return roundBox(width, height, width / 2, height / 2);
    case "square":
      return roundBox(width, height, 0, 0);
    case "rounded":
      return roundBox(width, height, ROUNDED * width, ROUNDED * width);
    case "hexagon": {
      const [r, a] = [width / 2, height / 2];
      return polygon([
        [r, 0],
        [r / 2, a],
        [-r / 2, a],
        [-r, 0],
        [-r / 2, -a],
        [r / 2, -a],
      ]);
    }
    case "seal": {
      const outer = width / 2;
      const inner = outer / SEAL_REACH;
      return polygon(
        Array.from({ length: SEAL_TEETH * 2 }, (_, i) => {
          const angle = (i * Math.PI) / SEAL_TEETH;
          const r = i % 2 === 0 ? outer : inner;
          return [r * Math.cos(angle), r * Math.sin(angle)] as const;
        }),
      );
    }
  }
}
