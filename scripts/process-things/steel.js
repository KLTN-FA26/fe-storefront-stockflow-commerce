// What the truck's model has only roughly, made anew where it stands: its wheels and the rails along its side. The model
// comes from an image-to-3D service, and by day, from close by, its round and straight steel looks crumpled.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { SCALE, SHIFT } from "/src/components/storefront/home/journey/truck/measures.ts";

/** In metres, as in measures.ts, read off the model: the wheels' middles, and how far out their outer faces stand. */
export const WHEELS = { front: [-2.242, 0.4], rear: [1.54, 0.4] };
const TYRE = 0.4;
const FACE = 1.1;
/** The two rails on the side the lens sees, and the posts that carry them: from, to, and the height of the middle. */
const RAILS = { from: -1.584, to: 1.035, high: [0.68, 0.452], posts: [-1.12, 0.642], z: 1.135 };

/** The model without what is made anew, on the side the lens sees: the other one when it is `turned` round. */
export function cleared(geometry, turned) {
  const { position } = geometry.attributes;
  const at = (i) =>
    [position.getX(i), position.getY(i), position.getZ(i)].map(
      (each, k) => (each * SCALE + SHIFT[k]) * (turned && k === 2 ? -1 : 1),
    );
  const inWheel = ([x, y, z]) =>
    z > 0.55 && Object.values(WHEELS).some(([ax, ay]) => Math.hypot(x - ax, y - ay) < TYRE + 0.012);
  const onRail = ([x, y, z]) =>
    z > 0.95 && y > 0.38 && y < 0.755 && x > RAILS.from - 0.03 && x < RAILS.to + 0.02;
  const onPost = ([x, y, z]) =>
    z > 0.95 && y > 0.38 && y < 0.93 && RAILS.posts.some((post) => Math.abs(x - post) < 0.075);
  const index = [...geometry.index.array];
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = index.slice(i, i + 3);
    const points = corners.map(at);
    if (![inWheel, onRail, onPost].some((gone) => points.every(gone))) kept.push(...corners);
  }
  const rest = geometry.clone();
  rest.setIndex(kept);
  return rest;
}

/** Turned on a lathe about the axle: pairs of how far from it, and how far out. */
const turned = (points, material) => {
  const line = new THREE.CatmullRomCurve3(
    points.map(([r, out]) => new THREE.Vector3(r, out, 0)),
    false,
    "catmullrom",
    0.2,
  );
  const smooth = line
    .getPoints(points.length * 10)
    .map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(smooth, 192), material);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
};

const steel = new THREE.MeshStandardMaterial({
  color: 0xc3c7cb,
  roughness: 0.46,
  metalness: 0.35,
  side: THREE.DoubleSide,
});
const nut = new THREE.MeshStandardMaterial({ color: 0x8d9298, roughness: 0.4, metalness: 0.5 });
const hub = new THREE.MeshStandardMaterial({
  color: 0x33363a,
  roughness: 0.55,
  metalness: 0.3,
  side: THREE.DoubleSide,
});
const rubber = new THREE.MeshStandardMaterial({
  color: 0x35373a,
  roughness: 0.9,
  side: THREE.DoubleSide,
});
const hole = new THREE.MeshBasicMaterial({ color: 0x0a0a0b });

/** A wheel of a light truck: the disc of the front one comes out to the hub, that of the twin rear ones lies deep. */
function wheel(deep) {
  const all = new THREE.Group();
  all.add(
    turned(
      [
        [0.262, 0.03],
        [0.268, 0.082],
        [0.292, 0.104],
        [0.32, 0.114],
        [0.341, 0.1165],
        [0.344, 0.119],
        [0.349, 0.119],
        [0.352, 0.1155],
        [0.374, 0.107],
        [0.39, 0.09],
        [0.3985, 0.068],
        [0.4, 0.04],
        [0.4, -0.14],
      ],
      rubber,
    ),
  );
  // Its lip and what falls from it to the disc.
  const floor = deep ? -0.045 : 0.03;
  all.add(
    turned(
      [
        [0.271, 0.078],
        [0.27, 0.094],
        [0.264, 0.1],
        [0.257, 0.096],
        [0.251, 0.084],
        [0.244, floor + 0.03],
        [0.236, floor + 0.006],
        [0.226, floor],
      ],
      steel,
    ),
  );
  const top = deep ? floor + 0.012 : floor + 0.045;
  const slope = (r) => floor + ((0.226 - r) / 0.13) * (top - floor);
  all.add(
    turned(
      [
        [0.227, floor],
        [0.2, slope(0.2)],
        [0.15, slope(0.15)],
        [0.1, slope(0.1)],
        [0.06, slope(0.096)],
      ],
      steel,
    ),
  );
  const tilt = Math.atan2(top - floor, 0.13);
  const round = (count, r, make) => {
    for (let i = 0; i < count; i += 1) {
      const spoke = new THREE.Group();
      spoke.rotation.z = ((i + 0.5) / count) * Math.PI * 2;
      const holder = new THREE.Group();
      holder.position.set(r, 0, slope(r));
      holder.rotation.y = tilt;
      holder.add(...make());
      all.add(spoke.add(holder));
    }
  };
  round(8, 0.182, () => {
    const dark = new THREE.Mesh(new THREE.CircleGeometry(0.0225, 32), hole);
    dark.position.z = 0.0012;
    return [dark, new THREE.Mesh(new THREE.TorusGeometry(0.0232, 0.0028, 12, 40), steel)];
  });
  round(6, 0.116, () => {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0135, 0.02, 6), nut);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.01;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.034, 16), nut);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.z = 0.016;
    return [head, bolt];
  });
  const out = deep ? 0.075 : 0.112;
  all.add(
    turned(
      [
        [0.088, slope(0.088) - 0.004],
        [0.086, slope(0.088) + 0.018],
        [0.079, out - 0.022],
        [0.074, out - 0.006],
        [0.062, out],
        [0.03, out + 0.003],
        [0, out + 0.004],
      ],
      hub,
    ),
  );
  return all;
}

/** Wheels and rails, in the model's own place. */
export function steelwork() {
  const all = new THREE.Group();
  for (const [name, [x, y]] of Object.entries(WHEELS)) {
    const one = wheel(name === "rear");
    one.position.set(x, y, FACE - 0.119);
    all.add(one);
  }
  const alloy = new THREE.MeshStandardMaterial({
    color: 0xd4d8de,
    metalness: 0.45,
    roughness: 0.42,
  });
  const bar = (size, at) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 4, 0.009), alloy);
    mesh.position.set(...at);
    all.add(mesh);
  };
  const { from, to, high, posts, z } = RAILS;
  for (const y of high) bar([to - from, 0.078, 0.036], [(from + to) / 2, y, z]);
  for (const x of posts) bar([0.062, 0.53, 0.03], [x, 0.675, z - 0.033]);
  return all;
}
