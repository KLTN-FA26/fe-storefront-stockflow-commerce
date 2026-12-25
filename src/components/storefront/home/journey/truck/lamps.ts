import * as THREE from "three";

import { AXLES, BOX_WIDTH, HEADLAMPS, LENGTH, NOSE, ROOF_LAMPS } from "./measures";
import { AMBER, MARKERS } from "./trim";

/**
 * Everything about light and shade that is painted, not reckoned: the halos of the truck's lamps, the pool its headlamps
 * throw on the yard and the dark it stands in.
 */
const GLOW = [
  [0, "rgba(255,255,255,1)"],
  [0.12, "rgba(255,255,255,.75)"],
  [0.35, "rgba(255,255,255,.18)"],
  [1, "rgba(255,255,255,0)"],
] as const;
const SHADE = [
  [0, "rgba(0,0,0,1)"],
  [0.55, "rgba(0,0,0,.55)"],
  [1, "rgba(0,0,0,0)"],
] as const;

function round(stops: readonly (readonly [number, string])[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Where a headlamp's glass looks: forward, and out to its own side as far as the cab's front is round there. */
const GLASS = { x: -0.93, z: 0.37 } as const;
/** How squarely it has to look at the lens to be seen lit, and to be seen as bright as it is. */
const TURNED = { least: 0.15, most: 0.6 } as const;

/** The halos of its lamps, and how bright the headlamps' are for whoever stands at `eye`, on the truck's own ground. */
export function halos() {
  const picture = round(GLOW);
  const materials = new Map<string, THREE.SpriteMaterial>();
  const group = new THREE.Group();
  const add = (
    [x, y, z]: readonly [number, number, number],
    colour: number,
    wide: number,
    strength: number,
    lamp = "",
  ) => {
    const key = `${colour} ${strength} ${lamp}`;
    const material =
      materials.get(key) ??
      new THREE.SpriteMaterial({
        map: picture,
        color: colour,
        transparent: true,
        opacity: strength,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    materials.set(key, material);
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(wide);
    sprite.renderOrder = 5;
    group.add(sprite);
    return material;
  };
  for (const { at, colour } of MARKERS) add(at, colour, 0.34, 0.9);
  for (const [x, y, z] of ROOF_LAMPS) add([x - 0.02, y, z], AMBER, 0.22, 0.8);
  // On the lamp's glass; a modest halo, so it reads as lit and the cab's front is not lost in a white ball.
  const lamps = HEADLAMPS.map(([x, y, z]) => {
    const side = Math.sign(z);
    const at = [x - 0.05, y, z + side * 0.02] as const;
    const rays = [
      [0xfff1d8, 1.15, 0.5],
      [0xffffff, 0.36, 0.9],
      [0xffffff, 0.16, 1],
    ] as const;
    return {
      place: new THREE.Vector3(x, y, z),
      looks: new THREE.Vector3(GLASS.x, 0, GLASS.z * side),
      rays: rays.map(([colour, wide, strength]) => ({
        material: add(at, colour, wide, strength, `lamp ${side}`),
        strength,
      })),
    };
  });
  const way = new THREE.Vector3();
  return {
    group,
    /** A lamp that looks past the lens is not seen: without this its halo would hang in the air beside the cab. */
    face(eye: THREE.Vector3) {
      for (const { place, looks, rays } of lamps) {
        const square = way.copy(eye).sub(place).normalize().dot(looks);
        const seen = THREE.MathUtils.smoothstep(square, TURNED.least, TURNED.most);
        for (const { material, strength } of rays) material.opacity = strength * seen;
      }
    },
  };
}

/** What lies flat on the yard under the truck: the dark it stands in, and the pool of its headlamps before it. */
export function onGround() {
  const shade = round(SHADE);
  const group = new THREE.Group();
  const lay = (
    [wide, deep]: readonly [number, number],
    [x, y, z]: readonly [number, number, number],
    look: THREE.MeshBasicMaterialParameters,
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(wide, deep),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...look }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.renderOrder = 1;
    group.add(mesh);
  };
  // Wide and faint, as the sky leaves it, then close under the body, then where the wheels touch.
  lay([LENGTH * 1.5, BOX_WIDTH * 2.6], [0, 0.004, 0.25], { map: shade, opacity: 0.5 });
  lay([LENGTH * 1.12, BOX_WIDTH * 1.55], [0, 0.005, 0], { map: shade, opacity: 0.95 });
  for (const x of [AXLES.front, AXLES.rear])
    for (const side of [1, -1])
      lay([1.4, 0.9], [x, 0.006, side * BOX_WIDTH * 0.42], { map: shade });
  lay([7, 3.2], [NOSE - 3.6, 0.01, 0], {
    map: round(GLOW),
    color: 0xffd9a8,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
  });
  return group;
}
