import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { BOX, BOX_HEIGHT, BOX_LENGTH, BOX_MIDDLE, BOX_WIDTH, NOSE } from "./measures";

/**
 * What the model lacks: the aluminium edges of the cargo box, the rivets along its foot, the caps of its marker lamps and
 * the dark under its body. All of it is one mesh, coloured by its corners, so it is drawn at one go.
 */
const ALUMINIUM = new THREE.Color(0xd4d8de);
const DULL = new THREE.Color(0xc4c9cf);
const DARK = new THREE.Color(0x0b0b0c);
export const AMBER = 0xffa21a;
const RED = 0xff2a12;

/** The marker lamps of the box: where, and in which colour. Two rows of them, and one at each upper corner. */
export const MARKERS = [BOX.right, BOX.left].flatMap((z) => {
  const out = Math.sign(z);
  return [
    ...[0.94, 0.5, 0.06].map((share) => ({
      at: [BOX.front + BOX_LENGTH * share, BOX.bottom + 0.05, z + out * 0.05] as const,
      colour: AMBER,
    })),
    { at: [BOX.rear - 0.06, BOX.top - 0.12, z + out * 0.045] as const, colour: RED },
    { at: [BOX.front + 0.05, BOX.top - 0.12, z + out * 0.045] as const, colour: AMBER },
  ];
});

const RAIL = 0.075;

export function trimOf() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (
    geometry: THREE.BufferGeometry,
    [x, y, z]: readonly [number, number, number],
    colour: THREE.Color,
  ) => {
    geometry.translate(x, y, z);
    const count = geometry.getAttribute("position").count;
    const colours = Array.from({ length: count }, () => colour.toArray()).flat();
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    parts.push(geometry);
  };
  const box = (
    size: readonly [number, number, number],
    at: readonly [number, number, number],
    colour = ALUMINIUM,
  ) => add(new THREE.BoxGeometry(...size), at, colour);

  const edge = BOX.top - RAIL * 0.3;
  for (const x of [BOX.front, BOX.rear]) {
    for (const z of [BOX.right, BOX.left])
      box([RAIL, BOX_HEIGHT + 0.02, RAIL], [x, BOX_MIDDLE.y, z]);
    box([RAIL, RAIL, BOX_WIDTH], [x, edge, 0]);
  }
  for (const z of [BOX.right, BOX.left]) {
    box([BOX_LENGTH + RAIL, RAIL, RAIL], [BOX_MIDDLE.x, edge, z]);
    box(
      [BOX_LENGTH + RAIL, 0.16, 0.06],
      [BOX_MIDDLE.x, BOX.bottom + 0.05, z + Math.sign(z) * 0.01],
    );
  }
  box([RAIL, 0.16, BOX_WIDTH], [BOX.rear + 0.01, BOX.bottom + 0.05, 0]);
  for (let x = BOX.front + 0.05; x < BOX.rear - 0.04; x += 0.16)
    for (const y of [0.09, 0.01])
      add(
        new THREE.SphereGeometry(0.008, 6, 3).scale(1, 1, 0.45),
        [x, BOX.bottom + y, BOX.right + 0.042],
        DULL,
      );
  for (const { at, colour } of MARKERS)
    box([0.08, 0.05, 0.03], at, new THREE.Color(colour).multiplyScalar(0.7));
  // The gaps of the chassis and of the arches.
  box(
    [BOX_LENGTH * 0.92, BOX.bottom - 0.32, BOX_WIDTH * 0.62],
    [BOX_MIDDLE.x, (BOX.bottom + 0.32) / 2, 0],
    DARK,
  );
  box([(BOX.front - NOSE) * 0.6, 0.45, BOX_WIDTH * 0.55], [(NOSE + BOX.front) / 2, 0.55, 0], DARK);

  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42 }),
  );
}
