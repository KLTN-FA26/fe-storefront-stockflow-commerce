import * as THREE from "three";

/**
 * The lamps over the yard, placed where the dock's photograph has them. They were set for the truck standing somewhat
 * further back than its place: `yard` goes with the place it stands at, so it is lit the same in every window.
 */
export function yardLight(scene: THREE.Scene) {
  const yard = new THREE.Group();
  const spot = (
    [x, y, z]: readonly [number, number, number],
    towards: readonly [number, number, number],
    [colour, strength, reach, wide, soft, fall]: readonly number[],
  ) => {
    const lamp = new THREE.SpotLight(colour, strength, reach, wide, soft, fall);
    lamp.position.set(x, y, z);
    lamp.target.position.set(...towards);
    yard.add(lamp, lamp.target);
  };
  for (const x of [-7.5, 5.8]) spot([x, 6, -18], [x, 0, -12], [0xffb866, 220, 40, 0.9, 0.8, 1.4]);
  spot([-4, 9.5, -2], [-2, 2.4, -12.5], [0xffc489, 230, 45, THREE.MathUtils.degToRad(16), 1, 1.6]);
  const door = new THREE.PointLight(0xffc27a, 160, 30, 1.6);
  door.position.set(12, 2.5, -17);
  yard.add(door);

  const rim = new THREE.DirectionalLight(0xff9a6a, 0.9);
  rim.position.set(6, 4, -20);
  const sky = new THREE.DirectionalLight(0x86a6ff, 0.9);
  sky.position.set(-4, 10, -16);
  scene.add(yard, rim, sky, new THREE.HemisphereLight(0x8ea4c8, 0x3a3226, 0.1));
  // What the wet floor mirrors is lit by them as well.
  scene.traverse((object) => object instanceof THREE.Light && object.layers.enableAll());
  return yard;
}
