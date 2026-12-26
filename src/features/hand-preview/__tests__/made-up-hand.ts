import { Quaternion, Vector3 } from "three";

import { ADULT_LENGTH, JOINTS, toPicture, usualLens, type SeenHand } from "../engine/hand";

import type { HandPose } from "../engine/pose";

/** A hand whose place is known, and what a camera and a tracker would say of it. */

export const LENS = usualLens(1280, 720);

const PALM: Readonly<Record<number, readonly [number, number, number]>> = {
  0: [0, -0.5, 0],
  1: [0.145, -0.33, 0.085],
  5: [0.166, 0.01, 0.01],
  9: [0.053, 0.03, -0.018],
  13: [-0.057, 0.004, -0.012],
  17: [-0.162, -0.044, 0.02],
};
const BONES: Readonly<Record<number, readonly number[]>> = {
  5: [0.23, 0.13, 0.105],
  9: [0.25, 0.147, 0.105],
  13: [0.228, 0.142, 0.105],
  17: [0.185, 0.107, 0.095],
};

/** The points of a right-shaped hand in the palm's own axes, millimetres; `open` 0 for one closed round a cup, 1 for flat. */
export function handOf(open: number): Vector3[] {
  const points: Vector3[] = [];
  for (const [i, at] of Object.entries(PALM))
    points[Number(i)] = new Vector3(...at).multiplyScalar(ADULT_LENGTH);
  for (const [root, lengths] of Object.entries(BONES)) {
    let at = points[Number(root)]!;
    lengths.forEach((length, j) => {
      const bend = [0.75, 1.65, 2.35][j]! * (1 - open);
      at = new Vector3(0, Math.cos(bend), Math.sin(bend))
        .multiplyScalar(length * ADULT_LENGTH)
        .add(at);
      points[Number(root) + 1 + j] = at;
    });
  }
  let at = points[1]!;
  (
    [
      [0.35, 0.25, 0.9],
      [0.1, 0.5, 0.85],
      [-0.2, 0.85, 0.5],
    ] as const
  ).forEach((way, j) => {
    const length = [0.19, 0.17, 0.13][j]! * ADULT_LENGTH;
    at = new Vector3(...way).normalize().multiplyScalar(length).add(at);
    points[2 + j] = at;
  });
  return points;
}

/** The palm up and the fingers away from the viewer. */
export const UPTURNED = new Quaternion().setFromUnitVectors(
  new Vector3(0, 0, 1),
  new Vector3(0, 1, 0),
);

/** The pose of that hand as it is, without anyone having had to find it. */
export const exactly = (
  local: readonly Vector3[],
  turn: Quaternion,
  position: Vector3,
): HandPose => ({
  right: true,
  scale: 1,
  palm: { position: position.clone(), turn: turn.clone() },
  points: local.map((p) => p.clone().applyQuaternion(turn).add(position)),
  local: local.map((p) => p.clone()),
  miss: 0,
  unsure: 0,
});

/** The middle of the four knuckles, which is where the palm is said to be. */
export const knucklesOf = (points: readonly Vector3[]) =>
  points[5]!.clone().add(points[9]!).add(points[13]!).add(points[17]!).multiplyScalar(0.25);

/** Numbers that look like chance and are the same every time. */
export function chance(seed = 7) {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return () => Math.sqrt(-2 * Math.log(next() + 1e-9)) * Math.cos(2 * Math.PI * next());
}

/** By how much the tracker is off: pixels in the picture, millimetres in its shape. */
type Noise = { pixels?: number; depth?: number; normal?: () => number };

/** What the tracker says of a hand that stands there: pixels, and a shape it takes to be straight ahead. */
export function seen(
  local: readonly Vector3[],
  turn: Quaternion,
  place: Vector3,
  { pixels = 0, depth = 0, normal = () => 0 }: Noise = {},
): SeenHand {
  const placed = local.map((p) => p.clone().applyQuaternion(turn).add(place));
  const points = new Float32Array(2 * JOINTS);
  const shape = new Float32Array(3 * JOINTS);
  const ahead = new Quaternion().setFromUnitVectors(
    place.clone().normalize(),
    new Vector3(0, 0, -1),
  );
  const mean = placed.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(JOINTS);
  placed.forEach((p, i) => {
    const [x, y] = toPicture(p, LENS);
    points.set([x + normal() * pixels, y + normal() * pixels], 2 * i);
    const own = p.clone().sub(mean).applyQuaternion(ahead).toArray();
    shape.set(
      own.map((v) => (v + normal() * depth) / 1000),
      3 * i,
    );
  });
  return { points, shape, right: true, score: 1 };
}
