import { HILLS, MASTER_EDGES } from "@/components/storefront/cup-print/artwork";

type Line = (along: number) => number;

/** The stretch of the cup's print to draw, in units of the drawing it goes into. */
interface HillsPlace {
  /** How far round the cup's front a place on the drawing lies, in radians. */
  turnAt: Line;
  /** How high a hill stands, and where its foot runs. */
  rise: number;
  foot: number;
  /** The hills run down the drawing instead of along it, their ground on the right. */
  upright?: boolean;
}

/** The hills of the cup's print as paths: its two inks, and the edge from which the ground is solid. */
export function hills({ turnAt, rise, foot, upright = false }: HillsPlace) {
  const lineAt =
    (share: number): Line =>
    (along) => {
      const turn = turnAt(along);
      const [crest, low] = [MASTER_EDGES.crest(turn), MASTER_EDGES.foot(turn)];
      return foot + (crest + (low - crest) * share - 0.768) * rise;
    };
  const point = (along: number, off: number) =>
    (upright ? [off, along] : [along, off]).map((n) => n.toFixed(2)).join(" ");
  const on = (line: Line, along: number) => point(along, line(along));

  /** A smooth curve through the line's points, from one end to the other. */
  const curve = (line: Line, from: number, to: number) => {
    const steps = 10;
    const step = (to - from) / steps;
    const slope = (along: number) => (line(along + 0.05) - line(along - 0.05)) / 0.1;
    let path = "";
    for (let i = 0; i < steps; i += 1) {
      const [a, b] = [from + i * step, from + (i + 1) * step];
      path += `C${point(a + step / 3, line(a) + (slope(a) * step) / 3)} ${point(
        b - step / 3,
        line(b) - (slope(b) * step) / 3,
      )} ${on(line, b)}`;
    }
    return path;
  };
  const band = ([near, far]: readonly [number, number], from: number, to: number) => {
    const [first, last] = [lineAt(near), lineAt(far)];
    return `M${on(first, from)}${curve(first, from, to)}L${on(last, to)}${curve(last, to, from)}Z`;
  };
  const ground = lineAt(1.12);
  return {
    /** The first ink: the line of light, the hill and the ground, which goes on to `end`. */
    ink: (from: number, to: number, end: number) =>
      [HILLS.light, ...HILLS.ground].map((share) => band(share, from, to)).join("") +
      `M${on(ground, from)}${curve(ground, from, to)}L${point(to, end)} ${point(from, end)}Z`,
    second: (from: number, to: number) =>
      HILLS.second.map((share) => band(share, from, to)).join(""),
  };
}
