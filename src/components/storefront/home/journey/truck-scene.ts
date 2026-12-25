import * as THREE from "three";

import { allRests } from "./card";
import { assemble, clearAway } from "./truck/assemble";
import { type Lettering, mountLivery } from "./truck/livery";
import { fetchTruck } from "./truck/pictures";
import { warmUp } from "./truck/warm-up";
import { wetFloor } from "./truck/wet-floor";
import { yardLight } from "./truck/yard-light";

/**
 * The truck of the last stage, in three dimensions on the dock's photograph.
 *
 * The camera stands where the photograph's did (level, the horizon 47 % down, 34 degrees of the plate's height), so a
 * canvas laid exactly over the 16:9 plate puts the truck's wheels on the photographed concrete at any window size. The
 * scene is lit from the photograph (what it throws on every side is its environment) and from lamps placed where the
 * dock's are. Nothing runs by itself: a frame is drawn only when the scroll, the size or the stripe's colour changes.
 */
const FOV = 34;
const EYE = 1.45;
const HORIZON = 0.47;
/** Its place in the yard, and how far back it stood, in this, when the yard's lamps were set. */
const HOME = new THREE.Vector3(1.3, 0, -14);
const LIT_AT = 1.18;
/** How far it has gone when it is out of the picture, in metres. */
const DRIVES = 22;
/** The most pixels to one of the page's, and in all across: as sharp as the window up to there. */
const MAX_PIXEL_RATIO = 1.5;
const MAX_WIDTH = 2560;

export interface TruckState {
  /** Where the lens is over the yard, in metres, and how far it looks down (projection.ts: `overYard`). */
  eye: { x: number; y: number; z: number; pitch: number };
  /** 0 - 1: the truck pulls away from the dock and out of the picture. */
  away: number;
  /**
   * How far from the lens the truck stands, 1 being its place in the approved frame. On a wide, low window the
   * photograph keeps less of its height, so the truck stands further back along the yard: smaller, wheels higher,
   * still on the photograph's own ground.
   */
  back: number;
}

interface TruckSceneOptions {
  slot: HTMLElement;
  model: string;
  /** The yard's picture, and how much further than the photograph it goes to the right and below. */
  yard: { src: string; across: number; down: number };
  logo: string;
  lettering: Omit<Lettering, "logo">;
  ink: string;
  /** Whether nothing on the page is moving. */
  still: () => boolean;
  /** Nobody waits for it any more. */
  gone: () => boolean;
  /** The browser took the canvas's context away. */
  lost: () => void;
}

export interface TruckScene {
  set(state: TruckState): void;
  setInk(ink: string): void;
  dispose(): void;
}

function openCanvas() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // Asked for a shader's faults three waits for it to be built.
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.75;
  renderer.setClearColor(0x000000, 0);
  return { canvas, renderer };
}

/** Mounts the scene in `slot`; rejects when WebGL or the model is not to be had, and then leaves the slot empty. */
export async function mountTruckScene(options: TruckSceneOptions): Promise<TruckScene> {
  const { slot, still, gone, lost } = options;
  // Put together between moves, never in one, however long that takes: its picture stands at the dock till then.
  const moment = async () => {
    if (!(await allRests(still, gone))) throw new Error("The truck is not waited for any more");
  };
  await moment();
  const { canvas, renderer } = openCanvas();
  const scene = new THREE.Scene();
  const kept: { dispose(): void }[] = [renderer];
  const dispose = () => {
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.remove();
    clearAway(scene);
    for (const each of kept) each.dispose();
    renderer.forceContextLoss();
  };

  try {
    const { model, light, yard, logo } = await fetchTruck({ ...options, yard: options.yard.src });
    kept.push(light, yard);
    scene.environment = light;
    scene.environmentIntensity = 0.45;
    const sharp = renderer.capabilities.getMaxAnisotropy();
    await moment();
    const livery = mountLivery({ ...options.lettering, logo }, sharp);
    kept.push(livery.texture);
    livery.paint(options.ink);
    await moment();
    const { truck, mirrored, lamps, forward, pictures } = assemble(model, livery.texture, sharp);
    await moment();
    const floor = wetFloor(yard, [1 / options.yard.across, 1 / options.yard.down]);
    kept.push(floor);
    const yardLamps = yardLight(scene);
    scene.add(truck, mirrored, floor.mesh);

    const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 200);
    const level = Math.atan((0.5 - HORIZON) * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    const eye = new THREE.Vector3();
    let state: TruckState = { eye: { x: 0, y: EYE, z: 0, pitch: 0 }, away: 0, back: 1 };
    /** Nothing is drawn before all of it stands: a frame asked for earlier would wait for it. */
    let built = false;
    const draw = () => {
      if (!built) return;
      if (state.away >= 1) return renderer.clear();
      const { x, y, z, pitch } = state.eye;
      camera.position.set(x, y, z);
      camera.rotation.set(level - pitch, 0, 0);
      truck.position
        .copy(HOME)
        .multiplyScalar(state.back)
        // It pulls out slowly and gathers speed.
        .addScaledVector(forward, DRIVES * state.away ** 2);
      mirrored.position.copy(truck.position);
      truck.updateMatrixWorld();
      lamps.face(truck.worldToLocal(eye.copy(camera.position)));
      yardLamps.position.copy(HOME).multiplyScalar(state.back - LIT_AT);
      // The floor's shine is read off the dock's own photograph: it is only there from where that was taken.
      const wet = Math.max(0, 1 - Math.abs(y - EYE) / 1.6);
      floor.level(wet);
      if (wet > 0) floor.reflect(renderer, scene, camera);
      renderer.render(scene, camera);
    };
    let laid = "";
    const resize = () => {
      const width = slot.clientWidth;
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, MAX_WIDTH / width);
      if (!width || laid === `${width} ${ratio}`) return;
      laid = `${width} ${ratio}`;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, (width * 9) / 16, false);
      floor.resize(canvas.width, canvas.height);
      // Another size empties the canvas: it is drawn again before anybody sees it.
      draw();
    };
    resize();
    await warmUp(
      { renderer, scene, camera, mirror: floor.sheet },
      [...pictures, livery.texture, light, yard],
      moment,
    );
    await moment();
    floor.reflect(renderer, scene, camera);
    await moment();
    built = true;
    draw();
    await moment();
    slot.append(canvas);
    canvas.addEventListener("webglcontextlost", lost);
    const observer = new ResizeObserver(resize);
    observer.observe(slot);
    kept.push({ dispose: () => observer.disconnect() });
    return {
      set(next) {
        if (JSON.stringify(next) === JSON.stringify(state)) return;
        state = { ...next, eye: { ...next.eye } };
        // With the film's own frame, not one later: the truck stands on the yard as the yard moves.
        draw();
      },
      setInk(ink) {
        if (livery.paint(ink)) draw();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
