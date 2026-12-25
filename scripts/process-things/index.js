// What scripts/render-process-things.mjs runs in the browser: `take(name)` is a finished picture.
import * as THREE from "three";

import { carton, DEEP } from "./carton.js";
import { foot, lying } from "./sheets.js";
import { WHEELS } from "./steel.js";
import { boundsOf, boxOf, cutOf, dotOf, expose, joined, lookOf, shadeOnly } from "./studio.js";
import { truck } from "./truck.js";

const VIEWS = {
  carton: {
    make: carton,
    look: lookOf({
      width: 3000,
      height: 2500,
      fov: 20,
      far: 6.2,
      up: 1.75,
      aside: -1.5,
      at: [0, 0.5],
    }),
    light: { power: 5.8, softness: 0.42, soft: 0, reach: 1.7, key: [-0.62, 0.95, 0.75] },
    shade: { size: 8, opacity: 0.4, sides: 0.13, from: [0.74, 0.92] },
    cut: { corners: [-1, 1.32, 0.95, -0.16], front: DEEP / 2, wide: 1500, base: 0.891 },
    around: 0.22,
  },
  truck: {
    make: truck,
    look: lookOf({ width: 4600, height: 2300, fov: 26, far: 18, up: 2.3, aside: -7, at: [0, 1.5] }),
    light: { power: 4.3, softness: 0.4, soft: 1, reach: 5.2, key: [-5, 9, 8] },
    shade: { size: 40, opacity: 0.9, sides: 0.05 },
    cut: { corners: [-4, 3.35, 4.1, -0.3], front: 1.06, wide: 2000, base: 0.918 },
    around: 0,
  },
};

async function pictureOf(name) {
  const { make, look, light, shade, cut, around } = VIEWS[name];
  const take = async (frames, only) => {
    const scene = new THREE.Scene();
    const things = await make(scene);
    things.traverse((each) => {
      if (each.isMesh)
        Object.assign(each, { castShadow: !each.material.transparent, receiveShadow: true });
    });
    scene.add(things, new THREE.AmbientLight(0xfff2e0, around));
    if (only) shadeOnly(things, scene, shade.size, shade.opacity);
    expose(scene, look, { ...light, frames });
    return cutOf(look, cut.corners, cut.front, cut.wide);
  };
  return joined(await take(420), await take(320, true), cut.base, shade);
}

/** The truck from the side through a long lens, driving to the left, and where its wheels are on that picture. */
const SIDE = { wide: 2400, rim: 96, face: 1.08 };
let side;
async function sideOf() {
  const look = lookOf({
    width: 3600,
    height: 1700,
    fov: 9,
    far: 50,
    up: 1.5,
    aside: 0,
    at: [0, 1.5],
  });
  const scene = new THREE.Scene();
  const things = await truck(scene, false);
  things.traverse((each) => {
    if (each.isMesh) Object.assign(each, { castShadow: true, receiveShadow: true });
  });
  scene.add(things);
  scene.environmentIntensity = 0.45;
  const light = { power: 3.85, softness: 0.5, soft: 1, reach: 5.2, key: [-6, 9, 7] };
  expose(scene, look, { ...light, frames: 420 });
  const box = boundsOf(look);
  const picture = boxOf(box, SIDE.wide);
  const k = SIDE.wide / (box[2] - box[0]);
  const wheels = Object.fromEntries(
    Object.entries(WHEELS).map(([name, place]) => {
      const [x, y] = dotOf(look, ...place, SIDE.face);
      return [name, [(x - box[0]) * k, (y - box[1]) * k]];
    }),
  );
  return { picture, wheels };
}
const rim = async (name) => {
  const { picture, wheels } = await (side ??= sideOf());
  const [r, [x, y]] = [SIDE.rim, wheels[name]];
  const disc = new OffscreenCanvas(2 * r, 2 * r);
  const ctx = disc.getContext("2d");
  ctx.arc(r, r, r, 0, 7);
  ctx.clip();
  ctx.drawImage(picture, r - x, r - y);
  return disc;
};

const MAKERS = {
  carton: () => pictureOf("carton"),
  truck: () => pictureOf("truck"),
  "truck-side": async () => {
    const { picture, wheels } = await (side ??= sideOf());
    window.places = wheels;
    return picture;
  },
  "truck-rim-front": () => rim("front"),
  "truck-rim-rear": () => rim("rear"),
  foot: () => foot(false),
  "foot-round": () => foot(true),
  sheet: lying,
};
window.take = async (name) => {
  const picture = await MAKERS[name]();
  const file = await picture.convertToBlob({ type: "image/webp", quality: 0.86 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const places = JSON.stringify(window.places ?? "");
  window.places = undefined;
  return { text: btoa(text), size: `${picture.width} × ${picture.height} ${places}` };
};
window.ready = true;
