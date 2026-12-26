import { BufferAttribute, type Material, type Object3D } from "three";

import { isNamed, meshesOf } from "./own-space";

/**
 * The models are made for standing on a table under a studio's sky: their points' colours hold the shade of both, so even the
 * open side of a cup is a fifth darker than its paper, and its foot a third. In a hand there is no table. What stays is the
 * shade that a thing casts on itself: inside it, under its rim, in its folds.
 */

/** What the studio's sky leaves of the light on a side with nothing before it. */
const OPEN = 0.79;
/** So many bands by height tell what the table alone took. */
const BANDS = 16;
const PRINTED = /^print:?/;
/** The rim a thing stands on, which the table shades most. */
const FOOT = /^foot$/;

/** Whether one sees through it: the colours of clear plastic hold its gleam and not the shade of a table. */
export const isClear = (material: Material | Material[]) =>
  [material].flat().some(({ transparent }) => transparent);

/** Takes the table's shade out of a model; does nothing to one that has none. */
export function offTable(model: Object3D) {
  for (const mesh of meshesOf(model)) {
    const { color, position, normal } = mesh.geometry.attributes;
    if (!color || !position || !normal || isClear(mesh.material)) continue;
    const [printed, foot] = [isNamed(mesh, PRINTED), isNamed(mesh, FOOT)];
    const open = printed ? openByHeight(color, position) : () => OPEN;
    const free = new Float32Array(3 * color.count);
    for (let i = 0; i < color.count; i++) {
      const outward = position.getX(i) * normal.getX(i) + position.getZ(i) * normal.getZ(i) > 0;
      const bare = foot && (outward || normal.getY(i) < -0.5);
      const left = bare ? 1 : Math.min(color.getX(i) / open(position.getY(i)), 1);
      free.fill(left, 3 * i, 3 * i + 3);
    }
    mesh.geometry.setAttribute("color", new BufferAttribute(free, 3));
  }
}

type Values = { count: number; getX(i: number): number; getY(i: number): number };

/** What an open place at this height keeps of its light: of all places at that height nearly the most. */
function openByHeight(color: Values, position: Values): (height: number) => number {
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < position.count; i++) {
    low = Math.min(low, position.getY(i));
    high = Math.max(high, position.getY(i));
  }
  const tall = high - low || 1;
  const bands = Array.from({ length: BANDS + 1 }, () => [] as number[]);
  for (let i = 0; i < position.count; i++)
    bands[Math.round(((position.getY(i) - low) / tall) * BANDS)]!.push(color.getX(i));
  const most = bands.map((band) => band.sort((a, b) => a - b)[Math.floor(0.85 * band.length)]);
  // a band without points has its neighbour's
  most.forEach((one, i) => (most[i] = one ?? most[i - 1] ?? OPEN));
  return (height) => {
    const at = Math.min(Math.max(((height - low) / tall) * BANDS, 0), BANDS);
    const below = Math.min(Math.floor(at), BANDS - 1);
    return most[below]! + (most[below + 1]! - most[below]!) * (at - below);
  };
}
