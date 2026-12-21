import {
  AdditiveBlending,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { BRAND } from "@/constants/brand";

import { MATERIALS } from "./palette";
import {
  drawTruckLivery,
  numberPlate,
  paintedTexture,
  shutterSlats,
  tyreTread,
  waybillSticker,
  type TruckBrand,
} from "./surfaces";

/**
 * The light box truck (model M6). Its origin is the middle of the rear opening at the level its wheels stand on: the
 * cargo box runs towards -x, the cab is beyond it, so the truck drives towards -x. `deck` is the height of the box's
 * floor above the wheels' ground - the dock is built to that height, so the pallet rolls straight in.
 */
export const TRUCK = { deck: 1.7, length: 12.4, width: 6.5, height: 5.9, cab: 4.3 } as const;
/** The script's illustrative plate and waybill number (KICH-BAN-LANDING.md, beat 5). */
export const PLATE = "00X-000.00";
export const WAYBILL = "SFC-HAN-261204-007-7";

export interface TruckLamps {
  /** Headlights, with their beams and the marker lights. */
  head: number;
  /** Tail lights: 0 off, 0,35 running, 1 braking. */
  tail: number;
  /** The white reversing lamps. */
  reverse: number;
  /** The lamp inside the cargo box. */
  cabin: number;
}

export interface Truck {
  group: Group;
  /** 0 rolled up, 1 down and shut. */
  setDoor(closed: number): void;
  /** Turns the wheels for a truck that has rolled `distance` units. */
  roll(distance: number): void;
  setLamps(lamps: TruckLamps): void;
  /** Paints the stripe on the box in another colour. */
  drawLivery(ink: string): void;
  /** True for a model with no opening at the rear: the world then hides the cargo as it crosses the rear face. */
  sealed: boolean;
}

/** A soft round glow, white in the middle: the halo of every lamp. */
function glowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.25, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

/** A beam's falloff: bright at the lamp, gone at the far end. */
function beamTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.3)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 128);
  }
  return new CanvasTexture(canvas);
}

interface LampRig {
  set(lamps: TruckLamps): void;
}

/**
 * The lamps as light: halos, the two beams, the pool they throw ahead, the red wash behind and the lamp inside the
 * box. Placed from four points, so the built truck and a supplied model share it.
 */
function lampRig(
  group: Group,
  at: { head: Vector3[]; tail: Vector3[]; cabin: Vector3 | null },
  size: number,
): LampRig {
  const glow = glowTexture();
  const halo = (colour: string, position: Vector3, scale: number) => {
    const sprite = new Sprite(
      new SpriteMaterial({
        map: glow,
        color: colour,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    );
    sprite.position.copy(position);
    sprite.userData.size = scale * size;
    group.add(sprite);
    return sprite;
  };
  const heads = at.head.map((position) => halo(MATERIALS.lampWarm, position, 2.6));
  const tails = at.tail.map((position) => halo(MATERIALS.lampRed, position, 2.1));
  const beamMap = beamTexture();
  const beams = at.head.map((position) => {
    const length = 18 * size;
    const cone = new Mesh(
      new ConeGeometry(2.6 * size, length, 28, 1, true),
      new MeshBasicMaterial({
        map: beamMap,
        color: MATERIALS.lampWarm,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
    );
    // The cone's tip at the lamp, opening towards -x and dipping to the road.
    cone.geometry.translate(0, -length / 2, 0);
    cone.rotation.z = -Math.PI / 2 - 0.07;
    cone.position.copy(position);
    group.add(cone);
    return cone;
  });
  const front = at.head[0]!.clone().lerp(at.head[1] ?? at.head[0]!, 0.5);
  const spot = new SpotLight(MATERIALS.lampWarm, 0, 70 * size, 0.5, 0.9, 1.1);
  spot.position.copy(front);
  spot.target.position.set(front.x - 20 * size, 0, 0);
  const rear = at.tail[0]!.clone().lerp(at.tail[1] ?? at.tail[0]!, 0.5);
  const wash = new PointLight(MATERIALS.lampRed, 0, 14 * size, 1.4);
  wash.position.set(rear.x + 0.8 * size, rear.y, 0);
  group.add(spot, spot.target, wash);
  let lamp: PointLight | null = null;
  if (at.cabin) {
    lamp = new PointLight(MATERIALS.lampWarm, 0, 18 * size, 1.3);
    lamp.position.copy(at.cabin);
    group.add(lamp);
  }
  return {
    set({ head, tail, reverse, cabin }) {
      for (const sprite of heads) {
        sprite.visible = head > 0.01;
        sprite.scale.setScalar((sprite.userData.size as number) * (0.5 + 0.5 * head));
        sprite.material.opacity = head * 0.9;
      }
      for (const sprite of tails) {
        const power = Math.max(tail, reverse * 0.5);
        sprite.visible = power > 0.01;
        sprite.scale.setScalar((sprite.userData.size as number) * (0.45 + 0.55 * power));
        sprite.material.opacity = power * 0.85;
        sprite.material.color.set(reverse > tail ? "#ffd9c8" : MATERIALS.lampRed);
      }
      for (const cone of beams) {
        cone.visible = head > 0.01;
        cone.material.opacity = head * 0.11;
      }
      spot.intensity = head * 60 * size;
      wash.intensity = (tail * 22 + reverse * 8) * size;
      if (lamp) lamp.intensity = cabin * 26 * size;
    },
  };
}

/**
 * The truck built in code, shown until `truck.glb` is supplied: a cab-over light truck with a dry box. Every panel is
 * bevelled; paint, glass, rubber, bare metal and lamp lenses are separate materials so each answers the light its own
 * way. The box is hollow and lit inside, and its door rolls up, so the pallet is seen going in.
 */
export function buildTruck(): Truck {
  const group = new Group();
  const { deck, length, width, height, cab } = TRUCK;
  const paint = new MeshPhysicalMaterial({
    color: MATERIALS.truckPaint,
    roughness: 0.36,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  });
  const dark = new MeshStandardMaterial({ color: MATERIALS.truckDark, roughness: 0.62 });
  const trim = new MeshStandardMaterial({
    color: MATERIALS.truckTrim,
    roughness: 0.3,
    metalness: 0.9,
  });
  const glass = new MeshPhysicalMaterial({
    color: MATERIALS.glass,
    roughness: 0.05,
    metalness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.2,
    side: DoubleSide,
  });
  const rubber = new MeshStandardMaterial({
    color: MATERIALS.rubber,
    roughness: 0.88,
    bumpMap: tyreTread(),
    bumpScale: 2.4,
  });
  rubber.bumpMap?.repeat.set(30, 1);
  const hub = new MeshStandardMaterial({ color: MATERIALS.hub, roughness: 0.28, metalness: 0.9 });
  const liner = new MeshStandardMaterial({ color: MATERIALS.plywood, roughness: 0.8 });
  const lens = (colour: string) =>
    new MeshStandardMaterial({
      color: colour,
      emissive: colour,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
  const headLens = lens(MATERIALS.lampWarm);
  const tailLens = lens(MATERIALS.lampRed);
  const reverseLens = lens("#ffffff");
  const amberLens = lens(MATERIALS.lampAmber);

  const box = (
    material: Material,
    size: [number, number, number],
    at: [number, number, number],
    bevel = 0.06,
    parent: Object3D = group,
  ) => {
    const mesh = new Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 2, bevel), material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // The cargo box: floor, roof, walls; hollow, so the load is seen inside. The rear stays open for the door.
  const skin = 0.12;
  box(liner, [length, 0.22, width - 0.1], [-length / 2, deck - 0.11, 0], 0.03);
  box(paint, [length + 0.08, 0.14, width + 0.04], [-length / 2, deck + height + 0.07, 0]);
  for (const side of [1, -1]) {
    box(
      paint,
      [length, height, skin],
      [-length / 2, deck + height / 2, side * (width / 2 - skin / 2)],
      0.05,
    );
    // Bare aluminium: the rails the panels sit in, and the posts of the rear frame.
    box(
      trim,
      [length + 0.06, 0.24, 0.1],
      [-length / 2, deck + 0.04, side * (width / 2 + 0.012)],
      0.04,
    );
    box(
      trim,
      [length + 0.06, 0.16, 0.1],
      [-length / 2, deck + height + 0.02, side * (width / 2 + 0.012)],
      0.04,
    );
    box(
      trim,
      [0.3, height + 0.2, 0.3],
      [-0.13, deck + height / 2, side * (width / 2 - 0.13)],
      0.05,
    );
    box(
      trim,
      [0.2, height, 0.16],
      [-length + 0.08, deck + height / 2, side * (width / 2 - 0.02)],
      0.05,
    );
    // Amber reflectors along the sill.
    for (const x of [-2.2, -6.2, -10.2])
      box(amberLens, [0.5, 0.12, 0.04], [x, deck + 0.04, side * (width / 2 + 0.07)], 0.015);
  }
  box(paint, [skin, height, width - skin], [-length + skin / 2, deck + height / 2, 0], 0.05);
  box(trim, [0.3, 0.34, width], [-0.13, deck + height + 0.02, 0], 0.05);
  box(trim, [0.34, 0.16, width], [-0.15, deck - 0.03, 0], 0.04);

  // The roll-up door: one slat is one tile of the texture, so the slats keep their size as it comes down.
  const slats = shutterSlats();
  const doorHeight = height - 0.18;
  const doorWidth = width - 0.5;
  const slatCount = 18;
  for (const texture of [slats.map, slats.bump]) texture.wrapS = texture.wrapT = RepeatWrapping;
  const door = new Mesh(
    new PlaneGeometry(doorWidth, doorHeight),
    new MeshStandardMaterial({
      map: slats.map,
      bumpMap: slats.bump,
      bumpScale: 1.6,
      roughness: 0.42,
      metalness: 0.25,
      side: DoubleSide,
    }),
  );
  door.geometry.translate(0, -doorHeight / 2, 0);
  door.rotation.y = Math.PI / 2;
  door.position.set(-0.1, deck + height - 0.12, 0);
  door.castShadow = true;
  group.add(door);
  const doorBar = box(dark, [0.16, 0.2, doorWidth], [-0.1, 0, 0], 0.05);
  const doorGrip = box(trim, [0.1, 0.1, 0.9], [-0.02, 0, 0], 0.03);

  // The chassis under it all: two rails, the subframe, the rear underrun bar, the tank.
  for (const side of [1, -1]) {
    box(
      dark,
      [length + cab * 0.8, 0.36, 0.3],
      [-(length + cab * 0.8) / 2 - 0.3, deck - 0.44, side * 1.15],
    );
    box(trim, [3.6, 0.1, 0.08], [-7.1, 1.15, side * (width / 2 - 0.12)], 0.03);
    box(trim, [3.6, 0.1, 0.08], [-7.1, 0.78, side * (width / 2 - 0.12)], 0.03);
    box(dark, [0.12, 0.5, 0.1], [-0.25, 1.0, side * 1.6], 0.03);
    // Tail lamp clusters: brake, indicator, reverse.
    box(dark, [0.2, 0.46, 1.5], [-0.14, deck - 0.5, side * (width / 2 - 0.95)], 0.05);
    box(tailLens, [0.06, 0.32, 0.6], [-0.03, deck - 0.5, side * (width / 2 - 0.6)], 0.025);
    box(amberLens, [0.06, 0.32, 0.3], [-0.03, deck - 0.5, side * (width / 2 - 1.08)], 0.025);
    box(reverseLens, [0.06, 0.32, 0.26], [-0.03, deck - 0.5, side * (width / 2 - 1.4)], 0.025);
    // Mud flaps.
    box(dark, [0.05, 0.9, 1.5], [-1.65, 0.62, side * (width / 2 - 0.85)], 0.02);
  }
  box(dark, [length, 0.2, width * 0.9], [-length / 2, deck - 0.24, 0], 0.04);
  box(dark, [0.24, 0.3, width * 0.94], [-0.25, 0.74, 0], 0.08);
  const tank = new Mesh(new CylinderGeometry(0.5, 0.5, 2.2, 28), trim);
  tank.rotation.z = Math.PI / 2;
  tank.position.set(-9.4, 0.98, width / 2 - 0.9);
  tank.castShadow = true;
  group.add(tank);

  const plateTexture = numberPlate(PLATE);
  const plateMaterial = new MeshStandardMaterial({ map: plateTexture, roughness: 0.5 });
  const rearPlate = new Mesh(new PlaneGeometry(1.5, 0.5), plateMaterial);
  rearPlate.rotation.y = Math.PI / 2;
  rearPlate.position.set(-0.03, deck - 0.5, 0);
  group.add(rearPlate);
  box(dark, [0.08, 0.62, 1.66], [-0.09, deck - 0.5, 0], 0.03);

  // The cab: one bevelled extrusion of its side profile, so the windscreen rakes back and the roof rounds over.
  const cabBack = -length - 0.3;
  const cabFront = cabBack - cab;
  const cabBase = 0.95;
  const cabTop = cabBase + 4.85;
  const cabWidth = width * 0.94;
  const screenFoot = new Vector2(cabFront, cabBase + 2.3);
  const screenHead = new Vector2(cabFront + 0.75, cabTop - 0.4);
  const profile = new Shape();
  profile.moveTo(cabBack, cabBase);
  profile.lineTo(cabFront + 0.3, cabBase);
  profile.quadraticCurveTo(cabFront, cabBase, cabFront, cabBase + 0.3);
  profile.lineTo(screenFoot.x, screenFoot.y);
  profile.lineTo(screenHead.x, screenHead.y);
  profile.quadraticCurveTo(cabFront + 0.95, cabTop, cabFront + 1.4, cabTop);
  profile.lineTo(cabBack, cabTop);
  profile.closePath();
  const bevel = 0.12;
  const cabBody = new Mesh(
    new ExtrudeGeometry(profile, {
      depth: cabWidth - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 10,
    }),
    paint,
  );
  cabBody.geometry.translate(0, 0, -(cabWidth - bevel * 2) / 2);
  cabBody.castShadow = true;
  cabBody.receiveShadow = true;
  group.add(cabBody);
  // The air deflector on the roof, rising to the box.
  const fairing = new Shape();
  fairing.moveTo(cabFront + 1.5, cabTop);
  fairing.quadraticCurveTo(cabBack - 1.2, cabTop + 0.5, cabBack, deck + height - 0.5);
  fairing.lineTo(cabBack, cabTop);
  fairing.closePath();
  const deflector = new Mesh(
    new ExtrudeGeometry(fairing, {
      depth: cabWidth * 0.8,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
      curveSegments: 12,
    }),
    paint,
  );
  deflector.geometry.translate(0, 0, -(cabWidth * 0.8) / 2);
  deflector.castShadow = true;
  group.add(deflector);
  box(dark, [0.34, 3.6, cabWidth * 0.9], [cabBack + 0.14, cabBase + 2.2, 0], 0.05);

  // Glass: the raked windscreen in its rubber, and the side windows.
  const rake = new Vector2().subVectors(screenHead, screenFoot);
  const screenLength = rake.length();
  const outward = new Vector3(-rake.y, rake.x, 0).normalize();
  const screenAt = new Vector3(
    (screenFoot.x + screenHead.x) / 2,
    (screenFoot.y + screenHead.y) / 2,
    0,
  );
  const pane = (material: Material, w: number, h: number, off: number) => {
    const mesh = new Mesh(new PlaneGeometry(w, h), material);
    mesh.position.copy(screenAt).addScaledVector(outward, bevel + off);
    mesh.lookAt(mesh.position.clone().add(outward));
    group.add(mesh);
  };
  pane(dark, cabWidth * 0.93, screenLength * 0.98, 0.004);
  pane(glass, cabWidth * 0.87, screenLength * 0.84, 0.012);
  const windowShape = new Shape();
  windowShape.moveTo(cabFront + 0.55, cabBase + 2.45);
  windowShape.lineTo(cabBack - 1.0, cabBase + 2.45);
  windowShape.lineTo(cabBack - 1.0, cabTop - 0.5);
  windowShape.lineTo(cabFront + 1.3, cabTop - 0.5);
  windowShape.closePath();
  for (const side of [1, -1]) {
    const z = side * (cabWidth / 2 + 0.006);
    const sideWindow = new Mesh(new ShapeGeometry(windowShape), glass);
    sideWindow.position.z = z;
    group.add(sideWindow);
    // The door: its shut line, its handle, the step under it.
    box(dark, [0.035, 3.5, 0.02], [cabBack - 0.75, cabBase + 2.0, z], 0.008);
    box(dark, [0.035, 2.0, 0.02], [cabFront + 0.45, cabBase + 1.2, z], 0.008);
    box(trim, [0.42, 0.09, 0.06], [cabBack - 1.05, cabBase + 1.95, z + side * 0.02], 0.025);
    box(dark, [1.5, 0.14, 0.5], [cabFront + 1.6, cabBase - 0.2, side * (cabWidth / 2 - 0.2)], 0.05);
    // The mirror on its arm.
    box(
      dark,
      [0.09, 0.09, 0.75],
      [cabFront + 0.75, cabBase + 3.1, side * (cabWidth / 2 + 0.36)],
      0.03,
    );
    box(
      dark,
      [0.16, 1.05, 0.46],
      [cabFront + 0.72, cabBase + 2.95, side * (cabWidth / 2 + 0.8)],
      0.07,
    );
    const mirror = new Mesh(new PlaneGeometry(0.36, 0.9), glass);
    mirror.rotation.y = Math.PI / 2;
    mirror.position.set(cabFront + 0.81, cabBase + 2.95, side * (cabWidth / 2 + 0.8));
    group.add(mirror);
    // Headlight in its housing, and the fog lamp in the bumper.
    box(
      dark,
      [0.12, 0.66, 1.4],
      [cabFront - 0.02, cabBase + 1.0, side * (cabWidth / 2 - 0.95)],
      0.05,
    );
    box(
      headLens,
      [0.08, 0.42, 1.0],
      [cabFront - 0.07, cabBase + 1.0, side * (cabWidth / 2 - 0.95)],
      0.035,
    );
    box(
      amberLens,
      [0.08, 0.42, 0.22],
      [cabFront - 0.06, cabBase + 1.0, side * (cabWidth / 2 - 0.3)],
      0.03,
    );
    box(
      headLens,
      [0.06, 0.18, 0.42],
      [cabFront - 0.36, cabBase + 0.14, side * (cabWidth / 2 - 1.0)],
      0.03,
    );
  }
  // Grille, bumper, front plate, and the three marker lights over the windscreen.
  box(dark, [0.1, 1.0, cabWidth * 0.5], [cabFront - 0.01, cabBase + 1.05, 0], 0.04);
  for (const y of [0.75, 1.05, 1.35])
    box(trim, [0.06, 0.07, cabWidth * 0.46], [cabFront - 0.07, cabBase + y, 0], 0.02);
  box(trim, [0.06, 0.12, cabWidth * 0.8], [cabFront - 0.03, cabBase + 1.72, 0], 0.03);
  box(dark, [0.6, 0.66, cabWidth + 0.14], [cabFront - 0.06, cabBase + 0.16, 0], 0.16);
  const frontPlate = new Mesh(new PlaneGeometry(1.5, 0.5), plateMaterial);
  frontPlate.rotation.y = -Math.PI / 2;
  frontPlate.position.set(cabFront - 0.37, cabBase + 0.2, 0);
  group.add(frontPlate);
  for (const z of [-1.1, 0, 1.1])
    box(amberLens, [0.12, 0.09, 0.3], [cabFront + 1.25, cabTop + 0.03, z], 0.03);

  // Wheels: a lathed tyre with a shoulder and tread, a dished steel rim, six nuts. Twinned at the rear.
  const radius = 1.05;
  const tyre = new LatheGeometry(
    [
      new Vector2(0.6, -0.36),
      new Vector2(0.86, -0.38),
      new Vector2(0.99, -0.33),
      new Vector2(1.05, -0.22),
      new Vector2(1.05, 0.22),
      new Vector2(0.99, 0.33),
      new Vector2(0.86, 0.38),
      new Vector2(0.6, 0.36),
    ],
    44,
  );
  tyre.rotateX(Math.PI / 2);
  const rim = new LatheGeometry(
    [
      new Vector2(0, 0.14),
      new Vector2(0.2, 0.14),
      new Vector2(0.25, 0.26),
      new Vector2(0.48, 0.3),
      new Vector2(0.56, 0.37),
      new Vector2(0.62, 0.36),
    ],
    32,
  );
  rim.rotateX(Math.PI / 2);
  const nut = new CylinderGeometry(0.035, 0.035, 0.06, 8);
  nut.rotateX(Math.PI / 2);
  const wheels: Group[] = [];
  const wheel = (x: number, z: number, outward: number) => {
    const spinner = new Group();
    const tyreMesh = new Mesh(tyre, rubber);
    tyreMesh.castShadow = true;
    const rimMesh = new Mesh(rim, hub);
    rimMesh.scale.z = outward;
    spinner.add(tyreMesh, rimMesh);
    for (let n = 0; n < 6; n += 1) {
      const bolt = new Mesh(nut, trim);
      const angle = (n / 6) * Math.PI * 2;
      bolt.position.set(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, outward * 0.17);
      spinner.add(bolt);
    }
    spinner.position.set(x, radius, z);
    group.add(spinner);
    wheels.push(spinner);
  };
  const frontAxle = cabBack - cab * 0.52;
  const rearAxle = -3.4;
  for (const side of [1, -1]) {
    wheel(frontAxle, side * (cabWidth / 2 - 0.5), side);
    wheel(rearAxle, side * (width / 2 - 0.5), side);
    wheel(rearAxle, side * (width / 2 - 1.32), side);
    // Arches: a dark flare over the front wheel, a guard over the rear pair.
    for (const [x, z, w] of [
      [frontAxle, side * (cabWidth / 2 - 0.42), 0.95],
      [rearAxle, side * (width / 2 - 0.9), 1.75],
    ] as const) {
      const arch = new Mesh(
        new CylinderGeometry(radius + 0.24, radius + 0.24, w, 28, 1, true, -Math.PI / 2, Math.PI),
        new MeshStandardMaterial({ color: MATERIALS.truckDark, roughness: 0.6, side: DoubleSide }),
      );
      arch.rotation.x = Math.PI / 2;
      arch.position.set(x, radius, z);
      arch.castShadow = true;
      group.add(arch);
    }
  }

  // Both sides of the box: the storefront's logo and wordmark, and the stripe in the print colour. Each side has
  // its own drawing, because the far side's stripe is mirrored and its lettering must not be.
  const brand: TruckBrand = {
    logo: null,
    primary: BRAND.wordmark.primary,
    accent: BRAND.wordmark.accent,
    accentColour: "#1565c0",
  };
  let liveryInk = "";
  const liveries = [1, -1].map((side) => {
    const painted = paintedTexture(2048, 1024);
    const decal = new Mesh(
      new PlaneGeometry(length - 0.5, height - 0.5),
      new MeshPhysicalMaterial({
        map: painted.texture,
        transparent: true,
        roughness: 0.4,
        clearcoat: 0.8,
        clearcoatRoughness: 0.16,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    decal.position.set(-length / 2, deck + height / 2, side * (width / 2 + 0.004));
    if (side < 0) decal.rotation.y = Math.PI;
    group.add(decal);
    return { ...painted, rearAtLeft: side < 0 };
  });
  const paintLiveries = () => {
    if (!liveryInk) return;
    for (const livery of liveries) {
      drawTruckLivery(livery.canvas, liveryInk, brand, livery.rearAtLeft);
      livery.texture.needsUpdate = true;
    }
  };
  const logo = new Image();
  logo.onload = () => {
    brand.logo = logo;
    paintLiveries();
  };
  logo.src = BRAND.logoSrc;
  const pouch = new Mesh(
    new PlaneGeometry(1.7, 0.96),
    new MeshStandardMaterial({ map: waybillSticker(WAYBILL), roughness: 0.35 }),
  );
  pouch.position.set(-1.6, deck + 3.6, width / 2 + 0.008);
  group.add(pouch);

  const lamps = lampRig(
    group,
    {
      head: [1, -1].map(
        (side) => new Vector3(cabFront - 0.12, cabBase + 1.0, side * (cabWidth / 2 - 0.95)),
      ),
      tail: [1, -1].map((side) => new Vector3(0.02, deck - 0.5, side * (width / 2 - 0.6))),
      cabin: new Vector3(-length * 0.35, deck + height - 0.7, 0),
    },
    1,
  );

  return {
    group,
    sealed: false,
    setDoor(closed) {
      const shown = Math.max(closed, 0.001);
      door.scale.y = shown;
      door.visible = closed > 0.004;
      for (const texture of [slats.map, slats.bump]) {
        texture.repeat.set(1, slatCount * shown);
        texture.offset.y = -slatCount * shown;
      }
      const foot = deck + height - 0.12 - doorHeight * shown;
      doorBar.position.y = foot + 0.02;
      doorGrip.position.y = foot + 0.02;
    },
    roll(distance) {
      for (const spinner of wheels) spinner.rotation.z = distance / radius;
    },
    setLamps(state) {
      headLens.emissiveIntensity = state.head * 9;
      amberLens.emissiveIntensity = state.head * 2.2;
      tailLens.emissiveIntensity = state.tail * 7;
      reverseLens.emissiveIntensity = state.reverse * 6;
      lamps.set(state);
    },
    drawLivery(ink) {
      liveryInk = ink;
      paintLiveries();
    },
  };
}

/**
 * How a supplied `truck.glb` is stood on the set. `turn` is `"auto"` - the cab is taken to be the end that is lower,
 * or failing that the end with more of the mesh's detail - or a fixed angle in radians about Y for a model the guess
 * gets wrong (0 keeps the file's own heading, cab at -x).
 */
export const TRUCK_MODEL: { turn: "auto" | number } = { turn: "auto" };

/**
 * Stands a supplied model where the built truck stands: scaled to the same overall length, wheels on the ground,
 * rear face at the origin, cab towards -x. A text-to-3D truck is one closed mesh: it has no door to open and no
 * wheels to turn, so the pallet is hidden as it crosses the rear face, and the lamps are the set's own.
 */
export function fitTruckModel(model: Object3D): Truck {
  const group = new Group();
  const holder = new Group();
  holder.add(model);
  group.add(holder);
  model.updateWorldMatrix(true, true);

  // Read the mesh once: its bounds, and along its long axis how tall and how dense each end is.
  const points: Vector3[] = [];
  const point = new Vector3();
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      if (material instanceof MeshStandardMaterial) {
        // Text-to-3D exports come out chalky: let the set's lights give the paint its gloss.
        material.roughness = Math.min(material.roughness, 0.55);
        material.metalness = Math.min(material.metalness, 0.3);
        material.envMapIntensity = 1.2;
        if (material.map) material.map.anisotropy = 8;
      }
    }
    const position = node.geometry.getAttribute("position");
    const step = Math.max(1, Math.floor(position.count / 6000));
    for (let index = 0; index < position.count; index += step)
      points.push(
        point.fromBufferAttribute(position, index).applyMatrix4(node.matrixWorld).clone(),
      );
  });
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const p of points) {
    min.min(p);
    max.max(p);
  }
  const size = new Vector3().subVectors(max, min);
  const alongZ = size.z > size.x;
  const from = alongZ ? min.z : min.x;
  const span = Math.max(alongZ ? size.z : size.x, 1e-6);
  const ends = [
    { top: -Infinity, count: 0 },
    { top: -Infinity, count: 0 },
  ];
  for (const p of points) {
    const share = ((alongZ ? p.z : p.x) - from) / span;
    const end = share < 0.22 ? ends[0] : share > 0.78 ? ends[1] : undefined;
    if (!end) continue;
    end.top = Math.max(end.top, p.y);
    end.count += 1;
  }
  const [low, high] = ends as [(typeof ends)[0], (typeof ends)[0]];
  const lower = Math.abs(low.top - high.top) > size.y * 0.04;
  const cabAtLow = lower ? low.top < high.top : low.count > high.count;
  // Turn the long axis onto x with the cab towards -x.
  let turn = alongZ ? (cabAtLow ? Math.PI / 2 : -Math.PI / 2) : cabAtLow ? 0 : Math.PI;
  if (TRUCK_MODEL.turn !== "auto") turn = TRUCK_MODEL.turn;
  const total = TRUCK.length + TRUCK.cab + 0.3;
  const scale = total / span;
  const tall = size.y * scale;
  const wide = (alongZ ? size.x : size.z) * scale;
  holder.rotation.y = turn;
  holder.scale.setScalar(scale);
  holder.updateWorldMatrix(true, true);
  // After the turn: rear face at x = 0, wheels at y = 0, centred on z.
  const centre = new Vector3()
    .addVectors(min, max)
    .multiplyScalar(0.5)
    .applyMatrix4(holder.matrixWorld);
  holder.position.set(-total / 2 - centre.x, -min.y * scale, -centre.z);

  const lamps = lampRig(
    group,
    {
      head: [1, -1].map((side) => new Vector3(-total - 0.05, tall * 0.2, side * wide * 0.32)),
      tail: [1, -1].map((side) => new Vector3(0.05, tall * 0.17, side * wide * 0.36)),
      cabin: null,
    },
    1,
  );
  return {
    group,
    sealed: true,
    setDoor() {},
    roll() {},
    setLamps: (state) => lamps.set(state),
    drawLivery() {},
  };
}
