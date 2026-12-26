import { MathUtils, Vector3, type Quaternion } from "three";

import { createAround, readAround, type Around } from "./around";
import { FLAT_LIMBS, toPicture, type Lens, type Limb } from "./hand";
import { whitesOf } from "./whites";

import type { RoomLight } from "./paper";

/**
 * The room's light, read off the hand. The hand stands where the thing will stand, so it is lit as the thing will be: how
 * bright the skin is tells how bright a sheet of paper would be, its colour tells the lamp's colour, and which side of the
 * fingers is brighter tells where the lamp is.
 */

/** A small copy of the camera's picture, as the camera gives it (not mirrored): red, green, blue, alpha. */
export type SmallPicture = { data: Uint8ClampedArray; width: number; height: number };

type Colour = readonly [number, number, number];
const luma = ([r, g, b]: Colour) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** What skin gives back of white light, linear, on the back of a hand and in its palm; the page cannot know better. */
const BACK: Colour = [0.47, 0.3, 0.215];
const PALM: Colour = [0.58, 0.4, 0.33];
const USUAL_SKIN = new Vector3(1, BACK[1] / BACK[0], BACK[2] / BACK[0]);
/** The share of the lamp's colour that is believed: the rest may as well be the skin's own. */
const COLOUR_TRUST = 0.55;
/** How far the room's own whites are followed instead, where there are enough of them. */
const WHITES_TRUST = 0.85;
/**
 * Much of a hand lies in its own shade: between the fingers, under the thumb, inside the palm. A thing in it stands free, so
 * the light is that of the skin that is lit: a place darker than the light would have it counts only this much, and what the
 * light is follows from that after a few rounds.
 */
const IN_SHADE = { counts: 0.2, rounds: 5 } as const;
/** Skin redder than this, linear, may have been cut off by the camera. */
const BURNT = 0.75;
/** So many places on the hand, of a few hundred, are needed to believe the colour they show. */
const FEW = 15;
/** Where a room's light comes from when nothing else is known: above, a little towards the viewer. */
const USUAL_LEAN = new Vector3(-0.1, 0.62, 0.32);
/** What a sheet that looks across the light shows when the camera has set itself to an ordinary room. */
const USUAL_WHITE = 0.48;
/** The brightest a sheet half turned to the light may be: a palm right under a lamp shows more, the sides of a thing do not. */
const WHITEST = 1.05;

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** What one look tells of the light; the room round the thing only where the hand leaves enough of it to be seen. */
export type ReadLight = Omit<RoomLight, "around"> & { around: Around | undefined };

/** A place on the hand's skin: which way it looks, its colour in the picture and the skin's own there, linear. */
type Place = { n: Vector3; rgb: Colour; own: Colour };

/**
 * The skin of the hand where its limbs say that it is.
 *
 * @param palm The palm's axes: x across it, y to the fingers, z out of it.
 */
export function placesOn(
  { data, width, height }: SmallPicture,
  limbs: readonly Limb[],
  lens: Lens,
  palm: Quaternion,
): Place[] {
  const scale = width / lens.width;
  const rows: Place[] = [];
  const across = new Vector3();
  const at = new Vector3();
  const [side, out] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)].map((axis) =>
    axis.applyQuaternion(palm),
  ) as [Vector3, Vector3];
  // the last limb is the forearm, which may well be a sleeve
  limbs.slice(0, -1).forEach((limb, i) => {
    const along = limb.to.clone().sub(limb.from);
    // on the picture, square to the limb and to the line of sight
    const sight = limb.from.clone().normalize().negate();
    across.crossVectors(along, sight);
    if (across.lengthSq() < 1) return;
    across.normalize();
    const facing = along.clone().normalize().cross(across).negate();
    if (facing.dot(sight) < 0) facing.negate();
    // a finger that bends takes its paler side with it
    const inside = side.clone().cross(along).normalize();
    if (inside.dot(out) === 0 || Math.abs(side.dot(along)) > 0.8 * along.length()) inside.copy(out);
    const isFlat = i >= FLAT_LIMBS.from && i < FLAT_LIMBS.to;
    for (const t of [0.25, 0.5, 0.75]) {
      const r = limb.fromRadius + (limb.toRadius - limb.fromRadius) * t;
      for (const s of [-0.68, -0.35, 0, 0.35, 0.68]) {
        const n = facing
          .clone()
          .multiplyScalar(Math.sqrt(1 - s * s))
          .addScaledVector(across, s);
        at.copy(limb.from).addScaledVector(along, t).addScaledVector(n, r);
        const [px, py] = toPicture(at, lens);
        const x = Math.round((lens.width - px) * scale - 0.5);
        const y = Math.round(py * scale - 0.5);
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const o = 4 * (y * width + x);
        const rgb = [LINEAR[data[o]!]!, LINEAR[data[o + 1]!]!, LINEAR[data[o + 2]!]!] as const;
        // skin is redder than it is green and greener than it is blue, in any light people work in
        if (rgb[0] < rgb[1] * 0.95 || rgb[1] < rgb[2] * 0.75) continue;
        // the bones of the palm are round, the palm is not
        if (isFlat) n.addScaledVector(out, out.dot(sight) < 0 ? -3 : 3).normalize();
        const pale = MathUtils.smoothstep(n.dot(inside), -0.25, 0.35);
        const own = BACK.map((back, k) => back + (PALM[k]! - back) * pale) as [
          number,
          number,
          number,
        ];
        rows.push({ n, rgb, own });
      }
    }
  });
  return rows;
}

/** One look at the hand's light; nothing when too little of the hand can be seen. */
export function readLight(
  small: SmallPicture,
  limbs: readonly Limb[],
  lens: Lens,
  palm: Quaternion,
): ReadLight | undefined {
  // what a white sheet would show in the skin's place
  const rows = placesOn(small, limbs, lens, palm).map((row) => ({
    ...row,
    y: luma(row.rgb) / luma(row.own),
  }));
  if (rows.length < 60) return undefined;
  const sorted = rows.map((row) => row.y).sort((a, b) => a - b);
  const middle = sorted[sorted.length >> 1]!;
  const kept = rows.filter((row) => row.y > middle * 0.2 && row.y < middle * 2.4);

  // brightness = a + b . n, with b held near a usual room's
  const fit = (weights: readonly number[]) => {
    const m = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    const v = [0, 0, 0, 0];
    let all = 0;
    kept.forEach(({ n, y }, at) => {
      const row = [1, n.x, n.y, n.z];
      const w = weights[at]!;
      all += w;
      for (let i = 0; i < 4; i++) {
        v[i]! += w * row[i]! * y;
        for (let j = 0; j < 4; j++) m[i]![j]! += w * row[i]! * row[j]!;
      }
    });
    const hold = all * 0.05;
    USUAL_LEAN.toArray().forEach((usual, k) => {
      m[k + 1]![k + 1]! += hold;
      v[k + 1]! += hold * usual * middle;
    });
    return eliminate4(m, v) as [number, number, number, number];
  };
  let [a, bx, by, bz] = fit(kept.map(() => 1));
  for (let i = 0; i < IN_SHADE.rounds; i++)
    [a, bx, by, bz] = fit(
      kept.map(({ n, y }) => (y < a + bx * n.x + by * n.y + bz * n.z ? IN_SHADE.counts : 1)),
    );
  if (!(a > middle * 0.2)) return undefined;
  const b = new Vector3(bx, by, bz);
  const lean = Math.min(b.length() / a, 1.4);
  const white = Math.min(a, WHITEST / (1 + 0.5 * lean));

  // the lamp's colour against the skin's own; where it has burnt skin out to white there is none to read, only a false blue
  const whites = whitesOf(small, LINEAR);
  const clear = kept.filter((row) => row.rgb[0] < BURNT);
  const cast = ([0, 1, 2] as const).map((k) => {
    const [seen, own] = clear.reduce(
      (sum, row) => [sum[0] + row.rgb[k], sum[1] + row.own[k]],
      [0, 0],
    );
    // too few of them count for little against a white lamp
    return ((seen + FEW * middle * BACK[k]) / (own + FEW * BACK[k])) ** COLOUR_TRUST;
  }) as [number, number, number];
  const paper = luma(cast);
  cast.forEach((c, k) => {
    cast[k] = c + (whites.colour[k]! * paper - c) * WHITES_TRUST * whites.sure;
  });
  return {
    base: new Vector3(...cast).multiplyScalar(white / luma(cast)),
    lean,
    toward: b.lengthSq() > 1e-8 ? b.normalize() : USUAL_LEAN.clone().normalize(),
    skin: colourOf(rows.map((row) => row.rgb)),
    around: readAround(small, limbs, lens, LINEAR),
  };
}

/** The skin's colour, from the places the lamp has not burnt out to white; the usual one where there are too few. */
function colourOf(all: readonly Colour[]): Vector3 {
  const clear = all.filter((rgb) => rgb[0] < BURNT && rgb[0] > 0.02);
  if (clear.length < 30) return USUAL_SKIN.clone();
  const middle = (k: 1 | 2) => {
    const sorted = clear.map((rgb) => rgb[k] / rgb[0]).sort((a, b) => a - b);
    return sorted[sorted.length >> 1]!;
  };
  return new Vector3(1, middle(1), middle(2));
}

function eliminate4(a: number[][], b: number[]): number[] {
  for (let i = 0; i < 4; i++) {
    for (let r = i + 1; r < 4; r++) {
      const k = a[r]![i]! / (a[i]![i]! || 1e-9);
      for (let c = i; c < 4; c++) a[r]![c]! -= k * a[i]![c]!;
      b[r]! -= k * b[i]!;
    }
  }
  for (let i = 3; i >= 0; i--) {
    for (let c = i + 1; c < 4; c++) b[i]! -= a[i]![c]! * b[c]!;
    b[i]! /= a[i]![i]! || 1e-9;
  }
  return b;
}

/** Keeps the light steady: a room's light does not change from one picture to the next. */
export class SteadyLight {
  readonly value: RoomLight = {
    base: new Vector3(USUAL_WHITE, USUAL_WHITE, USUAL_WHITE),
    lean: 0.5,
    toward: USUAL_LEAN.clone().normalize(),
    skin: USUAL_SKIN.clone(),
    around: createAround(),
  };
  private known = false;

  take(read: ReadLight, dt: number) {
    const share = this.known ? 1 - Math.exp(-dt / 0.7) : 1;
    this.known = true;
    this.value.base.lerp(read.base, share);
    this.value.lean += (read.lean - this.value.lean) * share;
    this.value.toward.lerp(read.toward, share).normalize();
    this.value.skin.lerp(read.skin, share);
    for (const side of ["left", "right", "below", "above"] as const)
      if (read.around) this.value.around[side].lerp(read.around[side], share);
  }

  forget() {
    this.known = false;
  }
}
