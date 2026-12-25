/**
 * The orange of the page where its leaf grows out of it, as measured on the pictures of the opening
 * (`public/print/mark-*.webp`), in their units: 900 by 1000 to a picture. What is drawn near lies where it lay far away.
 */
export const PICTURE = { width: 900, height: 1000 } as const;

type Curve = readonly [number, number, number, number, number, number, number, number];

/** The leaf's upper edge, its vein, and its lower edge in two bows: from left to right, as Bézier curves. */
const UPPER: readonly Curve[] = [[465.7, 188.2, 499.6, 81.2, 637.7, 86.9, 759, 59.1]];
const VEIN: readonly Curve[] = [[465.7, 188.2, 605.8, 179.6, 666.9, 140.5, 759, 59.1]];
const LOWER: readonly Curve[] = [
  [465.7, 188.2, 492.7, 220.6, 557.5, 241.7, 592.5, 239.5],
  [592.5, 239.5, 673.5, 238.7, 713.4, 156.6, 759, 59.1],
];
const LEAF = { from: 465.7, to: 759 } as const;
const STEM = { top: 148.75, foot: 220.5, left: 460.75, right: 480.5, leans: 6.5 } as const;
const BODY = { x: 451, y: 577, wide: 399.5, high: 388 } as const;
/** Where the flat drawing's darker orange begins: outside this circle. */
const LIT = { x: 472.5, y: 341.1, radius: 158 } as const;

/** How high a curve runs at each place across, and how much a step down counts as a step away from it there. */
function along(curves: readonly Curve[], xs: Float32Array) {
  const y = new Float32Array(xs.length);
  const lean = new Float32Array(xs.length).fill(1);
  const steps = 160;
  let i = 0;
  let px = curves[0]![0];
  let py = curves[0]![1];
  while (i < xs.length && xs[i]! < px) y[i++] = py;
  for (const [x0, y0, x1, y1, x2, y2, x3, y3] of curves)
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const s = 1 - t;
      const x = s * s * s * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3;
      const down = s * s * s * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3;
      const slope = (down - py) / (x - px || 1);
      for (; i < xs.length && xs[i]! <= x; i += 1) {
        y[i] = py + slope * (xs[i]! - px);
        lean[i] = 1 / Math.hypot(1, slope);
      }
      px = x;
      py = down;
    }
  while (i < xs.length) y[i++] = py;
  return { y, lean };
}

/** How far the points of a row lie inside each part, in the picture's units: over 0 inside, under 0 outside. */
export interface Row {
  /** The leaf's upper half and its lower, darker one. */
  light: Float32Array;
  dark: Float32Array;
  stem: Float32Array;
  body: Float32Array;
  /** Beyond the edge of the flat drawing's lighter orange. */
  shade: Float32Array;
}

/** The picture's parts along any row of points, at the places `xs` across. The row given out is used again. */
export function rowsOf(xs: Float32Array) {
  const upper = along(UPPER, xs);
  const vein = along(VEIN, xs);
  const lower = along(LOWER, xs);
  const some = () => new Float32Array(xs.length);
  const row: Row = { light: some(), dark: some(), stem: some(), body: some(), shade: some() };
  return (y: number): Row => {
    const down = Math.max(0, Math.min(1, (y - STEM.top) / (STEM.foot - STEM.top)));
    const lean = STEM.leans * Math.sqrt(down);
    const tall = Math.min(y - STEM.top, STEM.foot - y);
    const bodyY = (y - BODY.y) / BODY.high;
    for (let i = 0; i < xs.length; i += 1) {
      const x = xs[i]!;
      const ends = Math.min(x - LEAF.from, LEAF.to - x);
      const under = (y - vein.y[i]!) * vein.lean[i]!;
      row.light[i] = Math.min((y - upper.y[i]!) * upper.lean[i]!, -under, ends);
      row.dark[i] = Math.min((lower.y[i]! - y) * lower.lean[i]!, under, ends);
      row.stem[i] = Math.min(tall, x - STEM.left - lean, STEM.right + lean - x);
      const bodyX = (x - BODY.x) / BODY.wide;
      row.body[i] = (1 - Math.sqrt(bodyX * bodyX + bodyY * bodyY)) * BODY.high;
      row.shade[i] = Math.sqrt((x - LIT.x) ** 2 + (y - LIT.y) ** 2) - LIT.radius;
    }
    return row;
  };
}
