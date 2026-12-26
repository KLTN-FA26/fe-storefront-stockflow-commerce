import { Vector3 } from "three";

import { toPicture, type Lens, type Limb } from "./hand";

import type { SmallPicture } from "./room";

/**
 * What the room behind the thing sheds on its sides. A cup beside a white wall is lighter on that side and one beside a dark
 * shirt darker, which is most of what makes it look round and in its place. The hand cannot tell this, but the picture does:
 * the room is taken for a wall some way behind the thing, going on beyond the picture's border as it is there.
 */
export type Around = { left: Vector3; right: Vector3; below: Vector3; above: Vector3 };

/** How far behind the thing the room is taken to be, millimetres. */
const WALL = 1400;
/** How much of that wall is looked at, to either side and up and down, and in what steps. */
const [WIDE, HIGH, STEP] = [2200, 1650, 110];
/** So many radii round its bones the hand itself is left out. */
const HAND = 1.4;

export const createAround = (): Around => ({
  left: new Vector3(0.4, 0.4, 0.4),
  right: new Vector3(0.4, 0.4, 0.4),
  below: new Vector3(0.3, 0.3, 0.3),
  above: new Vector3(0.5, 0.5, 0.5),
});

/**
 * Reads the light off the picture; nothing when the hand hides too much of it.
 *
 * @param linear The linear value of each of a picture's 256 steps.
 */
export function readAround(
  { data, width, height }: SmallPicture,
  limbs: readonly Limb[],
  lens: Lens,
  linear: Float32Array,
): Around | undefined {
  const scale = width / lens.width;
  const thing = limbs[0]!.from;
  const flat = limbs.map(({ from, to, fromRadius, toRadius }) => {
    const [a, b] = [toPicture(from, lens), toPicture(to, lens)];
    const reach = (HAND * Math.max(fromRadius, toRadius) * lens.focal) / -from.z;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    return { x: a[0], y: a[1], dx, dy, long: dx * dx + dy * dy || 1, near: reach * reach };
  });
  const onHand = (x: number, y: number) =>
    flat.some((one) => {
      const [px, py] = [x - one.x, y - one.y];
      const t = Math.min(Math.max((px * one.dx + py * one.dy) / one.long, 0), 1);
      return (px - t * one.dx) ** 2 + (py - t * one.dy) ** 2 < one.near;
    });

  const around = createAround();
  const sides = [around.left, around.right, around.below, around.above];
  const [all, seen] = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (const side of sides) side.setScalar(0);
  const at = new Vector3();
  const colour = new Vector3();
  for (let v = -HIGH; v <= HIGH; v += STEP)
    for (let u = -WIDE; u <= WIDE; u += STEP) {
      const [px, py] = toPicture(at.set(thing.x + u, thing.y + v, thing.z - WALL), lens);
      const x = Math.min(Math.max(px, 0), lens.width - 1);
      const y = Math.min(Math.max(py, 0), lens.height - 1);
      // how much of a wall's light falls on something that looks to this side
      const away = (u * u + v * v + WALL * WALL) ** 2;
      const shares = [Math.max(-u, 0), Math.max(u, 0), Math.max(-v, 0), Math.max(v, 0)];
      const hidden = onHand(x, y);
      const column = Math.min(Math.max(Math.floor((lens.width - x) * scale), 0), width - 1);
      const o = 4 * (Math.min(Math.floor(y * scale), height - 1) * width + column);
      colour.set(linear[data[o]!]!, linear[data[o + 1]!]!, linear[data[o + 2]!]!);
      sides.forEach((side, k) => {
        const share = shares[k]! / away;
        all[k]! += share;
        if (hidden) return;
        seen[k]! += share;
        side.addScaledVector(colour, share);
      });
    }
  if (sides.some((_, k) => seen[k]! < 0.2 * all[k]!)) return undefined;
  sides.forEach((side, k) => side.divideScalar(seen[k]!));
  return around;
}
