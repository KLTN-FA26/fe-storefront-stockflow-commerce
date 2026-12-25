/** The edge of a field of ink: how far down it runs at `x`. */
export type Edge = (x: number) => number;

/**
 * The curves an edge is drawn with. Two edges and their ends stay under fifty pieces: from there on the browser fills a
 * large path another way, and builds the program for that in the middle of the scroll.
 */
const PIECES = 22;
/** Closer than this nobody sees a difference, in hundredths of what is drawn. */
const TRUE = 0.004;

const short = (value: number) => String(Math.round(value * 100) / 100);
const slope = (edge: Edge, x: number) => (edge(x + 0.01) - edge(x - 0.01)) / 0.02;

/** How far the curve from one knot to the next, which has the edge's own slope at both, strays from it in the middle. */
const strays = (edge: Edge, a: number, b: number) =>
  Math.abs(
    (edge(a) + edge(b)) / 2 + ((slope(edge, a) - slope(edge, b)) * (b - a)) / 8 - edge((a + b) / 2),
  );

/** Knots where the edge turns: the piece that strays furthest is halved for as long as there may be another. */
function knotsOf(edge: Edge, from: number, to: number): number[] {
  const few = PIECES / 2;
  const knots = Array.from({ length: few + 1 }, (_, index) => from + ((to - from) * index) / few);
  while (knots.length <= PIECES) {
    const off = knots.slice(1).map((knot, index) => strays(edge, knots[index]!, knot));
    const worst = off.indexOf(Math.max(...off));
    if (off[worst]! < TRUE) break;
    knots.splice(worst + 1, 0, (knots[worst]! + knots[worst + 1]!) / 2);
  }
  return knots;
}

/** Along the edge from knot to knot, forwards or back. */
const along = (edge: Edge, knots: readonly number[]) =>
  knots
    .slice(1)
    .map((b, index) => {
      const a = knots[index]!;
      const third = (b - a) / 3;
      const near = edge(a) + slope(edge, a) * third;
      const far = edge(b) - slope(edge, b) * third;
      return `C${[a + third, near, b - third, far, b, edge(b)].map(short).join(" ")}`;
    })
    .join("");

/** The field between two edges, as an SVG path. */
export const fieldBetween = (upper: Edge, lower: Edge, from: number, to: number): string =>
  `M${short(from)} ${short(upper(from))}${along(upper, knotsOf(upper, from, to))}` +
  `L${short(to)} ${short(lower(to))}${along(lower, knotsOf(lower, from, to).reverse())}Z`;

export const polygon = (points: readonly (readonly [x: number, y: number])[]): string =>
  `M${points.map((point) => point.map(short).join(" ")).join("L")}Z`;
