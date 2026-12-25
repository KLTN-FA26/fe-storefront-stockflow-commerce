import { HILLS, MASTER_EDGES } from "../../cup-print/artwork";
import { PRODUCT_LOOKS } from "../../home/data/product-looks";
import { boxOf, placeOn, sheetOf } from "../../home/showcase-sheet";

/**
 * A press sheet of paper cups before it is cut, as lines: the cup's wall laid flat with "Dòng chảy" on it, one path an
 * ink, and where the pieces lie. The shape is the one the home page unrolls from the photographed cup, the hills are the
 * very edges of its print (cup-print/artwork.ts). Drawn, so the sheet is whole in the first picture of the page, sharp
 * in every window, and takes another ink without being drawn again.
 */

type Point = readonly [x: number, y: number];
/** A line round the cup: how far down the print it runs, 0 to 1, at a place `u` of the way round. */
type Line = (u: number) => number;

/** The wall of the white cup, a thousand long once round. A place on it is counted from its middle. */
const WALL = sheetOf({ look: PRODUCT_LOOKS.CUP_PAPER_WHITE!, side: 0 }, "FULL_WRAP", 1000);
/** Once round the 12 oz cup, in millimetres. */
const ROUND_MM = 235.62;
export const MM = WALL.long / ROUND_MM;

const RADIUS = 1 / WALL.bend;
const OUTER = RADIUS + WALL.high / 2;
const INNER = RADIUS - WALL.high / 2;
/** How far the piece reaches to either side of its middle line, as an angle, and how wide it is there. */
const HALF = ((1 + WALL.flap) * WALL.long * WALL.bend) / 2;
const WIDE = OUTER * Math.sin(HALF);
const NARROW = INNER * Math.sin(HALF);

const { foot } = boxOf(WALL);
export const PIECE = { half: WIDE, up: WALL.high / 2, down: foot, high: WALL.high / 2 + foot };

const short = (value: number) => String(Math.round(value * 10) / 10);
const pair = ([x, y]: Point) => `${short(x)} ${short(y)}`;

/** The place `u` round the cup and `down` the print. */
const onPrint = (u: number, down: number): Point =>
  placeOn(WALL, u, WALL.top + down * (WALL.foot - WALL.top));

/** Knots a line round the cup is drawn through: with its own slope at each it is right to a tenth of a millimetre. */
const KNOTS = 22;

function along(line: Line, from: number, to: number): string {
  const at = (u: number) => onPrint(u, line(u));
  const step = (to - from) / KNOTS;
  const lean = (u: number): Point => {
    const [[ax, ay], [bx, by]] = [at(u - 1e-4), at(u + 1e-4)];
    return [(((bx - ax) / 2e-4) * step) / 3, (((by - ay) / 2e-4) * step) / 3];
  };
  return Array.from({ length: KNOTS }, (_, i) => {
    const [a, b] = [from + i * step, from + (i + 1) * step];
    const [[ax, ay], [bx, by], [px, py], [qx, qy]] = [at(a), at(b), lean(a), lean(b)];
    return `C${pair([ax + px, ay + py])} ${pair([bx - qx, by - qy])} ${pair([bx, by])}`;
  }).join("");
}

/** The ink between two lines, from the bare rim at one end of the wall to the flap at the other. */
function field(upper: Line, lower: Line): string {
  const [from, to] = [WALL.a0, WALL.b1];
  return (
    `M${pair(onPrint(from, upper(from)))}${along(upper, from, to)}` +
    `L${pair(onPrint(to, lower(to)))}${along(lower, to, from)}Z`
  );
}

/** The hills' line that share of the way from the crest to the foot; the wall carries its two fronts side by side. */
const hill =
  (share: number): Line =>
  (u) => {
    const turn = (4 * u - 1) * Math.PI;
    const crest = MASTER_EDGES.crest(turn);
    return crest + (MASTER_EDGES.foot(turn) - crest) * share;
  };
const hills = (shares: readonly (readonly [from: number, to: number])[]) =>
  shares.map(([from, to]) => field(hill(from), hill(to)));

/** The middle of either front, round the wall. */
const FRONTS = [0.25, 0.75] as const;
/** The light stands this far left of the middle, in millimetres (cup-print/artwork.ts). */
const LIGHT_LEFT = 14 / ROUND_MM;

const RAYS = [1, 0.4, 0.74, 0.4, 1.55, 0.4, 0.74, 0.4];
const star = (front: number): string => {
  const high = ROUND_MM * ((WALL.high * (WALL.foot - WALL.top)) / WALL.long);
  const tip = (turn: number, long: number) =>
    pair(
      onPrint(
        front - LIGHT_LEFT + (12 * long * Math.sin(turn)) / ROUND_MM,
        0.225 - (12 * long * Math.cos(turn)) / high,
      ),
    );
  const tips = RAYS.flatMap((long, i) => [
    tip((i * Math.PI) / 4, long),
    tip(((i + 0.5) * Math.PI) / 4, 0.135),
  ]);
  return `M${tips.join("L")}Z`;
};

const corner = (turn: number, radius: number) =>
  pair([radius * Math.sin(turn), RADIUS - radius * Math.cos(turn)]);

export const PRINT = {
  /** Where the piece will be cut. */
  cut:
    `M${corner(-HALF, OUTER)}A${short(OUTER)} ${short(OUTER)} 0 0 1 ${corner(HALF, OUTER)}` +
    `L${corner(HALF, INNER)}A${short(INNER)} ${short(INNER)} 0 0 0 ${corner(-HALF, INNER)}Z`,
  /** The ground down to the hills, the line of light left out, and the dark hill between the two others. */
  first: [
    field(() => 0, hill(HILLS.light[0])),
    field(hill(HILLS.light[1]), hill(0)),
    ...hills(HILLS.ground),
  ],
  second: hills(HILLS.second),
  stars: FRONTS.map(star).join(""),
  suns: FRONTS.map((front) => onPrint(front - LIGHT_LEFT, 0.27)),
} as const;

/** Where the name stands: how far each front is turned from the piece's middle line, and the circle its letters stand on. */
export const NAME = {
  turns: FRONTS.map((front) => (front - (1 + WALL.flap) / 2) * WALL.long * WALL.bend),
  radius: RADIUS + (0.5 - (WALL.top + 0.925 * (WALL.foot - WALL.top))) * WALL.high,
  centre: RADIUS,
} as const;

/** The bare paper between two pieces: 4 mm. */
const GAP = 4 * MM;

/**
 * As a printer nests them: in a column every piece lies in the hollow of the one before it, and every second column is
 * turned half round, so that the slanted sides run along each other.
 */
function nest() {
  const hollow = (radius: number, x: number) => radius - Math.sqrt(radius ** 2 - x ** 2);
  // The arcs of two pieces come closest at the ends of the shorter one.
  const pitch = WALL.high + hollow(INNER, NARROW) - hollow(OUTER, NARROW) + GAP;
  const side = (OUTER - INNER) * Math.cos(HALF);
  const top = hollow(OUTER, WIDE);
  let [across, lower] = [0, top];
  // How far apart two columns are depends on how much lower the turned one lies, and that on how far apart they are.
  for (let pass = 0; pass < 6; pass += 1) {
    across = WIDE + NARROW + (top - lower) * Math.tan(HALF) + GAP / Math.cos(HALF);
    const x = across - WIDE;
    lower = pitch + hollow(OUTER, x) - side - GAP / Math.cos(Math.asin(x / OUTER));
  }
  return { pitch, across, lower };
}
const NEST = nest();

/** Enough for the widest window; what does not fit is cut off by its edge, as the sheet goes on there. */
const COLUMNS = 5;
const ROWS = 5;

export const SHEET = {
  wide: 2 * PIECE.half + (COLUMNS - 1) * NEST.across,
  high: NEST.lower + (ROWS - 1) * NEST.pitch + PIECE.high,
  /** How each piece is brought to its place. */
  places: Array.from({ length: COLUMNS * ROWS }, (_, i) => {
    const [column, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
    const turned = column % 2 === 1;
    const [x, y] = [PIECE.half + column * NEST.across, row * NEST.pitch];
    return turned
      ? `translate(${pair([x, y + NEST.lower + PIECE.down])}) rotate(180)`
      : `translate(${pair([x, y + PIECE.up])})`;
  }),
  /** The register marks, where the paper is waste: over the turned columns and beside the first one. */
  marks: [
    [PIECE.half + NEST.across, NEST.lower / 2],
    [PIECE.half + 3 * NEST.across, NEST.lower / 2],
    [58, NEST.pitch + 470],
  ] as readonly Point[],
} as const;
