import {
  AdditiveBlending,
  DoubleSide,
  Group,
  HalfFloatType,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Plane,
  PlaneGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";
import {
  BlendFunction,
  BloomEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";

import { ARTWORK_ASPECT, drawCupArtwork } from "../cup-demo-artwork";
import type { Journey } from "../stage/journey";

import { buildCargo, CUP_LIFT } from "./cargo";
import { buildCup, createCupPaper, createPrintMaterial, CUP_REST_TURN } from "./cup";
import { MATERIALS } from "./palette";
import { buildSet, DOCK_X, LANE_Z } from "./set";
import { paperNormal } from "./surfaces";
import {
  canvasTexture,
  documentTexture,
  drawCartonLabel,
  softPatch,
  stampTexture,
} from "./textures";
import { buildTruck, fitTruckModel, TRUCK, type Truck } from "./truck";

/** The band goes all the way round the cup and only a third of it faces the camera: drawn large to stay sharp. */
const ARTWORK_WIDTH = 4096;
/** Where the truck's rear stops: a hand's width off the dock's bumpers. */
const PARK_X = DOCK_X - 0.36;
/** How far the pallet rolls from its bay to its place in the box (its deck starts 1,05 left of the origin). */
const ROLL_IN = PARK_X - TRUCK.length + 0.5 + 1.05;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** What the visitor does with the pointer, written by the stage and read here every frame. */
export interface StageInput {
  /** Radians the cup still has to turn from dragging. */
  turn: number;
  dragging: boolean;
  /** Where the pointer is over the stage, -1 to 1 each way; the camera leans a little after it. */
  px: number;
  py: number;
}

export interface StageWorld {
  /** Puts every object, the lights and the camera where the journey says, `delta` seconds on, and draws the frame. */
  frame(state: Journey, delta: number): void;
  drawArtwork(ink: string, shopName: string): void;
  drawLabel(name: string): void;
  /** Stands a supplied truck model in place of the built one. */
  useTruckModel(model: Object3D): void;
  /** Hangs a supplied photograph as the backdrop of beat `index + 1`. */
  loadBackdrop(index: number, src: string): void;
  /** Drops the costly parts of the look (depth of field, multisampling, half the shadow map) on a slow machine. */
  lighten(): void;
  /**
   * Draws the scene once at the given state, with the subject in the middle, at exactly `width` x `width / 1,6`
   * pixels whatever the canvas measures, and answers the picture as a data URL with its edges fading out; then
   * draws `back` again. The stills A5-0 to A5-5 and the closing section's cup are made with it.
   */
  snapshot(state: Journey, width: number, back: Journey): string;
  dispose(): void;
}

/**
 * Everything the stage shows, built once with plain three.js and moved by hand every frame: no React state takes part,
 * so a scroll never renders a component. Each prop (cup, cargo, truck) and the set come from their own builders and
 * are only placed here, which is where a GLB is swapped in. The frame is drawn through a small chain of effects -
 * depth of field on the beat's subject, bloom on lamps and highlights, a vignette, grain, filmic tone mapping - which
 * is why the renderer itself does no tone mapping.
 */
export function createStageWorld(
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  input: StageInput,
): StageWorld {
  const artwork = canvasTexture(ARTWORK_WIDTH, Math.round(ARTWORK_WIDTH / ARTWORK_ASPECT));
  artwork.texture.generateMipmaps = true;
  artwork.texture.minFilter = LinearMipmapLinearFilter;
  artwork.texture.anisotropy = gl.capabilities.getMaxAnisotropy();
  const label = canvasTexture(512, 312);
  label.texture.generateMipmaps = true;
  label.texture.minFilter = LinearMipmapLinearFilter;
  label.texture.anisotropy = 8;
  const fibre = paperNormal();
  fibre.repeat.set(5, 2.4);
  const print = createPrintMaterial(artwork.texture, fibre);
  const paper = createCupPaper(fibre);

  const set = buildSet(scene);
  const root = new Group();
  const cup = buildCup(print.material, paper);
  cup.rotation.y = CUP_REST_TURN + 0.5;
  root.add(cup);

  // The flat band beside the cup: the same artwork, unrolled, a printed sheet in the same light.
  const bandHeight = 0.46;
  const band = new Mesh(
    new PlaneGeometry(bandHeight * ARTWORK_ASPECT, bandHeight),
    new MeshStandardMaterial({
      map: artwork.texture,
      color: MATERIALS.paper,
      roughness: 0.55,
      transparent: true,
      side: DoubleSide,
    }),
  );
  band.rotation.y = 0.95;
  root.add(band);

  // The quote and the contract behind the cup, and the stamp on the contract. Paper lit by the set, but never so
  // dark that it stops being a document.
  const sheet = (kind: "quote" | "contract") => {
    const map = documentTexture(kind);
    const mesh = new Mesh(
      new PlaneGeometry(1.06, 1.5),
      new MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: "#ffffff",
        emissiveIntensity: 0.22,
        roughness: 0.7,
        transparent: true,
      }),
    );
    mesh.castShadow = true;
    return mesh;
  };
  const quote = sheet("quote");
  const contract = sheet("contract");
  quote.rotation.z = MathUtils.degToRad(6);
  contract.rotation.z = MathUtils.degToRad(-6);
  const stamp = new Mesh(
    new PlaneGeometry(0.46, 0.2),
    new MeshBasicMaterial({ map: stampTexture(), transparent: true }),
  );
  stamp.position.set(0.2, -0.42, 0.01);
  stamp.rotation.z = MathUtils.degToRad(-8);
  contract.add(stamp);
  root.add(quote, contract);

  const cargo = buildCargo(print.material, paper, label.texture);
  root.add(cargo.group);
  let truck: Truck = buildTruck();
  root.add(truck.group);
  // The streaks the tail lights leave as the truck pulls away.
  const streak = softPatch("white");
  const trails = [1, -1].map((side) => {
    const mesh = new Mesh(
      new PlaneGeometry(1, 0.55),
      new MeshBasicMaterial({
        map: streak,
        color: MATERIALS.lampRed,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
    );
    mesh.userData.z = side * (TRUCK.width / 2 - 0.6);
    root.add(mesh);
    return mesh;
  });
  // What hides the cargo behind the rear face of a truck model that has no opening.
  const rearFace = new Plane(new Vector3(1, 0, 0), 0);
  const clipped: Material[] = [...cargo.materials];
  scene.add(root);
  // Build every material's program now, while the stage is still fading in: a prop first shown mid-scroll would
  // otherwise stall that frame while its shader compiles.
  const hidden: Object3D[] = [];
  scene.traverse((object) => {
    if (object.visible) return;
    hidden.push(object);
    object.visible = true;
  });
  gl.compile(scene, camera);
  for (const object of hidden) object.visible = false;

  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const depthOfField = new DepthOfFieldEffect(camera, {
    focusDistance: 3,
    focusRange: 2,
    bokehScale: 3,
    resolutionScale: 0.5,
  });
  const bloom = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 0.86,
    luminanceSmoothing: 0.2,
    intensity: 0.55,
    radius: 0.72,
  });
  const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.62 });
  const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
  grain.blendMode.opacity.value = 0.09;
  let composer = new EffectComposer(gl, { frameBufferType: HalfFloatType, multisampling: 4 });
  const focusPass = new EffectPass(camera, depthOfField);
  const chain = (target: EffectComposer, withFocus: boolean) => {
    target.addPass(new RenderPass(scene, camera));
    if (withFocus) target.addPass(focusPass);
    target.addPass(new EffectPass(camera, bloom, vignette, grain, tone));
  };
  chain(composer, true);
  let light = false;
  const drawn = new Vector2();
  const fit = () => {
    const { width, height } = gl.domElement;
    if (drawn.x === width && drawn.y === height) return;
    drawn.set(width, height);
    const ratio = gl.getPixelRatio();
    composer.setSize(width / ratio, height / ratio, false);
  };

  // The cup's own turn, kept out of the journey: it runs on time and on the pointer, not on scroll.
  let turn = CUP_REST_TURN + 0.5;
  let entrance = 0;
  const lean = new Vector2();
  const target = new Vector3();

  const apply = (state: Journey, delta: number, still = false) => {
    // The entrance: the scene grows from 0,96 to 1 in its first 600 ms (the stage fades it in at the same time).
    entrance = Math.min(1, entrance + delta / 0.6);
    root.scale.setScalar(0.96 + 0.04 * easeOut(entrance));

    // Camera: orbit position from distance, elevation and azimuth; the subject sits right of the copy. It leans a
    // few degrees after the pointer, so near things slide over far ones.
    if (still) lean.set(0, 0);
    else {
      lean.x = MathUtils.damp(lean.x, input.px, 3, delta || 1);
      lean.y = MathUtils.damp(lean.y, input.py, 3, delta || 1);
    }
    const azimuth = state.camAzim + lean.x * 0.045;
    const elevation = Math.max(0.02, state.camElev - lean.y * 0.022);
    target.set(state.tx, state.ty, state.tz);
    const flat = Math.cos(elevation) * state.camDist;
    camera.position.set(
      target.x + Math.sin(azimuth) * flat,
      target.y + Math.sin(elevation) * state.camDist,
      target.z + Math.cos(azimuth) * flat,
    );
    camera.near = Math.max(0.05, state.camDist / 40);
    camera.far = state.camDist * 12 + 80;
    camera.lookAt(target);
    const { width, height } = gl.domElement;
    if (state.shift === 0) camera.clearViewOffset();
    else camera.setViewOffset(width, height, -state.shift * width, 0, width, height);
    camera.updateProjectionMatrix();

    // The cup turns by itself and by dragging while `spin` is up; otherwise it comes to rest facing the camera.
    if (still) {
      turn = CUP_REST_TURN + 0.5;
    } else if (state.spin > 0.5) {
      turn += (input.dragging ? 0 : 0.15 * delta) + input.turn;
      input.turn = 0;
    } else {
      const rest = CUP_REST_TURN + Math.round((turn - CUP_REST_TURN) / Math.PI) * Math.PI;
      turn = MathUtils.damp(turn, rest, 6, delta || 1);
      input.turn = 0;
    }
    cup.rotation.y = turn;
    cup.position.y = CUP_LIFT * easeInOut(Math.min(1, state.lift));
    cup.visible = state.stack < 0.002;
    print.reveal.value = state.wrap;

    band.visible = state.band > 0.01;
    band.material.opacity = state.band;
    band.position.set(state.bandX, 0.5, 0.25);

    const arrived = easeOut(state.docs);
    quote.visible = contract.visible = state.docs > 0.01;
    quote.position.set(-0.6, 0.8 - (1 - arrived) * 2.4, -0.9);
    contract.position.set(0.52, 0.86 - (1 - arrived) * 2.9, -1.15);
    quote.material.opacity = contract.material.opacity = Math.min(1, state.docs * 2.5);
    // The stamp comes down hard and the sheet gives under it.
    stamp.visible = state.stamp > 0.01;
    stamp.material.opacity = Math.min(1, state.stamp * 1.6);
    stamp.scale.setScalar(1.9 - 0.9 * state.stamp);
    contract.rotation.x = Math.sin(Math.PI * state.stamp) * -0.05;

    // One light crosses the print at a time. The badge facing the camera sits at u = 0,25: from 0,03 to 0,47.
    const crossing = state.glint > 0 && state.glint < 1 ? state.glint : state.sweep;
    print.sweepAt.value = MathUtils.lerp(0.03, 0.47, crossing);
    print.sweepGlow.value = Math.sin(Math.PI * crossing) * 1.5;

    cargo.update(state);
    // The pallet rolls across the dock into the box, then leaves with the truck.
    const away = -easeIn(state.drive) * 70;
    cargo.group.position.x = easeInOut(state.load) * ROLL_IN + away;

    // The truck backs in from the yard, sits on its brakes, and pulls away the way it came.
    truck.group.visible = state.truck > 0.001;
    const truckX = PARK_X - (1 - easeOut(state.truck)) * 75 + away;
    truck.group.position.set(truckX, -TRUCK.deck, LANE_Z);
    truck.setDoor(state.door);
    truck.roll(truckX);
    truck.setLamps(state);
    const speed =
      state.drive > 0 && state.drive < 1 ? Math.sin(Math.PI * Math.min(1, state.drive * 1.25)) : 0;
    for (const trail of trails) {
      trail.visible = speed > 0.01;
      const length = 4 + speed * 30;
      trail.scale.set(length, 1 + speed, 1);
      trail.position.set(truckX + length / 2 - 0.5, -0.5, LANE_Z + (trail.userData.z as number));
      trail.material.opacity = speed * 0.8;
    }
    if (truck.sealed) rearFace.constant = -truckX;

    camera.updateMatrixWorld();
    set.update(state, target, camera);
    scene.environmentIntensity = 0.75 - 0.25 * state.dusk;

    // Focus: on the subject, or as far behind it as the beat pulls it; the blur is measured in the shot's own scale.
    const circle = depthOfField.cocMaterial;
    // (The typings know this by its older name.)
    circle.adoptCameraSettings(camera);
    circle.focusDistance = state.camDist + state.focusBack;
    circle.focusRange = state.camDist * 0.55;
    depthOfField.bokehScale = state.blur;
  };

  const draw = (delta: number) => {
    fit();
    composer.render(delta);
  };

  return {
    frame(state, delta) {
      apply(state, delta);
      draw(delta);
    },
    drawArtwork(ink, shopName) {
      drawCupArtwork(artwork.canvas, ink, shopName);
      artwork.texture.needsUpdate = true;
      cargo.drawSkins(ink);
      truck.drawLivery(ink);
      set.drawAccent(ink);
    },
    drawLabel(name) {
      drawCartonLabel(label.canvas, name);
      label.texture.needsUpdate = true;
    },
    useTruckModel(model) {
      root.remove(truck.group);
      truck = fitTruckModel(model);
      root.add(truck.group);
      gl.localClippingEnabled = true;
      for (const material of clipped) {
        material.clippingPlanes = [rearFace];
        material.needsUpdate = true;
      }
    },
    loadBackdrop: (index, src) => set.loadBackdrop(index, src),
    lighten() {
      if (light) return;
      light = true;
      composer.dispose();
      composer = new EffectComposer(gl, { frameBufferType: HalfFloatType, multisampling: 0 });
      chain(composer, false);
      drawn.set(0, 0);
      set.group.traverse((node) => {
        const lamp = node as { shadow?: { mapSize: Vector2; map: { dispose(): void } | null } };
        if (!lamp.shadow) return;
        lamp.shadow.mapSize.set(1024, 1024);
        lamp.shadow.map?.dispose();
        lamp.shadow.map = null;
      });
    },
    snapshot(state, width, back) {
      const height = Math.round(width / 1.6);
      const grown = entrance;
      const size = gl.getSize(new Vector2());
      const ratio = gl.getPixelRatio();
      const aspect = camera.aspect;
      entrance = 1;
      gl.setPixelRatio(1);
      gl.setSize(width, height, false);
      composer.setSize(width, height, false);
      camera.aspect = 1.6;
      apply({ ...state, shift: 0 }, 0, true);
      composer.render(0);
      const out = document.createElement("canvas");
      out.width = width;
      out.height = height;
      const ctx = out.getContext("2d");
      if (ctx) {
        ctx.drawImage(gl.domElement, 0, 0, width, height);
        // The picture stands on the stage's own dark: its edges fade out so no frame shows.
        ctx.globalCompositeOperation = "destination-in";
        for (const [x1, y1, share] of [
          [width, 0, 0.16],
          [0, height, 0.12],
        ] as const) {
          const feather = ctx.createLinearGradient(0, 0, x1, y1);
          feather.addColorStop(0, "rgba(0,0,0,0)");
          feather.addColorStop(share, "rgba(0,0,0,1)");
          feather.addColorStop(1 - share, "rgba(0,0,0,1)");
          feather.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = feather;
          ctx.fillRect(0, 0, width, height);
        }
      }
      entrance = grown;
      gl.setPixelRatio(ratio);
      gl.setSize(size.x, size.y, false);
      camera.aspect = aspect;
      drawn.set(0, 0);
      apply(back, 0);
      draw(0);
      return out.toDataURL("image/webp", 0.92);
    },
    dispose() {
      scene.remove(root);
      set.dispose();
      composer.dispose();
      for (const group of [root, set.group]) {
        group.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          node.geometry.dispose();
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          for (const material of materials as (Material & { map?: { dispose(): void } | null })[]) {
            material.map?.dispose();
            material.dispose();
          }
        });
      }
    },
  };
}
