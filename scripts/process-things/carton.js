import * as THREE from "three";

import { cloud, runOf } from "./numbers.js";

const textureOf = async (path) => {
  const file = await (await fetch(path)).blob();
  const texture = new THREE.Texture(await createImageBitmap(file, { imageOrientation: "flipY" }));
  const wrap = THREE.RepeatWrapping;
  const colorSpace = THREE.SRGBColorSpace;
  return Object.assign(texture, {
    flipY: false,
    wrapS: wrap,
    wrapT: wrap,
    anisotropy: 16,
    colorSpace,
    needsUpdate: true,
  });
};

/** Every point of a surface moved by `move`; it may also say where on the paper the point lies. */
function shaped(geometry, move) {
  const { position, uv, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const at = new THREE.Vector3().fromBufferAttribute(position, i);
    const paper = move(at, new THREE.Vector3().fromBufferAttribute(normal, i));
    position.setXYZ(i, at.x, at.y, at.z);
    if (paper) uv.setXY(i, ...paper);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const bow = (q, size) => Math.max(0, 1 - ((2 * q) / size) ** 2);

const [W, H, D] = [1.34, 1, 0.92];
export const DEEP = D;
/** Its walls are pushed out a little by what is in it, and the creases are round. */
const walls = () =>
  shaped(new THREE.BoxGeometry(W, H - 0.012, D, 96, 72, 72), (at, normal) => {
    const [x, y, z] = at.toArray();
    const inner = new THREE.Vector3(W, H - 0.012, D).multiplyScalar(0.5).subScalar(0.014);
    const core = at.clone().clamp(inner.clone().negate(), inner);
    const off = at.clone().sub(core);
    if (off.toArray().filter((each) => Math.abs(each) > 1e-6).length > 1)
      at.copy(core).add(off.setLength(0.014));
    const uneven = (cloud(x * 2.3 + 20, y * 2.1 + z * 1.7 + 9) - 0.5) * 0.35 + 1;
    if (Math.abs(normal.x) > 0.5) {
      at.x += Math.sign(x) * 0.011 * bow(y, H) * bow(z, D) * uneven;
      return [z * 0.8 + 3.1, y];
    }
    if (Math.abs(normal.y) > 0.5) return [x * 0.8, z + 5.3];
    at.z += Math.sign(z) * 0.0143 * bow(x, W) * bow(y, H) * uneven;
    return [x * 0.8, y];
  });

/** The flutes inside the board show through as faint upright waves, and the paper has a tooth of its own. */
function boardOf() {
  const size = 1024;
  const face = new OffscreenCanvas(size, size);
  const ctx = face.getContext("2d");
  const dots = ctx.createImageData(size, size);
  const next = runOf(11);
  for (let i = 0; i < size * size; i += 1) {
    const [x, y] = [i % size, Math.floor(i / size)];
    const flutes = Math.sin((x / size) * Math.PI * 88) * 9 * (0.55 + 0.7 * cloud(x / 90, y / 160));
    const level = 128 + flutes + (cloud(x / 128, y / 128) - 0.5) * 44 + (next() - 0.5) * 16;
    dots.data.set([level, level, level, 255], i * 4);
  }
  ctx.putImageData(dots, 0, 0);
  const texture = new THREE.CanvasTexture(face);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 16;
  texture.repeat.set(1.25, 1);
  return texture;
}

/** A closed carton with tape over it and a blank label: what is lettered on it is laid over it on the page. */
export async function carton() {
  const set = new THREE.Group();
  const put = (geometry, material, ...at) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    set.add(mesh);
    return mesh;
  };
  const [map, white, bumpMap] = [
    await textureOf("/print/stock-kraft.webp"),
    await textureOf("/print/stock-white.webp"),
    boardOf(),
  ];
  const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.92, bumpMap, bumpScale: 1.1 });
  put(walls(), paper, 0, (H - 0.012) / 2, 0);
  // Two flaps meet over the middle; each springs up a hair towards its free edge.
  for (const s of [1, -1]) {
    const flap = shaped(new THREE.BoxGeometry(W - 0.012, 0.011, D / 2 - 0.004, 60, 1, 24), (at) => {
      const free = 0.5 - (s * at.z) / (D / 2);
      at.y += 0.009 * free * free + 0.003 * Math.sin(at.x * 4 + s) * free;
      return [at.x * 0.8 + 1.7 * s, at.z + 2.2 * s];
    });
    put(flap, paper, 0, H - 0.006, (s * D) / 4);
  }
  const film = { color: 0xa87c48, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.5 };
  const tape = new THREE.MeshPhysicalMaterial({
    ...film,
    transparent: true,
    opacity: 0.7,
    bumpMap,
    bumpScale: 0.5,
  });
  put(new THREE.PlaneGeometry(W - 0.02, 0.105, 80, 1), tape, 0, H + 0.0125, 0).rotation.x =
    -Math.PI / 2;
  // And down over the end that is seen.
  put(new THREE.PlaneGeometry(0.105, 0.17), tape, -W / 2 - 0.0075, H - 0.085, 0).rotation.y =
    -Math.PI / 2;
  // The label lies on the bowed wall, and its edge throws a thin shade.
  const label = (more, x, y, over) =>
    shaped(new THREE.PlaneGeometry(0.72 + more, 0.47 + more, 24, 16), (at) => {
      at.x += 0.21 + x;
      at.y += y - 0.175;
      at.z = D / 2 + 0.0143 * bow(at.x, W) * bow(at.y, H) + over;
      at.y += H / 2;
    });
  white.repeat.set(0.5, 0.35);
  put(
    label(0, 0, 0, 0.008),
    new THREE.MeshStandardMaterial({ map: white, roughness: 0.6 }),
    0,
    0,
    0,
  );
  const rim = new THREE.MeshBasicMaterial({ color: 0x2a1a0c, transparent: true, opacity: 0.3 });
  put(label(0.007, 0.0015, -0.002, 0.005), rim, 0, 0, 0);
  return set;
}
