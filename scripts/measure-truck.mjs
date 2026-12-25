/**
 * Reads the measures the page's scene has of the 3D truck (`journey/truck/measures.ts`) off `public/landing/3d/truck.glb`: where
 * its cargo box begins and ends, where its lamps and wheels sit. In metres, the truck 6.8 long and standing on the ground, its
 * middle over the origin. To be run again when the model changes; worked out in the page they held it up for a second.
 *
 *   node scripts/measure-truck.mjs
 */
import { readFileSync } from "node:fs";

import * as THREE from "three";

const LENGTH = 6.8;
const HEADLAMPS = 0.95;
const ROOF_LAMPS = 2.45;

const file = readFileSync("public/landing/3d/truck.glb");
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength));
const binary = file.subarray(28 + jsonLength);
const [primitive] = gltf.meshes[0].primitives;
const TYPES = { 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const read = (index, size) => {
  const { bufferView, componentType, count } = gltf.accessors[index];
  const { byteOffset = 0, byteLength, byteStride } = gltf.bufferViews[bufferView];
  const Type = TYPES[componentType];
  const all = new Type(
    Uint8Array.prototype.slice.call(binary, byteOffset, byteOffset + byteLength).buffer,
  );
  const step = byteStride ? byteStride / Type.BYTES_PER_ELEMENT : size;
  const most = componentType === 5122 ? 32_767 : 1;
  return Array.from(
    { length: count * size },
    (_, i) => all[Math.floor(i / size) * step + (i % size)] / most,
  );
};

const position = read(primitive.attributes.POSITION, 3);
const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
geometry.setIndex(read(primitive.indices, 1));
geometry.computeBoundingBox();
const { min, max } = geometry.boundingBox;
const scale = LENGTH / (max.x - min.x);
const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
mesh.scale.setScalar(scale);
mesh.position.set((-scale * (min.x + max.x)) / 2, -scale * min.y, (-scale * (min.z + max.z)) / 2);
mesh.updateMatrixWorld(true);

const raycaster = new THREE.Raycaster();
const cast = (from, towards) => {
  raycaster.set(new THREE.Vector3(...from), new THREE.Vector3(...towards));
  return raycaster.intersectObject(mesh)[0]?.point;
};
const round = (value) => Math.round(value * 1000) / 1000;
const place = (point) => point && point.toArray().map(round);

// The box is what is as high as the truck itself.
const tops = Array.from({ length: 161 }, (_, i) => {
  const x = -LENGTH / 2 + (LENGTH * i) / 160;
  return [x, cast([x, 50, 0], [0, -1, 0])?.y ?? 0];
});
const top = Math.max(...tops.map(([, y]) => y));
const inBox = tops.filter(([, y]) => y > top - 0.12).map(([x]) => x);
const [low, high] = [Math.min(...inBox), Math.max(...inBox)];
/** Which way it faces along x. */
const cab = LENGTH / 2 - high > low + LENGTH / 2 ? 1 : -1;
const middle = top * 0.72;
const sideAt = (x, y, side) => cast([x, y, side * 20], [0, 0, -side])?.z ?? 0;
const along = [0.2, 0.4, 0.6, 0.8].map((share) => low + (high - low) * share);
const right = Math.max(...along.map((x) => sideAt(x, middle, 1)));
const left = Math.min(...along.map((x) => sideAt(x, middle, -1)));
let bottom = middle;
while (sideAt((low + high) / 2, bottom, 1) >= right - 0.07) bottom -= 0.02;
bottom += 0.02;
const rear = cast([-cab * 20, middle, 0], [cab, 0, 0]).x;
const front = cast([cab * 20, top - 0.08, 0], [-cab, 0, 0]).x;
const width = right - left;

console.log({
  scale: round(scale),
  shift: [mesh.position.x, mesh.position.y, mesh.position.z].map(round),
  cab,
  box: Object.fromEntries(
    Object.entries({ front, rear, top, bottom, left, right }).map(([k, v]) => [k, round(v)]),
  ),
  headlamps: [1, -1].map((side) =>
    place(cast([cab * 20, HEADLAMPS, side * width * 0.37], [-cab, 0, 0])),
  ),
  roofLamps: [-0.3, 0, 0.3].map((share) =>
    place(cast([cab * 20, ROOF_LAMPS, share * width], [-cab, 0, 0])),
  ),
});
