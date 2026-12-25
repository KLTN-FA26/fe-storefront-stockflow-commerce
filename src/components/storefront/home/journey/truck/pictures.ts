import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { fetchPicture } from "../film";

/** What the dock's photograph throws on every side of the truck, worked out once (three's PMREMGenerator). */
const DOCK_LIGHT = "/landing/3d/dock-light.webp";
/** Of the yard's photograph only where it shines is read: this many dots across are plenty. */
const YARD_WIDTH = 1024;

const picture = async (src: string, options: ImageBitmapOptions) => {
  const texture = new THREE.Texture(await fetchPicture(src, options));
  return Object.assign(texture, { flipY: false, needsUpdate: true });
};

/** Everything the truck is made of that has to be fetched; it stands without the logo, not without the rest. */
export async function fetchTruck(files: { model: string; yard: string; logo: string }) {
  const [gltf, light, yard, logo] = await Promise.all([
    new GLTFLoader().loadAsync(files.model),
    picture(DOCK_LIGHT, { imageOrientation: "flipY" }),
    picture(files.yard, { resizeWidth: YARD_WIDTH, resizeQuality: "medium" }),
    fetchPicture(files.logo).catch(() => null),
  ]);
  const model = gltf.scene.getObjectByProperty("isMesh", true) as THREE.Mesh | undefined;
  if (!model) throw new Error("The truck's model holds no mesh");
  light.colorSpace = THREE.SRGBColorSpace;
  light.mapping = THREE.CubeUVReflectionMapping;
  light.generateMipmaps = false;
  light.minFilter = THREE.LinearFilter;
  return { model, light, yard, logo };
}
