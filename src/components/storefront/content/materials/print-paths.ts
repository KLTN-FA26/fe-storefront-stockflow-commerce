import { HILLS, MASTER_EDGES } from "../../cup-print/artwork";
import { ARTWORK_ASPECT } from "../../home/cup-demo-artwork";

/**
 * "Dòng chảy", the print of the sample cup, as paths: one front of the cup is 1000 long, and as many fronts follow one
 * another as a window may show. It is cut out of the middle of the wall, from a straight edge over the star down to the
 * foot of the hills.
 */
export const FRONT = 1000;
export const FRONTS = 7;
const HIGH = (2 * FRONT) / ARTWORK_ASPECT;
export const TOP = 0.04 * HIGH;
export const DEEP = 0.765 * HIGH;
/** Neighbouring fronts lie a little over each other, or light would show between them. */
const LAP = 3;

type Line = (x: number) => number;

/** A line a share of the way from the hills' crest to their foot. */
const lineAt =
  (share: number): Line =>
  (x) => {
    const turn = (x / FRONT - 0.5) * 2 * Math.PI;
    const [crest, foot] = [MASTER_EDGES.crest(turn), MASTER_EDGES.foot(turn)];
    return (crest + (foot - crest) * share) * HIGH;
  };
const point = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** A smooth curve along a line, from one end to the other. */
function curve(line: Line, from: number, to: number): string {
  const pieces = 12;
  const step = (to - from) / pieces;
  const slope = (x: number) => line(x + 0.5) - line(x - 0.5);
  return Array.from({ length: pieces }, (_, i) => {
    const [a, b] = [from + i * step, from + (i + 1) * step];
    const third = step / 3;
    const [out, into] = [line(a) + slope(a) * third, line(b) - slope(b) * third];
    return `C${point(a + third, out)} ${point(b - third, into)} ${point(b, line(b))}`;
  }).join("");
}
const [FROM, TO] = [-LAP, FRONT + LAP];

function band(near: number, far: number): string {
  const [first, last] = [lineAt(near), lineAt(far)];
  const down = `${curve(first, FROM, TO)}L${point(TO, last(TO))}`;
  return `M${point(FROM, first(FROM))}${down}${curve(last, TO, FROM)}Z`;
}

/** How far each of a star's eight hollow-sided rays reaches, the one that points down the longest. */
const RAYS = [1, 0.4, 0.74, 0.4, 1.55, 0.4, 0.74, 0.4];
/** The print's star about a point; `size` is its ray upwards. */
export function starPath(x: number, y: number, size: number): string {
  const tip = (turn: number, reach: number) =>
    point(x + size * reach * Math.sin(turn), y - size * reach * Math.cos(turn));
  return `M${RAYS.map((reach, i) => {
    const turn = (i * Math.PI) / 4;
    return `${tip(turn, reach)} ${tip(turn + Math.PI / 8, 0.135)}`;
  }).join(" ")}Z`;
}
/** Where it stands over the hills of a front. */
const STAR = { x: 0.3812 * FRONT, y: 0.225 * HIGH, size: 0.1019 * FRONT } as const;
const [LIGHT, LIGHT_END] = HILLS.light;
const light = lineAt(LIGHT);

export const PRINT = {
  /** The first ink: the flat ground with the star left out of it, the line under the light, the hill. */
  first:
    `M${point(FROM, light(FROM))}${curve(light, FROM, TO)}V${TOP.toFixed(1)}H${FROM}Z` +
    starPath(STAR.x, STAR.y, STAR.size) +
    band(LIGHT_END, 0) +
    HILLS.ground.map(([near, far]) => band(near, far)).join(""),
  second: HILLS.second.map(([near, far]) => band(near, far)).join(""),
  /** What has to be printed white on plastic first: a little more than shows. */
  white: starPath(STAR.x, STAR.y, STAR.size * 1.01) + band(LIGHT - 0.006, 0.88),
} as const;
