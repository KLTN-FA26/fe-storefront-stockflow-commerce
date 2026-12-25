/**
 * Packs the 3D truck for the page: `public/landing/3d/truck.glb` out of the model as it came from its maker (one mesh, floats,
 * 32-bit indices; it is in the history of this repository).
 *
 *   node scripts/pack-truck.mjs <the model as it came.glb> [the packed one.glb]
 *
 * What is dropped is what no lens can see: triangles hidden inside the body from every side, and detail finer than a pixel
 * of the film, first of all in the chassis. What is left is stored as whole numbers (KHR_mesh_quantization), which three reads
 * without a decoder. The model fits into -1…1, so its numbers are its own coordinates and its node needs no transform: the
 * scene's shader and its measuring rays (`journey/truck-scene.ts`) read the places they always read. Pictures, material and
 * names are passed on untouched. It stays one mesh, under the 65,536 corners a 16-bit index can name.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

import { seenTriangles } from "./seen-triangles.mjs";

// The encoder of the same library comes with three's types; three itself only carries the other half.
const near = createRequire(createRequire(import.meta.url).resolve("@types/three/package.json"));
const { MeshoptEncoder } = await import(pathToFileURL(near.resolve("meshoptimizer")).href);
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);

/**
 * The most a surface may move, in shares of the truck's length: a pixel of the film as it stands at the dock. The camera
 * passes it closer than that, so no more than this. What lies in the dark under the box may move twice as far.
 */
const FINE = 0.0006;
const CHASSIS = 0.0012;
/** Places are rounded to half a millimetre of the truck, points of its picture to an eighth of a dot: that zips shorter. */
const STEP = 4;
/** What a corner's normal and its place on the picture weigh against its place in space. */
const WEIGHTS = [0.4, 0.4, 0.4, 1.2, 1.2];
/** Under this height the model is chassis, tanks and wheels (its own coordinates, -0.41…0.41). */
const CHASSIS_TOP = -0.2;
/** The wheels and the cab's front stay fine: their round edges stand in full light. */
const CAB_END = -0.5;
const REAR_WHEELS = [0.28, 0.56];

const [from, to = "public/landing/3d/truck.glb"] = process.argv.slice(2);
const file = readFileSync(from);
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength));
const binary = file.subarray(28 + jsonLength);
const bytesOf = ({ byteOffset = 0, byteLength }) =>
  Uint8Array.prototype.slice.call(binary, byteOffset, byteOffset + byteLength);
const read = (index, Type) =>
  new Type(bytesOf(gltf.bufferViews[gltf.accessors[index].bufferView]).buffer);

const [primitive] = gltf.meshes[0].primitives;
const position = read(primitive.attributes.POSITION, Float32Array);
const normal = read(primitive.attributes.NORMAL, Float32Array);
const uv = read(primitive.attributes.TEXCOORD_0, Float32Array);
const all = read(primitive.indices, Uint32Array);
if (position.some((value) => Math.abs(value) > 1)) throw new Error("The model is larger than -1…1");

/**
 * The model came with one corner astray: the middle of the grille lies far back at the foot of the box, and the six triangles
 * around it make a hole of the cab's front. It goes back to the middle of the corners it was drawn between, on the model and
 * on its picture.
 */
const ASTRAY = 0;
const ring = new Set();
all.forEach((_, i) => {
  const first = i - (i % 3);
  if (all.subarray(first, first + 3).includes(ASTRAY)) ring.add(all[i]);
});
ring.delete(ASTRAY);
for (const [values, size] of [
  [position, 3],
  [normal, 3],
  [uv, 2],
])
  for (let c = 0; c < size; c += 1) {
    const around = [...ring].map((corner) => values[corner * size + c]);
    values[ASTRAY * size + c] = around.reduce((sum, value) => sum + value, 0) / around.length;
  }
console.log(`as it came: ${position.length / 3} corners, ${all.length / 3} triangles`);

// Seen, or beside one that is seen: a triangle smaller than the sheet's pixels may be missed.
const seen = seenTriangles(position, all);
const spot = (corner) => position.subarray(corner * 3, corner * 3 + 3).join();
const touched = new Set();
all.forEach((corner, i) => seen[Math.floor(i / 3)] && touched.add(spot(corner)));
const kept = all.filter((_, i) => {
  const first = i - (i % 3);
  return [0, 1, 2].some((c) => touched.has(spot(all[first + c])));
});
console.log(`seen from somewhere: ${kept.length / 3} triangles`);

const attributes = new Float32Array((position.length / 3) * 5);
for (let i = 0; i < position.length / 3; i += 1) {
  attributes.set(normal.subarray(i * 3, i * 3 + 3), i * 5);
  attributes.set(uv.subarray(i * 2, i * 2 + 2), i * 5 + 3);
}
const simplify = (indices, error, locked = null) =>
  MeshoptSimplifier.simplifyWithAttributes(
    ...[indices, position, 3, attributes, 5, WEIGHTS, locked, 0, error, []],
  )[0];
const body = Uint8Array.from({ length: position.length / 3 }, (_, i) => {
  const [x, y] = position.subarray(i * 3, i * 3 + 2);
  return Number(y > CHASSIS_TOP || x < CAB_END || (x > REAR_WHEELS[0] && x < REAR_WHEELS[1]));
});
const lean = simplify(simplify(kept, CHASSIS, body), FINE);
console.log(`after leaving out what is finer than a pixel: ${lean.length / 3} triangles`);

// Corners in the order they are used in, triangles beside their neighbours: quicker to draw and shorter once zipped.
const [order, count] = MeshoptEncoder.reorderMesh(lean, true, true);
if (count > 65_535) throw new Error(`${count} corners: more than a 16-bit index can name`);
const whole = (value, most) => Math.round((value * most) / STEP) * STEP;
const places = new Int16Array(count * 4);
const normals = new Int8Array(count * 4);
const uvs = new Uint16Array(count * 2);
order.forEach((target, corner) => {
  if (target === 0xffffffff) return;
  for (let c = 0; c < 3; c += 1) {
    places[target * 4 + c] = whole(position[corner * 3 + c], 32_767);
    normals[target * 4 + c] = Math.round(normal[corner * 3 + c] * 127);
  }
  for (let c = 0; c < 2; c += 1) uvs[target * 2 + c] = whole(uv[corner * 2 + c], 65_535);
});

const chunks = [];
const views = [];
let length = 0;
const add = (array, view = {}) => {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4);
  views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...view });
  chunks.push(bytes, padding);
  length += bytes.length + padding.length;
  return views.length - 1;
};
const bound = (pick) =>
  [0, 1, 2].map((c) =>
    pick(
      (a, b) => (a < b ? a : b),
      (a, b) => (a > b ? a : b),
    )(c),
  );
const extreme = (better) => (c) => {
  let best = places[c];
  for (let i = 1; i < count; i += 1) best = better(best, places[i * 4 + c]);
  return best;
};
const vertex = { target: 34_962 };
gltf.accessors = [
  {
    bufferView: add(places, { ...vertex, byteStride: 8 }),
    componentType: 5122,
    normalized: true,
    count,
    type: "VEC3",
    min: bound((less) => extreme(less)),
    max: bound((_, more) => extreme(more)),
  },
  {
    bufferView: add(normals, { ...vertex, byteStride: 4 }),
    componentType: 5120,
    normalized: true,
    count,
    type: "VEC3",
  },
  {
    bufferView: add(uvs, { ...vertex, byteStride: 4 }),
    componentType: 5123,
    normalized: true,
    count,
    type: "VEC2",
  },
  {
    bufferView: add(new Uint16Array(lean), { target: 34_963 }),
    componentType: 5123,
    count: lean.length,
    type: "SCALAR",
  },
];
primitive.attributes = { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 };
primitive.indices = 3;
for (const image of gltf.images)
  image.bufferView = add(bytesOf(gltf.bufferViews[image.bufferView]));
gltf.bufferViews = views;
gltf.buffers = [{ byteLength: length }];
for (const list of ["extensionsUsed", "extensionsRequired"])
  gltf[list] = [...new Set([...(gltf[list] ?? []), "KHR_mesh_quantization"])];

const text = Buffer.from(JSON.stringify(gltf));
const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
const head = (...numbers) => Buffer.from(new Uint32Array(numbers).buffer);
const out = Buffer.concat([
  ...[head(0x46546c67, 2, 28 + json.length + length), head(json.length, 0x4e4f534a), json],
  ...[head(length, 0x004e4942), ...chunks],
]);
writeFileSync(to, out);
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;
console.log(
  `${to}: ${count} corners, ${kb(out.length)}, ${kb(gzipSync(out).length)} zipped (was ${kb(file.length)}, ${kb(gzipSync(file).length)})`,
);
