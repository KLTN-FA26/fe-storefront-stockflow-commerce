import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { buildCupInstances, CUP_REST_TURN, type CupPaper } from "./cup";
import { MATERIALS } from "./palette";
import {
  cartonSkins,
  corrugatedEdge,
  filmNormal,
  kraftNormal,
  plankGrain,
  seeded,
  type CartonFace,
} from "./surfaces";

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
/** How high the one cup is held while its carton slides in under it. */
export const CUP_LIFT = 2.9;
/** Board thickness of the carton, and the bevel every edge of it gets. */
const WALL = 0.036;
const BEVEL = 0.028;
const TAPE_WIDTH = CARTON.side * 0.118;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const span = (value: number, from: number, to: number) => clamp01((value - from) / (to - from));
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
    layer * (CARTON.height + 0.012) + CARTON.height / 2,
    -Math.floor(inLayer / PALLET.columns) * pitch,
  );
}

/** The middle of the loaded pallet, for the camera and the light. */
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

export interface CargoState {
  lift: number;
  stack: number;
  box: number;
  lid: number;
  seal: number;
  label: number;
  pallet: number;
  film: number;
}

export interface Cargo {
  group: Group;
  /** Every material of the cargo, for the world to clip where a closed truck model swallows it. */
  materials: Material[];
  update(state: CargoState): void;
  /** Prints the cartons' stripe in another colour. */
  drawSkins(ink: string): void;
}

/**
 * Everything that ends up on the truck: the cups nesting into the first carton, that carton with its four flaps, its
 * tape and its label, the other cartons of the pallet, the plank pallet and the stretch film. One group, so the
 * loading moves it whole. A `.glb` carton or pallet replaces the meshes built here; the motion only sets transforms.
 *
 * Nothing here is a plain cube: every board edge is bevelled, every face is drawn board (see `surfaces.ts`), and no
 * two cartons of the pallet stand exactly square to each other.
 */
export function buildCargo(print: MeshPhysicalMaterial, paper: CupPaper, label: Texture): Cargo {
  const group = new Group();
  const skins = cartonSkins();
  const fibre = kraftNormal();
  const board = (face: CartonFace) =>
    new MeshStandardMaterial({
      map: skins.maps[face],
      roughnessMap: skins.gloss[face],
      roughness: 1,
      normalMap: fibre,
      normalScale: new Vector2(0.55, 0.55),
    });
  const faces = {
    side: board("side"),
    taped: board("taped"),
    top: board("top"),
    plain: board("plain"),
  };
  const edgeTexture = corrugatedEdge();
  edgeTexture.repeat.set(5, 1);
  const edgeAcross = edgeTexture.clone();
  edgeAcross.center.set(0.5, 0.5);
  edgeAcross.rotation = Math.PI / 2;
  const edge = new MeshStandardMaterial({ map: edgeTexture, roughness: 0.95 });
  const edgeTurned = new MeshStandardMaterial({ map: edgeAcross, roughness: 0.95 });
  const liner = new MeshStandardMaterial({
    color: MATERIALS.kraftLight,
    roughness: 0.96,
    normalMap: fibre,
    normalScale: new Vector2(0.5, 0.5),
  });
  const labelMaterial = new MeshStandardMaterial({ map: label, roughness: 0.42 });
  const tapeMaterial = new MeshPhysicalMaterial({
    color: MATERIALS.tapeGloss,
    roughness: 0.28,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    transparent: true,
    opacity: 0.94,
  });

  const { side, height } = CARTON;
  /** What stands on the pallet's deck: lifted with it when the pallet arrives. */
  const onDeck = new Group();
  group.add(onDeck);

  // The first carton: open at the top, four flaps on hinges. Six materials a panel, in the box's face order.
  const carton = new Group();
  const panel = (
    size: [number, number, number],
    at: [number, number, number],
    skin: Material[],
  ) => {
    const mesh = new Mesh(
      new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.min(BEVEL, WALL * 0.45)),
      skin,
    );
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    carton.add(mesh);
    return mesh;
  };
  panel([side, WALL, side], [0, WALL / 2, 0], [edge, edge, liner, faces.plain, edge, edge]);
  panel(
    [side, height, WALL],
    [0, height / 2, side / 2 - WALL / 2],
    [edge, edge, edge, edge, faces.side, liner],
  );
  panel(
    [side, height, WALL],
    [0, height / 2, -side / 2 + WALL / 2],
    [edge, edge, edge, edge, liner, faces.side],
  );
  panel(
    [WALL, height, side - WALL * 2],
    [side / 2 - WALL / 2, height / 2, 0],
    [faces.side, liner, edgeTurned, edge, edge, edge],
  );
  panel(
    [WALL, height, side - WALL * 2],
    [-side / 2 + WALL / 2, height / 2, 0],
    [liner, faces.side, edgeTurned, edge, edge, edge],
  );

  const flaps: { pivot: Group; axis: "x" | "z"; sign: number }[] = [];
  const flap = (axis: "x" | "z", sign: number) => {
    const pivot = new Group();
    const along = axis === "z";
    const mesh = new Mesh(
      new RoundedBoxGeometry(
        along ? side - 0.02 : side / 2 - 0.004,
        WALL,
        along ? side / 2 - 0.004 : side - 0.02,
        2,
        WALL * 0.45,
      ),
      [edge, edge, faces.plain, liner, edge, edge],
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The flap lies flat towards the middle when the pivot is at rest (closed).
    mesh.position.set(along ? 0 : (-sign * side) / 4, 0, along ? (-sign * side) / 4 : 0);
    // The two flaps along z close first and lie just under the other pair.
    pivot.position.set(
      along ? 0 : (sign * side) / 2,
      along ? height - WALL / 2 : height + WALL / 2,
      along ? (sign * side) / 2 : 0,
    );
    pivot.add(mesh);
    carton.add(pivot);
    flaps.push({ pivot, axis, sign });
  };
  flap("x", 1);
  flap("x", -1);
  flap("z", 1);
  flap("z", -1);

  // The tape: down the front, across the seam, down the back. Each piece grows from where the roll came from.
  const tapeTop = height + WALL + 0.004;
  const tapeEnd = height * 0.17;
  const strip = new Mesh(new BoxGeometry(TAPE_WIDTH, 0.005, side + 0.012), tapeMaterial);
  strip.geometry.translate(0, 0, -(side + 0.012) / 2);
  strip.position.set(0, tapeTop, side / 2 + 0.006);
  const tails = [1, -1].map((sign) => {
    const tail = new Mesh(new PlaneGeometry(TAPE_WIDTH, tapeEnd), tapeMaterial);
    tail.geometry.translate(0, -tapeEnd / 2, 0);
    tail.position.set(0, tapeTop, sign * (side / 2 + 0.005));
    if (sign < 0) tail.rotation.y = Math.PI;
    carton.add(tail);
    return tail;
  });
  carton.add(strip);

  const labelSize = { w: 0.92, h: 0.56 };
  const labelY = height * 0.47;
  const cartonLabel = new Mesh(new PlaneGeometry(labelSize.w, labelSize.h), labelMaterial);
  carton.add(cartonLabel);
  onDeck.add(carton);

  // The cups: all where the one cup is held, then each over its stack and down into it.
  const cups = buildCupInstances(print, paper, CUP_COUNT);
  onDeck.add(...cups);
  const stackSpread = 0.44;
  const cupTargets = Array.from({ length: CUP_COUNT }, (_, index) => {
    const stack = index % STACKS;
    const level = Math.floor(index / STACKS);
    return new Vector3(
      stack % 2 === 0 ? -stackSpread : stackSpread,
      WALL + 0.012 + level * 0.074,
      stack < 2 ? stackSpread : -stackSpread,
    );
  });

  // The rest of the pallet: sealed cartons, one draw call for the boxes and one for their labels.
  const others = CARTON_COUNT - 1;
  const boxes = new InstancedMesh(
    new RoundedBoxGeometry(side, height, side, 2, BEVEL),
    [faces.side, faces.side, faces.top, faces.plain, faces.taped, faces.taped],
    others,
  );
  boxes.castShadow = true;
  boxes.receiveShadow = true;
  const labels = new InstancedMesh(
    new PlaneGeometry(labelSize.w, labelSize.h),
    labelMaterial,
    others,
  );
  for (const mesh of [boxes, labels]) mesh.frustumCulled = false;
  onDeck.add(boxes, labels);
  // No two cartons were set down alike: each has its own small turn, offset and shade of board.
  const random = seeded(7);
  const tint = new Color();
  const quirks = Array.from({ length: others }, (_, index) => {
    const shade = 0.9 + random() * 0.14;
    boxes.setColorAt(index, tint.setRGB(shade, shade * (0.98 + random() * 0.03), shade * 0.97));
    return {
      turn: (random() - 0.5) * 0.045,
      dx: (random() - 0.5) * 0.03,
      dz: (random() - 0.5) * 0.03,
      lean: random() > 0.5 ? 1 : -1,
    };
  });

  // The stretch film round the finished stack: almost nothing but its highlights.
  const stackHeight = PALLET.layers * (height + 0.012);
  const film = new Mesh(
    new RoundedBoxGeometry(PALLET_SIZE.x + 0.05, stackHeight + 0.03, PALLET_SIZE.z + 0.05, 3, 0.09),
    new MeshPhysicalMaterial({
      color: "#eef4f6",
      transparent: true,
      opacity: 0.2,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      normalMap: filmNormal(),
      normalScale: new Vector2(0.7, 0.7),
      envMapIntensity: 2.2,
      depthWrite: false,
    }),
  );
  film.geometry.translate(0, (stackHeight + 0.03) / 2, 0);
  film.position.set(PALLET_CENTRE.x, 0, PALLET_CENTRE.z);
  film.renderOrder = 2;
  onDeck.add(film);

  // The pallet: deck boards on blocks on bottom boards, each plank with its own grain.
  const pallet = new Group();
  const woods = [3, 5, 9].map(
    (seed, index) =>
      new MeshStandardMaterial({
        map: plankGrain(seed),
        roughness: 0.86,
        color: new Color().setScalar(0.9 + index * 0.05),
      }),
  );
  let planks = 0;
  const plank = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.014), woods[planks % woods.length]);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ((planks * 37) % 7) * 0.0012 - 0.004;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pallet.add(mesh);
    planks += 1;
  };
  const deckX = PALLET_SIZE.x + 0.16;
  const deckZ = PALLET_SIZE.z + 0.16;
  const [bottomH, blockH, deckH] = [0.05, 0.19, 0.1];
  const boards = 9;
  const boardD = (deckZ / boards) * 0.84;
  for (let n = 0; n < boards; n += 1)
    plank(
      deckX,
      deckH,
      boardD,
      0,
      bottomH + blockH + deckH / 2,
      -deckZ / 2 + (n + 0.5) * (deckZ / boards),
    );
  for (const z of [-1, 0, 1]) {
    const at = (z * (deckZ - 0.56)) / 2;
    plank(deckX, bottomH, 0.56, 0, bottomH / 2, at);
    for (const x of [-1, 0, 1])
      plank(0.62, blockH, 0.56, (x * (deckX - 0.62)) / 2, bottomH + blockH / 2, at);
  }
  pallet.position.set(PALLET_CENTRE.x, 0, PALLET_CENTRE.z);
  group.add(pallet);

  const matrix = new Matrix4();
  const local = new Matrix4();
  const position = new Vector3();
  const one = new Vector3(1, 1, 1);
  const none = new Vector3(0, 0, 0);
  const spin = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const forward = new Vector3(0, 0, 1);
  const lean = new Quaternion();
  const turned = new Quaternion().setFromAxisAngle(up, CUP_REST_TURN);
  const labelAt = new Matrix4().makeTranslation(0, labelY - height / 2, side / 2 + 0.004);

  return {
    group,
    materials: [
      ...Object.values(faces),
      edge,
      edgeTurned,
      liner,
      labelMaterial,
      tapeMaterial,
      film.material,
      ...woods,
    ],
    drawSkins: (ink) => skins.draw(ink),
    update({ lift, stack, box, lid, seal, label: stuck, pallet: built, film: wrapped }) {
      group.visible = box > 0.001 || stack > 0.001;

      // The carton slides in along the floor, turning as it comes, and stops square under the held cup.
      carton.visible = box > 0.001;
      const arrived = easeOut(clamp01(box));
      // On the pallet: it hops up while the deck slides in under it, and comes down on the boards.
      const boarding = span(built, 0, 0.2);
      carton.position.set(
        (1 - arrived) * 7.5,
        Math.sin(Math.PI * boarding) * 0.4,
        (1 - arrived) * -2.4,
      );
      carton.rotation.y = (1 - arrived) * 0.55;
      onDeck.position.y = PALLET.board * easeInOut(boarding);

      // The inner pair folds first, the outer pair over it.
      for (const { pivot, axis, sign } of flaps) {
        const closed = axis === "z" ? span(lid, 0, 0.6) : span(lid, 0.38, 1);
        const open = (1 - easeInOut(closed)) * 1.95;
        if (axis === "x") pivot.rotation.z = -sign * open;
        else pivot.rotation.x = sign * open;
      }
      // The tape comes down the front, is pulled across the seam, and is pressed down the back.
      const [front, back] = tails;
      const down = easeOut(span(seal, 0, 0.16));
      const across = easeInOut(span(seal, 0.12, 0.88));
      const over = easeOut(span(seal, 0.86, 1));
      if (front && back) {
        front.visible = down > 0.001;
        front.scale.y = Math.max(down, 0.001);
        back.visible = over > 0.001;
        back.scale.y = Math.max(over, 0.001);
      }
      strip.visible = across > 0.001;
      strip.scale.z = Math.max(across, 0.001);
      // The label is slapped on: it comes at the face fast and stops dead.
      cartonLabel.visible = stuck > 0.001;
      const slap = easeIn(clamp01(stuck));
      cartonLabel.position.set(0, labelY, side / 2 + 0.004 + (1 - slap) * 0.5);
      cartonLabel.rotation.z = (1 - slap) * 0.2;
      cartonLabel.scale.setScalar(1 + (1 - slap) * 0.25);

      const heldAt = CUP_LIFT * easeInOut(clamp01(lift));
      const nesting = stack > 0.001 && lid < 0.995;
      for (const mesh of cups) mesh.visible = nesting;
      if (nesting) {
        for (let index = 0; index < CUP_COUNT; index += 1) {
          const t = staggered(stack, index, CUP_COUNT);
          const target = cupTargets[index]!;
          // Over its stack first, then down under its own weight: slow off the top, fast into the nest.
          const over = easeInOut(span(t, 0, 0.45));
          const fall = easeIn(span(t, 0.4, 1));
          const hover = Math.max(target.y + 1.5, 2.1);
          position.set(
            target.x * over,
            heldAt + (hover - heldAt) * over + (target.y - hover) * fall,
            target.z * over,
          );
          matrix.compose(position, turned, one);
          for (const mesh of cups) mesh.setMatrixAt(index, matrix);
        }
        for (const mesh of cups) mesh.instanceMatrix.needsUpdate = true;
      }

      const stacking = built > 0.001;
      boxes.visible = labels.visible = built > 0.18;
      pallet.visible = stacking;
      if (stacking) {
        pallet.position.x = PALLET_CENTRE.x + (1 - easeOut(boarding)) * 16;
        const rest = span(built, 0.18, 1);
        for (let index = 0; index < others; index += 1) {
          const t = staggered(rest, index, others);
          const quirk = quirks[index]!;
          const target = cell(index + 1);
          // Dropped from above the frame; the last tenth is the settle, a lean that dies out.
          const fall = easeIn(span(t, 0, 0.86));
          const settle = span(t, 0.86, 1);
          position.set(target.x + quirk.dx, target.y + (1 - fall) * 17, target.z + quirk.dz);
          spin.setFromAxisAngle(up, quirk.turn);
          if (settle > 0 && settle < 1) {
            lean.setFromAxisAngle(
              forward,
              quirk.lean * 0.03 * (1 - settle) * Math.sin(settle * Math.PI * 1.5),
            );
            spin.multiply(lean);
          }
          matrix.compose(position, spin, t > 0 ? one : none);
          boxes.setMatrixAt(index, matrix);
          labels.setMatrixAt(index, local.multiplyMatrices(matrix, labelAt));
        }
        boxes.instanceMatrix.needsUpdate = true;
        labels.instanceMatrix.needsUpdate = true;
      }
      film.visible = wrapped > 0.001;
      film.scale.y = Math.max(easeInOut(clamp01(wrapped)), 0.001);
    },
  };
}
