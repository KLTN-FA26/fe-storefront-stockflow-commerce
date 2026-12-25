import { HILLS, MASTER_EDGES } from "../../cup-print/artwork";

/**
 * "Dòng chảy" as paths, one field an ink: its hills are the very edges of the cup's print (cup-print/artwork.ts). Drawn,
 * so a sheet is whole in the first picture of a page, sharp in every window, and takes another ink as it stands.
 */
export interface Print {
  /** How many fronts of the cup lie side by side: the range comes back with each. */
  fronts: number;
  /** Where a place on the print lies on the drawing: so far along it and so far down, both from 0 to 1. */
  place: (along: number, down: number) => readonly [x: number, y: number];
}
/** A line from one side of the print to the other: how far down it runs. */
type Line = (along: number) => number;

/** Knots a front's lines are drawn through: with their own slope at each they are right to a tenth of a millimetre. */
const KNOTS = 11;
const pair = ([x, y]: readonly [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export function flow({ fronts, place }: Print) {
  const knots = KNOTS * fronts;
  const curve = (line: Line, from: number, to: number): string => {
    const point = (along: number) => place(along, line(along));
    const step = (to - from) / knots;
    /** The place a third of the way on from a knot, along the line's own slope there. */
    const handle = (along: number, way: 1 | -1) => {
      const [[x, y], [ax, ay], [bx, by]] = [point(along), point(along - 1e-4), point(along + 1e-4)];
      const reach = (way * step) / 3 / 2e-4;
      return [x + (bx - ax) * reach, y + (by - ay) * reach] as const;
    };
    return Array.from({ length: knots }, (_, i) => {
      const [a, b] = [from + i * step, from + (i + 1) * step];
      return `C${pair(handle(a, 1))} ${pair(handle(b, -1))} ${pair(point(b))}`;
    }).join("");
  };
  /** The ink between two lines, from one side to the other. */
  const field = (upper: Line, lower: Line) =>
    `M${pair(place(0, upper(0)))}${curve(upper, 0, 1)}` +
    `L${pair(place(1, lower(1)))}${curve(lower, 1, 0)}Z`;
  /** The line that share of the way from the hills' crest to their foot. */
  const hill =
    (share: number): Line =>
    (along) => {
      const turn = (2 * fronts * along - 1) * Math.PI;
      const crest = MASTER_EDGES.crest(turn);
      return crest + (MASTER_EDGES.foot(turn) - crest) * share;
    };
  const hills = (shares: readonly (readonly [from: number, to: number])[]) =>
    shares.map(([from, to]) => field(hill(from), hill(to))).join("");
  return {
    /** The ground down to the hills, the line of light left out, and the dark hill between the two others. */
    first:
      field(() => 0, hill(HILLS.light[0])) +
      field(hill(HILLS.light[1]), hill(0)) +
      hills(HILLS.ground),
    second: hills(HILLS.second),
  };
}
