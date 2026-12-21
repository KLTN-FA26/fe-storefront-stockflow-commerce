import {
  BoxGeometry,
  DoubleSide,
  EdgesGeometry,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Texture,
} from "three";

import { buildCupInstances, CUP_REST_TURN } from "./cup";
import { MATERIALS } from "./palette";

/** The carton (model M3): a square footprint that takes four stacks of nested cups. One unit is the cup's height. */
export const CARTON = { side: 1.9, height: 1.62, gap: 0.04 } as const;
/** The pallet (model M5) carries 4 x 3 cartons, 3 high (script, beat 4). */
export const PALLET = { columns: 4, rows: 3, layers: 3, board: 0.34 } as const;
const STACKS = 4;
const CUPS_PER_STACK = 8;
export const CUP_COUNT = STACKS * CUPS_PER_STACK;
export const CARTON_COUNT = PALLET.columns * PALLET.rows * PALLET.layers;
/** Each copy starts this share of the motion after the one before it (script: 0,02). */
const STAGGER = 0.02;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Progress of copy `index` of `count` when the whole motion is at `progress`. */
const staggered = (progress: number, index: number, count: number) =>
  clamp01((progress - index * STAGGER) / (1 - (count - 1) * STAGGER));

const pitch = CARTON.side + CARTON.gap;
/** Where carton `index` stands on the pallet; index 0 is the carton the cups went into, at the origin. */
function cell(index: number): Vector3 {
  const perLayer = PALLET.columns * PALLET.rows;
  const layer = Math.floor(index / perLayer);
  const inLayer = index % perLayer;
  return new Vector3(
    (inLayer % PALLET.columns) * pitch,
    layer * (CARTON.height + 0.01) + CARTON.height / 2,
    -Math.floor(inLayer / PALLET.columns) * pitch,
  );
}

/** The middle of the loaded pallet, for the camera and the shadow. */
export const PALLET_CENTRE = new Vector3(
  ((PALLET.columns - 1) * pitch) / 2,
  (PALLET.layers * CARTON.height) / 2,
  (-(PALLET.rows - 1) * pitch) / 2,
);
export const PALLET_SIZE = new Vector3(
  PALLET.columns * pitch,
  PALLET.layers * CARTON.height,
  PALLET.rows * pitch,
);

export interface Cargo {
  group: Group;
  update(state: { stack: number; box: number; lid: number; pallet: number }): void;
}

/**
 * Everything that ends up on the truck: the cups stacking into the first carton, that carton with its four flaps and
 * its label, the other cartons of the pallet and the pallet board. One group, so the loading moves it whole. A `.glb`
 * carton or pallet replaces the meshes built here; the motion only sets transforms.
 */
export function buildCargo(print: MeshStandardMaterial, label: Texture): Cargo {
  const group = new Group();
  const board = new MeshStandardMaterial({
    color: MATERIALS.kraft,
    roughness: 0.9,
    side: DoubleSide,
  });
  const edges = new LineBasicMaterial({ color: MATERIALS.kraftDark });
  const labelMaterial = new MeshBasicMaterial({ map: label, toneMapped: false });

  // The first carton: open at the top, four flaps on hinges, tape across the closed lid, a label on its front.
  const carton = new Group();
  const { side, height } = CARTON;
  const wall = 0.03;
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), board);
    mesh.position.set(x, y, z);
    carton.add(mesh);
    const outline = new LineSegments(new EdgesGeometry(mesh.geometry), edges);
    outline.position.copy(mesh.position);
    carton.add(outline);
  };
  panel(side, wall, side, 0, wall / 2, 0);
  panel(side, height, wall, 0, height / 2, side / 2 - wall / 2);
  panel(side, height, wall, 0, height / 2, -side / 2 + wall / 2);
  panel(wall, height, side, side / 2 - wall / 2, height / 2, 0);
  panel(wall, height, side, -side / 2 + wall / 2, height / 2, 0);

  const flaps: { pivot: Group; axis: "x" | "z"; sign: number }[] = [];
  const flap = (axis: "x" | "z", sign: number) => {
    const pivot = new Group();
    const along = axis === "z";
    const mesh = new Mesh(
      new BoxGeometry(along ? side : side / 2, wall, along ? side / 2 : side),
      board,
    );
    // The flap lies flat towards the middle when the pivot is at rest (closed).
    mesh.position.set(along ? 0 : (-sign * side) / 4, 0, along ? (-sign * side) / 4 : 0);
    // The two flaps along z close first and lie just under the other pair.
    pivot.position.set(
      along ? 0 : (sign * side) / 2,
      along ? height - wall : height,
      along ? (sign * side) / 2 : 0,
    );
    pivot.add(mesh, new LineSegments(new EdgesGeometry(mesh.geometry), edges));
    pivot.children[1]?.position.copy(mesh.position);
    carton.add(pivot);
    flaps.push({ pivot, axis, sign });
  };
  flap("x", 1);
  flap("x", -1);
  flap("z", 1);
  flap("z", -1);

  const tape = new Mesh(
    new BoxGeometry(side * 1.001, 0.006, 0.22),
    new MeshStandardMaterial({ color: MATERIALS.tape, roughness: 0.4, transparent: true }),
  );
  tape.position.y = height + wall / 2 + 0.004;
  carton.add(tape);

  const labelSize = { w: 0.92, h: 0.56 };
  const cartonLabel = new Mesh(new PlaneGeometry(labelSize.w, labelSize.h), labelMaterial);
  cartonLabel.position.set(0, height * 0.52, side / 2 + 0.004);
  carton.add(cartonLabel);
  group.add(carton);

  // The cups: all standing where the one cup stood, then each to its place in one of four stacks.
  const cups = buildCupInstances(print, CUP_COUNT);
  group.add(cups.body, cups.well);
  const stackSpread = 0.44;
  const cupTargets = Array.from({ length: CUP_COUNT }, (_, index) => {
    const stack = index % STACKS;
    const level = Math.floor(index / STACKS);
    return new Vector3(
      stack % 2 === 0 ? -stackSpread : stackSpread,
      0.045 + level * 0.074,
      stack < 2 ? stackSpread : -stackSpread,
    );
  });

  // The rest of the pallet: plain cartons with the same label, one draw call each for boxes and labels.
  const others = CARTON_COUNT - 1;
  const boxes = new InstancedMesh(new BoxGeometry(side, height, side), board, others);
  const labels = new InstancedMesh(
    new PlaneGeometry(labelSize.w, labelSize.h),
    labelMaterial,
    others,
  );
  const seams = new InstancedMesh(
    new BoxGeometry(side * 1.001, 0.006, 0.22),
    tape.material,
    others,
  );
  for (const mesh of [boxes, labels, seams]) mesh.frustumCulled = false;
  group.add(boxes, labels, seams);

  // The pallet board: a deck on three runners.
  const pallet = new Group();
  const wood = new MeshStandardMaterial({ color: MATERIALS.wood, roughness: 0.9 });
  const deckSize = new Vector3(PALLET_SIZE.x + 0.1, 0.1, PALLET_SIZE.z + 0.1);
  const deck = new Mesh(new BoxGeometry(deckSize.x, deckSize.y, deckSize.z), wood);
  deck.position.y = -deckSize.y / 2;
  pallet.add(deck);
  for (const z of [-1, 0, 1]) {
    const runner = new Mesh(new BoxGeometry(deckSize.x, PALLET.board - deckSize.y, 0.5), wood);
    runner.position.set(
      0,
      -deckSize.y - (PALLET.board - deckSize.y) / 2,
      (z * (deckSize.z - 0.5)) / 2,
    );
    pallet.add(runner);
  }
  pallet.position.set(PALLET_CENTRE.x, 0, PALLET_CENTRE.z);
  group.add(pallet);

  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const upright = new Quaternion();
  const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), CUP_REST_TURN);
  const origin = new Vector3(0, CARTON.height / 2, 0);

  return {
    group,
    update({ stack, box, lid, pallet: built }) {
      group.visible = box > 0.001 || stack > 0.001;

      // The carton rises round the cup; its flaps stand open until the lid closes.
      carton.visible = box > 0.001;
      const rise = easeOut(clamp01(box));
      carton.scale.set(0.86 + 0.14 * rise, Math.max(rise, 0.001), 0.86 + 0.14 * rise);
      for (const { pivot, axis, sign } of flaps) {
        const open = (1 - easeInOut(clamp01(lid))) * 1.95;
        if (axis === "x") pivot.rotation.z = -sign * open;
        else pivot.rotation.x = sign * open;
      }
      tape.visible = lid > 0.98;
      const sealed = lid > 0.995;

      cups.body.visible = cups.well.visible = stack > 0.001 && !sealed;
      if (cups.body.visible) {
        for (let index = 0; index < CUP_COUNT; index += 1) {
          const t = easeInOut(staggered(stack, index, CUP_COUNT));
          const target = cupTargets[index]!;
          position.set(target.x * t, target.y * t + Math.sin(Math.PI * t) * 0.55, target.z * t);
          matrix.compose(position, turned, scale.setScalar(1));
          cups.body.setMatrixAt(index, matrix);
          cups.well.setMatrixAt(index, matrix);
        }
        cups.body.instanceMatrix.needsUpdate = true;
        cups.well.instanceMatrix.needsUpdate = true;
      }

      const stacking = built > 0.001;
      boxes.visible = labels.visible = seams.visible = stacking;
      pallet.visible = stacking;
      if (stacking) {
        const grow = easeOut(clamp01(built * 3));
        pallet.scale.set(grow, 1, grow);
        for (let index = 0; index < others; index += 1) {
          const t = staggered(built, index, others);
          const eased = easeOut(t);
          const target = cell(index + 1);
          position.lerpVectors(origin, target, eased);
          position.y += Math.sin(Math.PI * eased) * 0.8;
          const size = Math.min(1, t * 6);
          matrix.compose(position, upright, scale.setScalar(size));
          boxes.setMatrixAt(index, matrix);
          position.y += (CARTON.height / 2 + 0.004) * size;
          seams.setMatrixAt(index, matrix.compose(position, upright, scale));
          position.y -= (CARTON.height / 2 + 0.004) * size + CARTON.height * 0.02 * size;
          position.z += (side / 2 + 0.004) * size;
          labels.setMatrixAt(index, matrix.compose(position, upright, scale));
        }
        boxes.instanceMatrix.needsUpdate = true;
        labels.instanceMatrix.needsUpdate = true;
        seams.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
