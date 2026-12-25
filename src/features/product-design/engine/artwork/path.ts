import { applyToPoint, type Mat2D } from "../geometry/affine";
import type { PointMm } from "../geometry/types";

/**
 * One command of a library drawing's path: the canonical `d` the backend writes holds only absolute `M L C Z`. Kept
 * apart from `PathCmd` (the outlines of surfaces and clips), whose readers know lines and arcs but no curve.
 */
export type ArtCmd =
  | { c: "M" | "L"; x: number; y: number }
  | { c: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { c: "Z" };

/** A `d` that is not the canonical form: the drawing is refused, never half drawn. */
export class ArtPathError extends Error {
  constructor(reason: string) {
    super(`Not a library path: ${reason}`);
    this.name = "ArtPathError";
  }
}

const NUMBER = /^-?\d+(?:\.\d+)?$/;
const ARGS: Readonly<Record<string, number>> = { M: 2, L: 2, C: 6, Z: 0 };

/** Paths read before, by their `d`: a repaint asks for the same ones each frame. Emptied when it grows past a session's use. */
const read = new Map<string, readonly ArtCmd[]>();
const MOST_READ = 600;

function parse(d: string): ArtCmd[] {
  const words = d.split(" ");
  const out: ArtCmd[] = [];
  for (let at = 0; at < words.length;) {
    const c = words[at] ?? "";
    const count = Object.hasOwn(ARGS, c) ? ARGS[c] : undefined;
    if (count === undefined) throw new ArtPathError(`command "${c.slice(0, 12)}"`);
    if (out.length === 0 && c !== "M") throw new ArtPathError("it does not start with M");
    const args = words.slice(at + 1, at + 1 + count);
    if (args.length < count || !args.every((word) => NUMBER.test(word)))
      throw new ArtPathError(`the numbers of command ${c}`);
    const [a = 0, b = 0, x2 = 0, y2 = 0, x = 0, y = 0] = args.map(Number);
    if (c === "Z") out.push({ c });
    else if (c === "C") out.push({ c, x1: a, y1: b, x2, y2, x, y });
    else out.push({ c: c === "M" ? "M" : "L", x: a, y: b });
    at += 1 + count;
  }
  return out;
}

/** The commands of a canonical `d`. Throws `ArtPathError` for anything else. The result is shared: never change it. */
export function parseArtPath(d: string): readonly ArtCmd[] {
  const known = read.get(d);
  if (known) return known;
  const path = parse(d);
  if (read.size >= MOST_READ) read.clear();
  read.set(d, path);
  return path;
}

/** Whether `d` is canonical, for the document's schema. */
export function isArtPath(d: string): boolean {
  try {
    parseArtPath(d);
    return true;
  } catch {
    return false;
  }
}

/** Starts a path on `ctx` and lays `path` in it, ready to fill. */
export function traceArt(
  ctx: Pick<
    CanvasRenderingContext2D,
    "beginPath" | "moveTo" | "lineTo" | "bezierCurveTo" | "closePath"
  >,
  path: readonly ArtCmd[],
): void {
  ctx.beginPath();
  for (const cmd of path) {
    if (cmd.c === "M") ctx.moveTo(cmd.x, cmd.y);
    else if (cmd.c === "L") ctx.lineTo(cmd.x, cmd.y);
    else if (cmd.c === "C") ctx.bezierCurveTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y);
    else ctx.closePath();
  }
}

export function transformArt(path: readonly ArtCmd[], m: Mat2D): ArtCmd[] {
  return path.map((cmd) => {
    if (cmd.c === "Z") return cmd;
    const end = applyToPoint(m, cmd);
    if (cmd.c !== "C") return { c: cmd.c, ...end };
    const a = applyToPoint(m, { x: cmd.x1, y: cmd.y1 });
    const b = applyToPoint(m, { x: cmd.x2, y: cmd.y2 });
    return { c: "C", x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...end };
  });
}

/** A bent path is lines no longer than this, so a line across the cup follows its arc (0.00125 mm off at 100 mm). */
const MOST_STEP_MM = 1;
/** How far a divided curve may leave the true one. */
const CURVE_ERROR_MM = 0.01;

const second = (a: number, b: number, c: number) => a - 2 * b + c;

/**
 * `path` through a map that bends lines (the cup's polar warp), as short lines. `mmPerUnit`: how many millimetres of
 * the result one unit of the path is, so an enlarged shape is divided as finely as a small one.
 */
export function bendArt(
  path: readonly ArtCmd[],
  to: (x: number, y: number) => PointMm,
  mmPerUnit = 1,
): ArtCmd[] {
  const out: ArtCmd[] = [];
  let at: PointMm = { x: 0, y: 0 };
  let start = at;
  const line = (end: PointMm, last = true) => {
    const from = at;
    const length = Math.hypot(end.x - from.x, end.y - from.y) * mmPerUnit;
    const steps = Math.max(1, Math.ceil(length / MOST_STEP_MM));
    for (let i = 1; i <= (last ? steps : steps - 1); i++) {
      const t = i / steps;
      out.push({ c: "L", ...to(from.x + (end.x - from.x) * t, from.y + (end.y - from.y) * t) });
    }
    at = end;
  };
  for (const cmd of path) {
    if (cmd.c === "C") {
      const p = [at, { x: cmd.x1, y: cmd.y1 }, { x: cmd.x2, y: cmd.y2 }, { x: cmd.x, y: cmd.y }];
      const [a, b, c, d] = p as [PointMm, PointMm, PointMm, PointMm];
      const legs =
        Math.hypot(b.x - a.x, b.y - a.y) +
        Math.hypot(c.x - b.x, c.y - b.y) +
        Math.hypot(d.x - c.x, d.y - c.y);
      // Wang's bound: this many equal steps keep a cubic within CURVE_ERROR_MM of its chords
      const bend = Math.max(
        Math.hypot(second(a.x, b.x, c.x), second(a.y, b.y, c.y)),
        Math.hypot(second(b.x, c.x, d.x), second(b.y, c.y, d.y)),
      );
      const steps = Math.max(
        1,
        Math.ceil((legs * mmPerUnit) / MOST_STEP_MM),
        Math.ceil(Math.sqrt((0.75 * bend * mmPerUnit) / CURVE_ERROR_MM)),
      );
      for (let i = 1; i <= steps; i++) {
        const [t, s] = [i / steps, 1 - i / steps];
        const mix = (k: "x" | "y") =>
          s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k];
        out.push({ c: "L", ...to(mix("x"), mix("y")) });
      }
      at = d;
    } else if (cmd.c === "Z") {
      line(start, false);
      out.push(cmd);
    } else if (cmd.c === "M") {
      at = start = { x: cmd.x, y: cmd.y };
      out.push({ c: "M", ...to(at.x, at.y) });
    } else line({ x: cmd.x, y: cmd.y });
  }
  return out;
}
