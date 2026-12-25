/**
 * The template of a 12 oz paper cup: its wall laid flat, in millimetres from the one centre both of its arcs are drawn
 * from. A place on it is an angle from straight up and a distance from that centre, so a thing moved over the sheet
 * leans with the wall, as it does in the design tool.
 */
export interface Place {
  angle: number;
  radius: number;
}
/** A point of a thing on the sheet, from the thing's own middle: across, and up the wall. */
export type Tip = readonly [across: number, up: number];

/** The print area, and half the angle it opens to. */
export const PRINT = { outer: 336, inner: 228, half: 0.4125 } as const;
/** The board: bare above and below the print, and at its sides a strip of one width, where the wall is glued together. */
export const BOARD = { outer: 345, inner: 219, glue: 5.1 } as const;
/** How far inside the print area the safe line runs. */
export const SAFE = 4.5;
/** The drawing's box. */
export const VIEW = { left: -144, top: -346, wide: 288, high: 148.5 } as const;
export const viewBox = `${VIEW.left} ${VIEW.top} ${VIEW.wide} ${VIEW.high}`;

const short = (value: number) => String(Math.round(value * 100) / 100);
export const at = (angle: number, radius: number) =>
  `${short(radius * Math.sin(angle))} ${short(-radius * Math.cos(angle))}`;
const arc = (radius: number, sweep: 0 | 1) => `A${short(radius)} ${short(radius)} 0 0 ${sweep} `;

/** A piece of the ring between two arcs, its sides `past` millimetres outside the print's. */
function ring(outer: number, inner: number, past: number): string {
  const [far, near] = [PRINT.half + past / outer, PRINT.half + past / inner];
  return (
    `M${at(-far, outer)}${arc(outer, 1)}${at(far, outer)}` +
    `L${at(near, inner)}${arc(inner, 0)}${at(-near, inner)}Z`
  );
}

/** The hatch of the strips at the board's sides: bars that lean one by one, `pitch` millimetres apart, `bar` thick. */
function hatch(pitch: number, bar: number): string {
  const { outer, inner, glue } = BOARD;
  const end = (side: number, past: number, radius: number) =>
    at(side * (PRINT.half + past / radius), radius);
  let path = "";
  for (const side of [-1, 1])
    for (let foot = inner + 1; foot + glue + bar < outer; foot += pitch) {
      const top = foot + glue;
      path +=
        `M${end(side, 0, foot)}L${end(side, glue, top)}` +
        `L${end(side, glue, top + bar)}L${end(side, 0, foot + bar)}Z`;
    }
  return path;
}

export const LINES = {
  board: ring(BOARD.outer, BOARD.inner, BOARD.glue),
  print: ring(PRINT.outer, PRINT.inner, 0),
  safe: ring(PRINT.outer - SAFE, PRINT.inner + SAFE, -SAFE),
  /** The two strips that lie one over the other once the wall is a cup, from the board's upper edge to its lower. */
  seam: ([-1, 1] as const)
    .map((side) => {
      const { outer, inner, glue } = BOARD;
      const edge = (radius: number, past: number) =>
        at(side * (PRINT.half + past / radius), radius);
      return `M${edge(outer, glue)}L${edge(outer, 0)}L${edge(inner, 0)}L${edge(inner, glue)}Z`;
    })
    .join(""),
  /** The hatch of those strips: nothing is printed there. */
  hatch: hatch(3.4, 1.35),
  /** All that is not the print area. */
  outside: `M-200 -400H200V-150H-200Z${ring(PRINT.outer, PRINT.inner, 0)}`,
} as const;

/** What the check of the design tool finds of a thing's place, by the tool's own names (preflight-messages.ts). */
export type Rule = "OUTSIDE_PRINT_AREA" | "CROSSES_SAFE_AREA" | "ON_SEAM";

/** The rule a thing breaks where it stands, the gravest one; `null` when every point of it is inside the safe line. */
export function ruleAt({ angle, radius }: Place, outline: readonly Tip[]): Rule | null {
  const points = outline.map(([across, up]) => ({
    angle: Math.abs(angle + Math.atan2(across, radius + up)),
    radius: Math.hypot(across, radius + up),
  }));
  const over = (inset: number) =>
    points.some((p) => p.radius > PRINT.outer - inset || p.radius < PRINT.inner + inset);
  const beside = (inset: number) => points.some((p) => p.angle > PRINT.half - inset / p.radius);
  if (over(0)) return "OUTSIDE_PRINT_AREA";
  if (beside(0)) return "ON_SEAM";
  return over(SAFE) || beside(SAFE) ? "CROSSES_SAFE_AREA" : null;
}

/** Where a thing at `home` is put so that it breaks one rule and no other. */
export function placeOf(rule: Rule, home: Place, outline: readonly Tip[]): Place {
  const up = Math.max(...outline.map(([, y]) => y));
  if (rule === "OUTSIDE_PRINT_AREA") return { ...home, radius: PRINT.outer };
  // Its tip in the middle between the safe line and the edge.
  if (rule === "CROSSES_SAFE_AREA") return { ...home, radius: PRINT.outer - SAFE / 2 - up };
  return { ...home, angle: -PRINT.half };
}

/** The nearest place on the board. */
export function onBoard({ angle, radius }: Place): Place {
  const r = Math.min(BOARD.outer, Math.max(BOARD.inner, radius));
  const most = PRINT.half + BOARD.glue / r;
  return { angle: Math.min(most, Math.max(-most, angle)), radius: r };
}

/** A drawing around its own middle put in its place, leaning with the wall as everything on the sheet does. */
export const placed = ({ angle, radius }: Place) =>
  `rotate(${((angle * 180) / Math.PI).toFixed(3)}) translate(0 ${(-radius).toFixed(2)})`;

export const placeFrom = (x: number, y: number): Place => ({
  angle: Math.atan2(x, -y),
  radius: Math.hypot(x, y),
});
export const pointOf = ({ angle, radius }: Place) =>
  [radius * Math.sin(angle), -radius * Math.cos(angle)] as const;
