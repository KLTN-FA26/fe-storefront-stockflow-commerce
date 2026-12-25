import * as THREE from "three";

import { halos, onGround } from "./lamps";
import { SCALE, SHIFT } from "./measures";
import { paintOf, regions } from "./paint";
import { trimOf } from "./trim";
import { MIRRORED, sunk } from "./wet-floor";

/** How it is turned: three-quarter front, the cab toward the left of the frame. */
const TURN = THREE.MathUtils.degToRad(23);

/** The truck on its patch of yard, painted, trimmed and lit, and the same upside down for the wet concrete. */
export function assemble(
  { geometry, material }: THREE.Mesh,
  livery: THREE.Texture,
  /** How finely a picture seen at a slant may be read. */
  sharp: number,
) {
  const paint = paintOf(material as THREE.MeshStandardMaterial, livery, sharp);
  const shell = new THREE.Mesh(geometry, paint);
  shell.scale.setScalar(SCALE);
  shell.position.set(...SHIFT);
  const body = new THREE.Group();
  const lamps = halos();
  body.add(shell, trimOf(), lamps.group);
  const truck = new THREE.Group();
  truck.rotation.y = TURN;
  truck.add(body, onGround());

  const mirrored = body.clone(true);
  mirrored.scale.y = -1;
  mirrored.rotation.copy(truck.rotation);
  mirrored.traverse((object) => {
    object.layers.set(MIRRORED);
    if (object instanceof THREE.Mesh)
      object.material =
        object.material === paint
          ? sunk(paint, (shader) => regions(shader, livery))
          : sunk(object.material as THREE.Material);
    if (object instanceof THREE.Sprite) object.scale.multiplyScalar(1.2);
  });
  return {
    truck,
    mirrored,
    lamps,
    /** The way it faces, over the ground. */
    forward: new THREE.Vector3(-1, 0, 0).applyQuaternion(truck.quaternion),
    pictures: [paint.map, paint.normalMap, paint.roughnessMap].filter((each) => each !== null),
  };
}

/** Gives back the memory of everything that is drawn in a scene. */
export function clearAway(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
    object.geometry.dispose();
    for (const value of Object.values(object.material as object))
      if (value instanceof THREE.Texture) value.dispose();
    (object.material as THREE.Material).dispose();
  });
}
