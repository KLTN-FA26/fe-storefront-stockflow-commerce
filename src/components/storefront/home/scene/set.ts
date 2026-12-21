import {
  AmbientLight,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  FogExp2,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  SpotLight,
  TextureLoader,
  Vector3,
  type Scene,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { DEMO_SWATCHES, readToken } from "../cup-demo-artwork";

import { BACKDROP_COUNT, BACKDROP_SIZE, gradeBackdrop, paintBackdrop } from "./backdrops";
import { PALLET_CENTRE, PALLET_SIZE } from "./cargo";
import { MATERIALS } from "./palette";
import { concrete, hazardStripes } from "./surfaces";
import { TRUCK } from "./truck";

/** The edge of the loading dock: the floor stops here and the yard lies a truck deck lower. */
export const DOCK_X = -9.5;
/** The lane the truck backs down, in line with the pallet. */
export const LANE_Z = PALLET_CENTRE.z;

/**
 * Where each backdrop hangs: behind the object as the beat's camera sees it, turned to face that camera. Beats 1 to 3
 * share the place behind the cup; the pallet's and the truck's are larger and further, as their shots are.
 */
const WALLS = [
  { at: [1.1, -6.6], width: 15.5, turn: 0, foot: -0.9 },
  { at: [1.1, -6.6], width: 15.5, turn: 0, foot: -0.9 },
  { at: [1.1, -6.6], width: 15.5, turn: 0, foot: -0.9 },
  { at: [-12, -30], width: 96, turn: 0.42, foot: -5 },
  { at: [-44, -60], width: 210, turn: 0.5, foot: -16 },
] as const;

export interface SetLook {
  /** Which backdrop is up, 1 to 5; between two whole numbers they cross-fade. */
  scene: number;
  camDist: number;
  camAzim: number;
  /** The key light: strength, where it stands round the object from the camera, how high. */
  key: number;
  keyAzim: number;
  keyElev: number;
  rim: number;
  /** 0 neutral studio light, 1 the low orange of dusk. */
  dusk: number;
  /** Thickness of the air, in the shot's own scale. */
  haze: number;
}

export interface StageSet {
  group: Group;
  update(look: SetLook, target: Vector3): void;
  /** Paints the design desk's screen in the visitor's print colour. */
  drawAccent(ink: string): void;
  /** Hangs a supplied photograph as backdrop `index` (0 to 4) in place of the painted one. */
  loadBackdrop(index: number, src: string): void;
  dispose(): void;
}

const fade = (scene: number, beat: number) => Math.max(0, 1 - Math.abs(scene - beat));

/**
 * The film set every beat is shot on: a sealed concrete floor that takes the lights, the dock's edge and the yard
 * below it, the lamps, the air, and the backdrop of each beat. Nothing here moves with the story except the light.
 */
export function buildSet(scene: Scene): StageSet {
  const group = new Group();
  const stage = new Color(MATERIALS.stage);
  const previousBackground = scene.background;
  const previousFog = scene.fog;
  scene.background = stage;
  const fog = new FogExp2(stage, 0.03);
  scene.fog = fog;

  const slab = concrete();
  slab.map.repeat.set(44, 44);
  slab.gloss.repeat.set(44, 44);
  const floorMaterial = new MeshStandardMaterial({
    map: slab.map,
    color: MATERIALS.floor,
    roughnessMap: slab.gloss,
    roughness: 1,
    envMapIntensity: 0.85,
  });
  const yardMaterial = new MeshStandardMaterial({
    map: slab.map,
    color: MATERIALS.yard,
    roughnessMap: slab.gloss,
    roughness: 1.25,
    envMapIntensity: 0.9,
  });
  const ground = (material: MeshStandardMaterial, x: number, y: number) => {
    const mesh = new Mesh(new PlaneGeometry(600, 600), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, 0);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  ground(floorMaterial, DOCK_X + 300, 0);
  ground(yardMaterial, DOCK_X - 300, -TRUCK.deck);
  const face = new Mesh(new PlaneGeometry(600, TRUCK.deck), floorMaterial);
  face.rotation.y = -Math.PI / 2;
  face.position.set(DOCK_X, -TRUCK.deck / 2, 0);
  face.receiveShadow = true;
  group.add(face);

  // The dock's dressing: the hazard edge, rubber bumpers where the truck meets it, two bollards.
  const stripes = hazardStripes();
  stripes.center.set(0.5, 0.5);
  stripes.rotation = Math.PI / 2;
  stripes.repeat.set(46, 1);
  const edge = new Mesh(
    new PlaneGeometry(0.72, 64),
    new MeshStandardMaterial({ map: stripes, roughness: 0.7 }),
  );
  edge.rotation.x = -Math.PI / 2;
  edge.position.set(DOCK_X + 0.37, 0.006, LANE_Z);
  edge.receiveShadow = true;
  group.add(edge);
  const rubber = new MeshStandardMaterial({ color: MATERIALS.rubber, roughness: 0.9 });
  const post = new MeshStandardMaterial({ color: MATERIALS.hazard, roughness: 0.55 });
  for (const side of [1, -1]) {
    const bumper = new Mesh(new RoundedBoxGeometry(0.34, 1.15, 0.8, 2, 0.06), rubber);
    bumper.position.set(DOCK_X - 0.17, -0.66, LANE_Z + side * 2.4);
    const bollard = new Mesh(new CylinderGeometry(0.2, 0.2, 1.7, 20), post);
    bollard.position.set(DOCK_X + 1.0, 0.85, LANE_Z + side * 5.4);
    const band = new Mesh(new CylinderGeometry(0.205, 0.205, 0.3, 20), rubber);
    band.position.set(DOCK_X + 1.0, 1.25, LANE_Z + side * 5.4);
    for (const mesh of [bumper, bollard, band]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // The bay painted on the floor round the pallet's place: shown once the story reaches the warehouse.
  const paintMaterial = new MeshStandardMaterial({
    color: MATERIALS.hazard,
    roughness: 0.6,
    transparent: true,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const bay = { x: PALLET_SIZE.x + 2.6, z: PALLET_SIZE.z + 2.6, line: 0.16 };
  for (const [w, d, x, z] of [
    [bay.x, bay.line, 0, bay.z / 2],
    [bay.x, bay.line, 0, -bay.z / 2],
    [bay.line, bay.z, bay.x / 2, 0],
    [bay.line, bay.z, -bay.x / 2, 0],
  ] as const) {
    const line = new Mesh(new PlaneGeometry(w, d), paintMaterial);
    line.rotation.x = -Math.PI / 2;
    line.position.set(PALLET_CENTRE.x + x, 0.005, PALLET_CENTRE.z + z);
    line.receiveShadow = true;
    group.add(line);
  }

  // On the design desk: the four print colours as swatch cards, fanned beside the cup.
  const cards = new Group();
  const cardMaterials: MeshStandardMaterial[] = [];
  DEMO_SWATCHES.forEach((swatch, index) => {
    const card = new Group();
    const paper = new MeshStandardMaterial({
      color: MATERIALS.paper,
      roughness: 0.6,
      transparent: true,
    });
    const chip = new MeshStandardMaterial({
      color: readToken(swatch.token) || "#1565c0",
      roughness: 0.45,
      transparent: true,
    });
    cardMaterials.push(paper, chip);
    const sheet = new Mesh(new RoundedBoxGeometry(0.2, 0.006, 0.52, 1, 0.003), paper);
    sheet.position.set(0, 0.004 + index * 0.0065, -0.26);
    const colour = new Mesh(new PlaneGeometry(0.2, 0.36), chip);
    colour.rotation.x = -Math.PI / 2;
    colour.position.set(0, 0.0075 + index * 0.0065, -0.34);
    for (const mesh of [sheet, colour]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      card.add(mesh);
    }
    card.rotation.y = -0.75 + index * 0.3;
    cards.add(card);
  });
  cards.position.set(0.98, 0, 0.74);
  cards.rotation.y = 2.3;
  group.add(cards);

  // The backdrops, painted now and replaced by their photographs when those are supplied.
  const walls = WALLS.map((place, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = BACKDROP_SIZE.width;
    canvas.height = BACKDROP_SIZE.height;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    const height = (place.width * BACKDROP_SIZE.height) / BACKDROP_SIZE.width;
    const mesh = new Mesh(
      new PlaneGeometry(place.width, height),
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        fog: false,
        depthWrite: false,
      }),
    );
    mesh.position.set(place.at[0], place.foot + height / 2, place.at[1] - index * 0.01);
    mesh.rotation.y = place.turn;
    mesh.renderOrder = -5;
    group.add(mesh);
    return { canvas, texture, mesh, photo: false };
  });

  // The lamps: a spot as key (its cone is the pool of light the object stands in), a rim from behind, a little fill.
  const key = new SpotLight(MATERIALS.keyLight, 3, 0, 0.5, 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.radius = 5;
  const rim = new DirectionalLight(MATERIALS.rimLight, 1);
  const fill = new AmbientLight("#aab4c0", 0.12);
  group.add(key, key.target, rim, rim.target, fill);
  scene.add(group);

  const neutral = new Color(MATERIALS.keyLight);
  const evening = new Color("#ffb070");
  const coolRim = new Color(MATERIALS.rimLight);
  const duskRim = new Color("#8fa6ff");
  const loader = new TextureLoader();
  let lastInk = "";

  return {
    group,
    update(look, target) {
      fog.density = look.haze / look.camDist;
      const reach = look.camDist * 1.9;
      const round = look.camAzim + look.keyAzim;
      const flat = Math.cos(look.keyElev) * reach;
      key.position.set(
        target.x + Math.sin(round) * flat,
        target.y + Math.sin(look.keyElev) * reach,
        target.z + Math.cos(round) * flat,
      );
      key.target.position.copy(target);
      key.intensity = look.key;
      key.color.lerpColors(neutral, evening, look.dusk);
      // The shadow's reach and its bias follow the size of the shot: a cup and a truck share one lamp.
      key.shadow.camera.near = reach * 0.35;
      key.shadow.camera.far = reach * 2.4;
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.normalBias = look.camDist * 0.0025;
      const behind = look.camAzim + Math.PI - 0.75;
      rim.position.set(
        target.x + Math.sin(behind) * reach,
        target.y + reach * 0.55,
        target.z + Math.cos(behind) * reach,
      );
      rim.target.position.copy(target);
      rim.intensity = look.rim;
      rim.color.lerpColors(coolRim, duskRim, look.dusk);

      walls.forEach((wall, index) => {
        const shown = fade(look.scene, index + 1);
        wall.mesh.visible = shown > 0.004;
        wall.mesh.material.opacity = shown;
      });
      paintMaterial.opacity = Math.min(1, Math.max(0, look.scene - 3.4) * 2.2) * 0.85;
      const onDesk = Math.min(1, Math.max(0, 3.6 - look.scene) * 3);
      cards.visible = onDesk > 0.004;
      for (const material of cardMaterials) material.opacity = onDesk;
    },
    drawAccent(ink) {
      lastInk = ink;
      walls.forEach((wall, index) => {
        if (wall.photo) return;
        paintBackdrop(wall.canvas, index, ink);
        wall.texture.needsUpdate = true;
      });
    },
    loadBackdrop(index, src) {
      const wall = walls[index];
      if (!wall) return;
      loader.load(
        src,
        (loaded) => {
          // The photograph gets the same fall to the stage's dark as the painted one.
          const ctx = wall.canvas.getContext("2d");
          if (!ctx) return;
          wall.photo = true;
          ctx.filter = "none";
          ctx.drawImage(
            loaded.image as CanvasImageSource,
            0,
            0,
            wall.canvas.width,
            wall.canvas.height,
          );
          gradeBackdrop(ctx);
          wall.texture.needsUpdate = true;
          loaded.dispose();
        },
        undefined,
        () => {
          if (lastInk) paintBackdrop(wall.canvas, index, lastInk);
        },
      );
    },
    dispose() {
      scene.remove(group);
      scene.background = previousBackground;
      scene.fog = previousFog;
      key.shadow.map?.dispose();
    },
  };
}

export const BACKDROPS = BACKDROP_COUNT;
