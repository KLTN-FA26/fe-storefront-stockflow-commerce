import type { MethodProcess } from "@/content/pages/print-methods";

export type Rgb = readonly [red: number, green: number, blue: number];

/** The flat inks of the orange as its pictures have them, and the four that a picture with every tone is made of. */
export const FLAT = {
  brick: [199, 70, 31],
  green: [55, 88, 66],
  leaf: [113, 152, 99],
  amber: [246, 171, 75],
  orange: [229, 111, 43],
} as const satisfies Record<string, Rgb>;
export const FOUR = {
  yellow: [255, 217, 72],
  magenta: [214, 44, 112],
  cyan: [38, 150, 202],
  black: [42, 32, 29],
} as const satisfies Record<string, Rgb>;

/** The highlight of the dry offset orange, too far up to be seen near. */
const PALE: Rgb = [253, 229, 161];
/** The inks a method lays in the picture, in their order, then others it could take: a sample of how many it can lay. */
export const LAID: Readonly<Record<MethodProcess, readonly Rgb[]>> = {
  SCREEN: [FLAT.brick, FLAT.green, FLAT.amber],
  DRY_OFFSET: [FLAT.amber, FLAT.orange, FLAT.leaf, FLAT.green, FLAT.brick, PALE],
  OFFSET: [FOUR.yellow, FOUR.magenta, FOUR.cyan, FOUR.black, FLAT.orange, FLAT.green],
  FLEXO: [FOUR.yellow, FOUR.magenta, FOUR.cyan, FOUR.black, FLAT.orange, FLAT.green],
};
/** The methods that make a picture of four inks' dots; the others lay every ink flat. */
export const DOTTED: ReadonlySet<MethodProcess> = new Set(["OFFSET", "FLEXO"]);
/** How many of them lie on the part that is seen near. */
export const SEEN: Readonly<Record<MethodProcess, number>> = {
  SCREEN: 2,
  DRY_OFFSET: 4,
  OFFSET: 4,
  FLEXO: 4,
};
export const cssOf = (ink: Rgb) => `rgb(${ink.join(" ")})`;

export const clamp = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);

/** A picture in the making: white where the paper is bare, for whoever shows it lays it on the paper. */
export interface Plate {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}
export interface View {
  /** The place of the picture (orange.ts) at the plate's upper left corner. */
  x: number;
  y: number;
  /** Pixels of the plate to a unit of the picture. */
  scale: number;
}
/** Draws some rows and stops, so that whoever draws can wait for a better moment to go on. */
export type Drawing = Generator<void, void>;

/** The rows drawn between two stops. */
export const ROWS = 6;

export const placesAcross = ({ width }: Plate, { x, scale }: View) =>
  Float32Array.from({ length: width }, (_, i) => x + (i + 0.5) / scale);

/** No ink lies quite even: slow and fine unevenness about 0, at most 1 either way, on a tile that repeats. */
const TILE = 256;
let tile: Float32Array | undefined;
export const grainAt = (row: number, column: number) =>
  (row & (TILE - 1)) * TILE + (column & (TILE - 1));

export function grain(): Float32Array {
  if (tile) return tile;
  tile = new Float32Array(TILE * TILE);
  let seed = 20261224;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  for (const [cell, share] of [
    [64, 0.2],
    [16, 0.3],
    [4, 0.3],
    [1, 0.2],
  ] as const) {
    const knots = TILE / cell;
    const knot = Float32Array.from({ length: knots * knots }, random);
    const soft = Float32Array.from({ length: cell }, (_, i) => {
      const t = i / cell;
      return t * t * (3 - 2 * t);
    });
    for (let y = 0; y < TILE; y += 1) {
      const upper = Math.floor(y / cell) * knots;
      const lower = (upper + knots) % (knots * knots);
      const down = soft[y % cell]!;
      for (let x = 0; x < TILE; x += 1) {
        const left = Math.floor(x / cell);
        const right = (left + 1) % knots;
        const over = soft[x % cell]!;
        const above = knot[upper + left]! * (1 - over) + knot[upper + right]! * over;
        const below = knot[lower + left]! * (1 - over) + knot[lower + right]! * over;
        tile[y * TILE + x]! += share * (above * (1 - down) + below * down);
      }
    }
  }
  return tile;
}
