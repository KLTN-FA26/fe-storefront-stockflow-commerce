import { Quaternion, Vector3 } from "three";

import { wayOf, type Flow } from "./flow";
import { fromPicture, toPicture, type Lens, type Limb } from "./hand";

/**
 * How a hand went through space from one picture to the next, from how its skin went over the picture. The depths of the
 * places come from the hand as it was held to be; near places run faster than far ones, and that tells a turn from a shift.
 */
export type Motion = {
  /** The turn round `about`, an axis scaled by its angle, and the way `about` itself went, millimetres. */
  turn: Vector3;
  shift: Vector3;
  /** What is not known of these six numbers: their covariance, the turn first. */
  doubt: Float64Array;
};

/**
 * One sigma of a hand's movement within one picture, when nothing is seen of it: radians, millimetres. Little of a movement
 * towards the camera shows in the skin, and what looks like one is mostly the hand turning over.
 */
const USUAL = [0.12, 0.12, 0.12, 25, 25, 6] as const;
/** The finest a place is followed, in pixels of the full picture. */
const FINEST = 0.3;
/** Neighbouring places see the same pixels, so they are worth less than their number. */
const SHARED = 3;
const ROUNDS = 5;

/** How far away the skin lies that is seen at a place of the picture; nothing beside the hand. */
function skinAt(limbs: readonly Limb[], lens: Lens) {
  const flat = limbs.map(({ from, to, fromRadius, toRadius }) => {
    const [ax, ay] = toPicture(from, lens);
    const [bx, by] = toPicture(to, lens);
    return {
      ax,
      ay,
      dx: bx - ax,
      dy: by - ay,
      far: [-from.z, -to.z],
      wide: [fromRadius, toRadius],
    } as const;
  });
  return (x: number, y: number): number | undefined => {
    let best = Infinity;
    for (const { ax, ay, dx, dy, far, wide } of flat) {
      const t = ((x - ax) * dx + (y - ay) * dy) / Math.max(dx * dx + dy * dy, 1e-3);
      const h = Math.min(Math.max(t, 0), 1);
      const deep = far[0]! + (far[1]! - far[0]!) * h;
      const r = wide[0]! + (wide[1]! - wide[0]!) * h;
      const d = Math.hypot(x - ax - h * dx, y - ay - h * dy) / ((r * lens.focal) / deep);
      if (d < 1.1) best = Math.min(best, deep - r * Math.sqrt(Math.max(1 - d * d, 0)));
    }
    return best < Infinity ? best : undefined;
  };
}

export function motionOf(
  flow: Flow,
  limbs: readonly Limb[],
  about: Vector3,
  lens: Lens,
): Motion | undefined {
  const deepAt = skinAt(limbs, lens);
  const places: { p: Vector3; x: number; y: number }[] = [];
  for (let i = 0; i < flow.length; i += 4) {
    const [x, y] = [flow[i]!, flow[i + 1]!];
    const deep = deepAt(x, y);
    if (deep === undefined) continue;
    const p = fromPicture(x, y, deep, lens).sub(about);
    places.push({ p, x: x + flow[i + 2]!, y: y + flow[i + 3]! });
  }
  if (places.length < 10) return undefined;

  const v = new Float64Array(6);
  // the middle of all ways is a fair start
  const middle = (of: (i: number) => number) => {
    const sorted = places.map((_, i) => of(i)).sort((a, b) => a - b);
    return sorted[sorted.length >> 1]!;
  };
  const scale = -about.z / lens.focal;
  v[3] = middle((i) => places[i]!.x - toPicture(places[i]!.p.clone().add(about), lens)[0]) * scale;
  v[4] = -middle((i) => places[i]!.y - toPicture(places[i]!.p.clone().add(about), lens)[1]) * scale;

  const rows = new Float64Array(places.length * 12);
  const misses = new Float64Array(places.length * 2);
  const a = new Float64Array(36);
  const b = new Float64Array(6);
  const q = new Quaternion();
  const w = new Vector3();
  const P = new Vector3();
  let spread = 8;
  let kept = 0;
  for (let round = 0; round <= ROUNDS; round++) {
    w.set(v[0]!, v[1]!, v[2]!);
    const angle = w.length();
    q.setFromAxisAngle(angle > 1e-9 ? w.divideScalar(angle) : w.set(0, 1, 0), angle);
    const offs = places.map(({ p, x, y }, i) => {
      const r = p.clone().applyQuaternion(q);
      P.copy(r).add(about);
      P.x += v[3]!;
      P.y += v[4]!;
      P.z += v[5]!;
      const [px, py] = toPicture(P, lens);
      misses[2 * i] = x - px;
      misses[2 * i + 1] = y - py;
      const g = lens.focal / -P.z;
      const [gx, gy] = [(g * P.x) / -P.z, (g * P.y) / -P.z];
      rows.set(
        [
          gx * r.y,
          g * r.z - gx * r.x,
          -g * r.y,
          g,
          0,
          gx,
          g * r.z - gy * r.y,
          gy * r.x,
          -g * r.x,
          0,
          -g,
          -gy,
        ],
        12 * i,
      );
      return Math.hypot(misses[2 * i]!, misses[2 * i + 1]!);
    });
    const sorted = [...offs].sort((m, n) => m - n);
    spread = Math.max(sorted[sorted.length >> 1]! * 1.2, FINEST);
    a.fill(0);
    b.fill(0);
    kept = 0;
    offs.forEach((off, i) => {
      const u = off / (4 * spread);
      if (u >= 1) return;
      const weight = (1 - u * u) ** 2;
      kept += weight;
      for (let k = 0; k < 2; k++) {
        const o = 12 * i + 6 * k;
        const r = misses[2 * i + k]!;
        for (let m = 0; m < 6; m++) {
          const j = (weight * rows[o + m]!) / (spread * spread * SHARED);
          b[m]! += j * r;
          for (let n = 0; n < 6; n++) a[6 * m + n]! += j * rows[o + n]!;
        }
      }
    });
    for (let m = 0; m < 6; m++) {
      a[7 * m]! += 1 / USUAL[m]! ** 2;
      b[m]! -= v[m]! / USUAL[m]! ** 2;
    }
    const doubt = inverse(a);
    if (!doubt) return undefined;
    if (round === ROUNDS) {
      // a hand of which less than a third agrees has not been followed
      if (kept < places.length * 0.3 || kept < 8) return undefined;
      return { turn: new Vector3(v[0], v[1], v[2]), shift: new Vector3(v[3], v[4], v[5]), doubt };
    }
    for (let m = 0; m < 6; m++) for (let n = 0; n < 6; n++) v[m]! += doubt[6 * m + n]! * b[n]!;
  }
  return undefined;
}

/** A hand of whose skin less than this share goes the same way, but for so many pixels, tells no turn. */
const AS_ONE = 0.6;
const ROOM = 10;

/** The same for a hand that is but a blur: mostly it tells only which way it went. */
export function motionOfBlur(
  flow: Flow,
  limbs: readonly Limb[],
  about: Vector3,
  lens: Lens,
): Motion {
  const { way, agree } = wayOf(flow, ROOM);
  const full = agree > AS_ONE ? motionOf(flow, limbs, about, lens) : undefined;
  if (full) return full;
  const scale = -about.z / lens.focal;
  const doubt = new Float64Array(36);
  for (let i = 0; i < 6; i++) doubt[7 * i] = USUAL[i]! ** 2;
  return { turn: new Vector3(), shift: new Vector3(way[0] * scale, -way[1] * scale, 0), doubt };
}

/** The inverse of a small symmetric positive matrix, row after row; nothing when it has none. */
export function inverse(of: Float64Array): Float64Array | undefined {
  const n = Math.sqrt(of.length);
  const a = of.slice();
  const into = new Float64Array(n * n);
  for (let i = 0; i < n; i++) into[(n + 1) * i] = 1;
  for (let i = 0; i < n; i++) {
    const pivot = a[(n + 1) * i]!;
    if (!(pivot > 1e-14)) return undefined;
    for (let c = 0; c < n; c++) {
      a[n * i + c]! /= pivot;
      into[n * i + c]! /= pivot;
    }
    for (let r = 0; r < n; r++) {
      const k = a[n * r + i]!;
      if (r === i || !k) continue;
      for (let c = 0; c < n; c++) {
        a[n * r + c]! -= k * a[n * i + c]!;
        into[n * r + c]! -= k * into[n * i + c]!;
      }
    }
  }
  return into;
}
