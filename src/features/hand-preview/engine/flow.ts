/**
 * How the hand moved from one picture to the next, read off the picture itself. The tracker's points tremble by a pixel or
 * two on a hand that lies still; the skin's own pattern does not, and it tells the way the hand went to a tenth of a pixel.
 * So this carries the thing along with the hand, and the points only see to it that it does not drift off.
 */

/** A part of a grey picture, brightness 0 to 1, and where in the whole picture it begins. */
type Grey = { left: number; top: number; width: number; height: number; data: Float32Array };
/** The same picture at full, half and quarter size. */
export type Greys = readonly Grey[];

const LEVELS = 3;
/** Half the side of the patch that is looked for. */
const REACH = 4;
const SIDE = 2 * REACH + 1;
const ROUNDS = 7;

/** A part of a picture in whole pixels; its sides are multiples of four, so that it halves twice. */
export type Part = { left: number; top: number; width: number; height: number };

/** The part of a picture round some of its points (x and y in turn), with some room beside them. */
export function partRound(
  points: readonly Float32Array[],
  room: number,
  width: number,
  height: number,
): Part {
  const [low, high] = [
    [Infinity, Infinity],
    [-Infinity, -Infinity],
  ];
  for (const one of points)
    one.forEach((v, i) => {
      low[i % 2] = Math.min(low[i % 2]!, v);
      high[i % 2] = Math.max(high[i % 2]!, v);
    });
  const from = (v: number, end: number) =>
    Math.min(Math.max(4 * Math.floor((v - room) / 4), 0), end - 16);
  const to = (v: number, end: number) =>
    Math.min(4 * Math.ceil((v + room) / 4), 4 * Math.floor(end / 4));
  const [left, top] = [from(low[0]!, width), from(low[1]!, height)];
  return {
    left,
    top,
    width: Math.max(to(high[0]!, width) - left, 16),
    height: Math.max(to(high[1]!, height) - top, 16),
  };
}

/** The brightness of a part of a picture `across` pixels wide, given as red, green, blue and alpha, 0 to 255. */
export function greysOf(rgba: Uint8ClampedArray, across: number, part: Part): Greys {
  const { left, top, width, height } = part;
  const grey = new Float32Array(width * height);
  for (let y = 0, i = 0; y < height; y++) {
    let o = 4 * ((top + y) * across + left);
    for (let x = 0; x < width; x++, i++, o += 4)
      grey[i] = (0.299 * rgba[o]! + 0.587 * rgba[o + 1]! + 0.114 * rgba[o + 2]!) / 255;
  }
  const levels: Grey[] = [{ ...part, data: soften(grey, width, height) }];
  while (levels.length < LEVELS) levels.push(halve(levels.at(-1)!));
  return levels;
}

/** One, two, one, both ways: takes the grain out and makes slopes readable. */
function soften(from: Float32Array, w: number, h: number): Float32Array {
  const across = new Float32Array(from.length);
  const into = new Float32Array(from.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const l = from[row + (x ? x - 1 : 0)]!;
      const r = from[row + (x < w - 1 ? x + 1 : x)]!;
      across[row + x] = (l + 2 * from[row + x]! + r) / 4;
    }
  }
  for (let y = 0; y < h; y++) {
    const [up, at, down] = [(y ? y - 1 : 0) * w, y * w, (y < h - 1 ? y + 1 : y) * w];
    for (let x = 0; x < w; x++)
      into[at + x] = (across[up + x]! + 2 * across[at + x]! + across[down + x]!) / 4;
  }
  return into;
}

function halve({ left, top, width, height, data }: Grey): Grey {
  const [w, h] = [width >> 1, height >> 1];
  const small = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = 2 * y * width + 2 * x;
      small[y * w + x] = (data[o]! + data[o + 1]! + data[o + width]! + data[o + width + 1]!) / 4;
    }
  }
  return { left: left / 2, top: top / 2, width: w, height: h, data: soften(small, w, h) };
}

const patch = new Float32Array(SIDE * SIDE);
const slopeX = new Float32Array(SIDE * SIDE);
const slopeY = new Float32Array(SIDE * SIDE);

function sample({ left, top, width, height, data }: Grey, x: number, y: number): number {
  const cx = Math.min(Math.max(x - left, 0), width - 1.001);
  const cy = Math.min(Math.max(y - top, 0), height - 1.001);
  const [ix, iy] = [Math.floor(cx), Math.floor(cy)];
  const [fx, fy] = [cx - ix, cy - iy];
  const o = iy * width + ix;
  const upper = data[o]! + (data[o + 1]! - data[o]!) * fx;
  const lower = data[o + width]! + (data[o + width + 1]! - data[o + width]!) * fx;
  return upper + (lower - upper) * fy;
}

/**
 * Looks for the patch round (x, y) of one picture in the next (Lucas and Kanade), first about `guess` away from there;
 * nothing where it has no pattern.
 */
function follow(
  from: Greys,
  to: Greys,
  x: number,
  y: number,
  guess: readonly [number, number],
): [number, number] | undefined {
  let [dx, dy] = guess;
  for (let level = LEVELS - 1; level >= 0; level--) {
    const [a, b] = [from[level]!, to[level]!];
    const size = 2 ** level;
    const [px, py] = [(x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5];
    let [xx, xy, yy] = [0, 0, 0];
    for (let j = -REACH, k = 0; j <= REACH; j++) {
      for (let i = -REACH; i <= REACH; i++, k++) {
        patch[k] = sample(a, px + i, py + j);
        const gx = (sample(a, px + i + 1, py + j) - sample(a, px + i - 1, py + j)) / 2;
        const gy = (sample(a, px + i, py + j + 1) - sample(a, px + i, py + j - 1)) / 2;
        slopeX[k] = gx;
        slopeY[k] = gy;
        xx += gx * gx;
        xy += gx * gy;
        yy += gy * gy;
      }
    }
    const det = xx * yy - xy * xy;
    const least = (xx + yy - Math.sqrt((xx - yy) ** 2 + 4 * xy * xy)) / 2;
    if (least < 2e-4) {
      // nothing to hold on to at this size; the larger patch's answer goes on
      if (level === 0) return undefined;
      continue;
    }
    let [ux, uy] = [dx / size, dy / size];
    for (let round = 0; round < ROUNDS; round++) {
      let [ex, ey] = [0, 0];
      for (let j = -REACH, k = 0; j <= REACH; j++) {
        for (let i = -REACH; i <= REACH; i++, k++) {
          const e = sample(b, px + ux + i, py + uy + j) - patch[k]!;
          ex += e * slopeX[k]!;
          ey += e * slopeY[k]!;
        }
      }
      const sx = (yy * ex - xy * ey) / det;
      const sy = (xx * ey - xy * ex) / det;
      ux -= sx;
      uy -= sy;
      if (sx * sx + sy * sy < 1e-4) break;
    }
    [dx, dy] = [ux * size, uy * size];
    if (!(Math.abs(dx) < 90 && Math.abs(dy) < 90)) return undefined;
  }
  return [dx, dy];
}

/** The pairs of points whose skin is looked at: the palm, the back of the hand and the fingers. */
const LINES = [
  [0, 5], [0, 9], [0, 13], [0, 17], [5, 9], [9, 13], [13, 17], [1, 2], [2, 3], [3, 4],
  [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20],
] as const; // prettier-ignore

/** Where along such a line, and how far beside it as a share of a finger's width. */
const PLACES = [
  [0.25, -0.65],
  [0.25, 0.65],
  [0.75, -0.65],
  [0.75, 0.65],
] as const;

/** Each place of the skin that was found again: x, y in the picture before and how far it went, in pixels. */
export type Flow = Float32Array;

/** Too few places say nothing about a whole hand. */
const LEAST = 12;

/** The way most of the skin went, and the share of its places that went so but for `room` pixels. */
export function wayOf(flow: Flow, room: number): { way: [number, number]; agree: number } {
  const middle = (axis: 2 | 3) => {
    const sorted = flow.filter((_, i) => i % 4 === axis).sort();
    return sorted[sorted.length >> 1] ?? 0;
  };
  const way: [number, number] = [middle(2), middle(3)];
  let alike = 0;
  for (let i = 0; i < flow.length; i += 4)
    if (Math.hypot(flow[i + 2]! - way[0], flow[i + 3]! - way[1]) < room) alike++;
  return { way, agree: (4 * alike) / Math.max(flow.length, 1) };
}

/**
 * How the skin of a hand went between two pictures; x and y of its points in the one and in the other, in pixels of the
 * grey pictures, say where to look.
 */
export function flowOf(
  from: Greys,
  to: Greys,
  points: Float32Array,
  now: Float32Array,
): Flow | undefined {
  const at = (i: number) => [points[2 * i]!, points[2 * i + 1]!] as const;
  const gone = (a: number, b: number, t: number, axis: 0 | 1) => {
    const [p, q] = [2 * a + axis, 2 * b + axis];
    return (now[p]! - points[p]!) * (1 - t) + (now[q]! - points[q]!) * t;
  };
  const far = (a: number, b: number) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
  const wide = Math.max(far(0, 9) * 0.1, far(5, 17) * 0.15);
  const { left, top, width, height } = from[0]!;
  const found: number[] = [];
  for (const [a, b] of LINES) {
    const [ax, ay] = at(a);
    const [bx, by] = at(b);
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / long, (bx - ax) / long];
    for (const [t, side] of PLACES) {
      const x = ax + (bx - ax) * t + nx * side * wide;
      const y = ay + (by - ay) * t + ny * side * wide;
      const [px, py] = [x - left, y - top];
      if (px < REACH || py < REACH || px > width - REACH || py > height - REACH) continue;
      const went = follow(from, to, x, y, [gone(a, b, t, 0), gone(a, b, t, 1)]);
      if (went) found.push(x, y, went[0], went[1]);
    }
  }
  return found.length < 4 * LEAST ? undefined : Float32Array.from(found);
}
