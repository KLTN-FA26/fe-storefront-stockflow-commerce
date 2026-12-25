import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { mountLivery } from "/src/components/storefront/home/journey/truck/livery.ts";
import { SCALE, SHIFT } from "/src/components/storefront/home/journey/truck/measures.ts";
import { paintOf } from "/src/components/storefront/home/journey/truck/paint.ts";
import { paintOf as turnedPaintOf } from "/src/components/storefront/home/journey/truck/paint.ts?turned";
import { trimOf } from "/src/components/storefront/home/journey/truck/trim.ts";

import { cleared, steelwork } from "./steel.js";
import { gl } from "./studio.js";

/** The dark that fills the chassis at the dock is seen from the side here: less of it, and not quite black. */
function liftDark({ attributes: { position, color } }) {
  for (let i = 0; i < position.count; i += 1) {
    if (color.getX(i) > 0.01) continue;
    color.setXYZ(i, 0.008, 0.0086, 0.0103);
    if (position.getY(i) < 0.4) position.setY(i, position.getX(i) < -1.7 ? 0.61 : 0.55);
  }
}

/** The landing's own truck by day: as the film sees it, driving to the left, or `turned` round. */
export async function truck(scene, turned = true) {
  await document.fonts.load("700 190px Plex", "StockFlow");
  const gltf = await new GLTFLoader().loadAsync("/landing/3d/truck.glb");
  const model = gltf.scene.getObjectByProperty("isMesh", true);
  const logo = await createImageBitmap(await (await fetch(window.brand.logo)).blob());
  const livery = mountLivery({ logo, wordmark: window.brand.wordmark, fontFamily: "Plex" }, 16);
  // The bar in the shop's own ink; the visitor's is laid over it on the page.
  livery.paint("#6b1526");
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.75, 0.76, 0.78);
  const card = (width, height, light, ...at) => {
    const color = new THREE.Color(light, light, light * 0.97);
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...at);
    mesh.lookAt(0, 1, 0);
    room.add(mesh);
  };
  card(16, 7, 4.5, -3, 11, 7);
  card(7, 7, 2.4, -13, 5, 5);
  card(40, 40, 0.18, 0, -6, 0);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.35;
  const paint = (turned ? turnedPaintOf : paintOf)(model.material, livery.texture, 16);
  // Three tells programs apart by how they are changed, and both are changed by the same words.
  paint.customProgramCacheKey = () => `turned ${turned}`;
  // Turned round, the lens sees its other side: that one is made anew instead.
  const near = new THREE.Group().add(steelwork());
  const shell = new THREE.Mesh(cleared(model.geometry, turned), paint);
  shell.scale.setScalar(SCALE);
  shell.position.set(...SHIFT);
  const trim = trimOf();
  liftDark(trim.geometry);
  const all = new THREE.Group().add(shell, trim, near);
  if (turned) {
    trim.scale.z = -1;
    near.scale.z = -1;
    all.rotation.y = Math.PI;
  }
  return all;
}
