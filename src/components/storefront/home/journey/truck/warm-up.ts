import * as THREE from "three";

import { MIRRORED } from "./wet-floor";

/** Drawn alone, once, on this layer. */
const ALONE = 2;

type Thing = THREE.Mesh | THREE.Sprite;

/** One thing of every kind the scene draws: another material, picture, shape or sheet makes another kind. */
function kinds(scene: THREE.Scene): Thing[] {
  const found = new Map<string, Thing>();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
    const { type, blending, map } = object.material as THREE.MeshStandardMaterial;
    const shape = object instanceof THREE.Sprite ? "" : object.geometry.uuid;
    const kind = [type, blending, map?.uuid, shape, object.layers.mask].join();
    if (!found.has(kind)) found.set(kind, object);
  });
  return [...found.values()];
}

const picturesOf = ({ material }: Thing) =>
  Object.values(material as object).filter((value) => value instanceof THREE.Texture);

/**
 * Hands the browser everything the scene draws with, one piece in each moment it gives: a shader, a picture or a shape
 * that is used for the first time holds the page up, and all of them at once hold it up for a fifth of a second.
 */
export async function warmUp(
  {
    renderer,
    scene,
    camera,
    mirror,
  }: {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.Camera;
    /** The sheet the mirrored things are drawn on: there a material is another shader than in the picture. */
    mirror: THREE.WebGLRenderTarget;
  },
  pictures: readonly THREE.Texture[],
  /** The next moment; it throws when nobody waits for the scene any more. */
  moment: () => Promise<void>,
) {
  const things = kinds(scene);
  const on = (thing: Thing) =>
    renderer.setRenderTarget(thing.layers.isEnabled(MIRRORED) ? mirror : null);
  for (const thing of things) {
    await moment();
    on(thing);
    renderer.compile(thing, camera, scene);
  }
  const programs = () => (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
  while (!programs().every((program) => program.isReady())) await moment();
  for (const picture of new Set([...pictures, ...things.flatMap(picturesOf)])) {
    await moment();
    renderer.initTexture(picture);
  }
  const { mask } = camera.layers;
  for (const thing of things) {
    await moment();
    on(thing);
    thing.layers.enable(ALONE);
    camera.layers.set(ALONE);
    renderer.render(scene, camera);
    thing.layers.disable(ALONE);
    camera.layers.mask = mask;
  }
  renderer.setRenderTarget(null);
}
