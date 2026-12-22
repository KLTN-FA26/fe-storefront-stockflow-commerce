/**
 * Bands that flow together. Two master edges run side by side; every band is a share of the way from one to the
 * other, so where the masters draw close all the bands gather, where they part all of them swell, and none ever
 * crosses another.
 */
export type Point = readonly [x: number, y: number];
export type Edge = readonly Point[];

/** The line a share `t` of the way from one edge to the other. */
export function between(a: Edge, b: Edge, t: number): Edge {
  return a.map(([x, y], i) => {
    const [bx, by] = b[i]!;
    return [x + (bx - x) * t, y + (by - y) * t];
  });
}

/** Fills the band between the shares `from` and `to` in whatever the context is filling with. */
export function band(
  ctx: CanvasRenderingContext2D,
  a: Edge,
  b: Edge,
  from: number,
  to: number,
): void {
  ctx.beginPath();
  between(a, b, from).forEach(([x, y]) => ctx.lineTo(x, y));
  [...between(a, b, to)].reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}
