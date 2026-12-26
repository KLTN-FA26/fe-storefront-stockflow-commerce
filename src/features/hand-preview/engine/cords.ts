import { Box3, type BufferAttribute, type BufferGeometry, type Object3D, Vector3 } from "three";

import { meshesOf } from "./own-space";

import type { Cords } from "./things";

/** The cords of a paper bag: they stand up by themselves on an empty one, and are drawn tight by the weight of one that hangs. */

const CORD = /handle/;
/** Round the mouth so much of a cord is taken for its legs, millimetres. */
const MOUTH = 6;
/** A cord whose points stray further than this from the line it is taken to follow is of another kind, millimetres. */
const ASTRAY = 15;

/**
 * The two ways a hand has them. `over` is half the width they take there, `aside` how far from the bag's middle each cord
 * lies, `inside` how much of either half of the loop is out of sight in the closed hand.
 */
const OVER_FINGERS = { over: 37, aside: 3.5, inside: 0 } as const;
const IN_FIST = { over: 7, aside: 3.5, inside: 58 } as const;
/** How round the cord bends, millimetres along it. */
const BEND = 9;

/** The cord as it stands on an empty bag: its legs' free length and its arch, as the model has them. */
function restOf({ mouth, loop, apart }: Cords) {
  const half = apart / 2;
  const top = mouth + loop;
  const spring = top - 1.14 * half;
  const leg = spring - mouth;
  const arch = Math.PI * half * 1.075;
  return { half, top, spring, leg, arch, long: 2 * leg + arch };
}

/** The empty cord's middle line, `s` mm along it from the left leg at the mouth; it lies this deep. */
function restLine(cords: Cords, z: number) {
  const { half, spring, top, leg, arch, long } = restOf(cords);
  return (s: number, into: Vector3) => {
    if (s < leg) return into.set(-half, cords.mouth + s, z);
    if (s > leg + arch) return into.set(half, cords.mouth + long - s, z);
    const a = Math.PI * (1 - (s - leg) / arch);
    return into.set(half * Math.cos(a), spring + (top - spring) * Math.sin(a) ** 0.94, z);
  };
}

/** How far along the empty cord a point over the mouth lies. */
function alongRest(cords: Cords, { x, y }: Vector3): number {
  const { half, spring, top, leg, arch, long } = restOf(cords);
  if (y < spring) return x < 0 ? y - cords.mouth : long - (y - cords.mouth);
  const a = Math.atan2(Math.max((y - spring) / (top - spring), 0), x / half);
  return leg + arch * (1 - a / Math.PI);
}

const pointsOf = (geometry: BufferGeometry) => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i),
  );
};

/** One cord where it leaves the bag: how far apart its legs are, how deep they lie, and how high it reaches. */
function legsOf(points: readonly Vector3[], mouth: number) {
  const [left, right] = [new Box3(), new Box3()];
  for (const p of points)
    if (Math.abs(p.y - mouth) < MOUTH) (p.x < 0 ? left : right).expandByPoint(p);
  if (left.isEmpty() || right.isEmpty()) return undefined;
  const [a, b] = [left, right].map((one) => one.getCenter(new Vector3())) as [Vector3, Vector3];
  const thick = (left.max.x - left.min.x) / 2;
  const top = points.reduce((most, { y }) => Math.max(most, y), mouth) - thick;
  return { apart: b.x - a.x, z: (a.z + b.z) / 2, top };
}

/**
 * The cords of a bag as its model has them; nothing for a thing without cords, or with handles of another kind than the
 * twisted loops that are bent here.
 */
export function findCords(model: Object3D, mouth: number): Cords | undefined {
  const all = meshesOf(model, CORD).map(({ geometry }) => pointsOf(geometry));
  const legs = all.map((points) => legsOf(points, mouth));
  const [one, other] = legs;
  if (legs.length !== 2 || !one || !other) return undefined;
  const cords = {
    mouth,
    loop: Math.max(one.top, other.top) - mouth,
    apart: (one.apart + other.apart) / 2,
    gusset: Math.abs(one.z - other.z),
  };
  if (restOf(cords).leg < 0) return undefined;
  const at = new Vector3();
  const follows = all.every((points, i) => {
    const line = restLine(cords, legs[i]!.z);
    return points.every((p) => p.y < mouth || p.distanceTo(line(alongRest(cords, p), at)) < ASTRAY);
  });
  return follows ? cords : undefined;
}

function heightOf(cords: Cords, { over, aside, inside }: typeof OVER_FINGERS | typeof IN_FIST) {
  const { half, long } = restOf(cords);
  const leg = long / 2 - over - inside;
  return Math.sqrt(Math.max(leg ** 2 - (half - over) ** 2 - (cords.gusset / 2 - aside) ** 2, 100));
}

/** How high over the mouth the tight cords are held: 0 over level fingers to 1 gathered in an upright fist. */
export function tightLoop(cords: Cords, gathered: number): number {
  const [wide, narrow] = [heightOf(cords, OVER_FINGERS), heightOf(cords, IN_FIST)];
  return wide + (narrow - wide) * gathered;
}

/**
 * Works out how the cords of a bag lie when they are drawn tight; answers the function that draws them so, gathered from 0
 * to 1, or lets them stand as they do on an empty bag.
 */
export function cordsOf(model: Object3D, cords: Cords): (gathered: number | undefined) => void {
  const all: ((gathered: number | undefined) => void)[] = [];
  for (const { geometry } of meshesOf(model, CORD)) all.push(cordOf(geometry, cords));
  let now: number | undefined;
  return (gathered) => {
    const small = now !== undefined && gathered !== undefined && Math.abs(gathered - now) < 0.004;
    if (small || gathered === now) return;
    all.forEach((one) => one(gathered));
    now = gathered;
  };
}

type Shape = { positions: Float32Array; normals: Float32Array };

function cordOf(geometry: BufferGeometry, cords: Cords) {
  const loose = {
    position: geometry.getAttribute("position") as BufferAttribute,
    normal: geometry.getAttribute("normal") as BufferAttribute,
  };
  const wide = tightOf(loose, cords, OVER_FINGERS);
  const narrow = tightOf(loose, cords, IN_FIST);
  const tight = { position: loose.position.clone(), normal: loose.normal.clone() };
  const blend = (into: BufferAttribute, a: Float32Array, b: Float32Array, share: number) => {
    const { array } = into;
    for (let i = 0; i < a.length; i++) array[i] = a[i]! + (b[i]! - a[i]!) * share;
    into.needsUpdate = true;
  };
  return (gathered: number | undefined) => {
    if (gathered !== undefined) {
      blend(tight.position, wide.positions, narrow.positions, gathered);
      blend(tight.normal, wide.normals, narrow.normals, gathered);
    }
    const { position, normal } = gathered === undefined ? loose : tight;
    geometry.setAttribute("position", position);
    geometry.setAttribute("normal", normal);
  };
}

/** Bends a cord of the empty bag into one that is drawn tight this way, keeping its length and its twist. */
function tightOf(
  { position, normal }: { position: BufferAttribute; normal: BufferAttribute },
  cords: Cords,
  way: typeof OVER_FINGERS | typeof IN_FIST,
): Shape {
  const { half, long } = restOf(cords);
  const high = cords.mouth + heightOf(cords, way);
  const flat = 2 * (way.over + way.inside);
  const side = (long - flat) / 2;
  const count = position.count;
  let [depth, near] = [0, 0];
  for (let i = 0; i < count; i++) {
    if (Math.abs(position.getY(i) - cords.mouth) > MOUTH) continue;
    depth += position.getZ(i);
    near++;
  }
  const z = depth / Math.max(near, 1);
  const aside = Math.sign(z) * way.aside;

  const rest = restLine(cords, z);
  /** The tight cord's, with sharp bends. */
  const corner = (s: number, into: Vector3) => {
    if (s < 0) return into.set(-half, cords.mouth + s, z);
    if (s > long) return into.set(half, cords.mouth + long - s, z);
    if (s > side && s < side + flat)
      return into.set(way.over * ((2 * (s - side)) / flat - 1), high, aside);
    const left = s <= side;
    const t = (left ? s : long - s) / side;
    const x = half - (half - way.over) * t;
    return into.set(left ? -x : x, cords.mouth + (high - cords.mouth) * t, z + (aside - z) * t);
  };
  const part = new Vector3();
  const tight = (s: number, into: Vector3) => {
    into.set(0, 0, 0);
    for (let k = -4; k <= 4; k++) into.add(corner(s + (k / 4) * BEND, part));
    return into.divideScalar(9);
  };
  const frame = (line: (s: number, into: Vector3) => Vector3, s: number) => {
    const along = line(s + 0.5, new Vector3())
      .sub(line(s - 0.5, new Vector3()))
      .normalize();
    const out = new Vector3(0, 0, 1).addScaledVector(along, -along.z).normalize();
    return { at: line(s, new Vector3()), along, out, up: out.clone().cross(along) };
  };

  const positions = new Float32Array(3 * count);
  const normals = new Float32Array(3 * count);
  const [p, n] = [new Vector3(), new Vector3()];
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    if (p.y >= cords.mouth - 2 * BEND) {
      const s = alongRest(cords, p);
      const [from, to] = [frame(rest, s), frame(tight, s)];
      const over = (v: Vector3) => {
        const [a, b, c] = [v.dot(from.along), v.dot(from.out), v.dot(from.up)];
        v.set(0, 0, 0).addScaledVector(to.along, a).addScaledVector(to.out, b);
        return v.addScaledVector(to.up, c);
      };
      over(p.sub(from.at)).add(to.at);
      over(n);
    }
    p.toArray(positions, 3 * i);
    n.toArray(normals, 3 * i);
  }
  return { positions, normals };
}
