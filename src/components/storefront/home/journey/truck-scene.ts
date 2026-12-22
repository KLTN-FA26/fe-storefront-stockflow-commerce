import * as THREE from "three";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * The truck of the last stage, in three dimensions on the dock's photograph.
 *
 * The camera stands where the photograph's did (level, the horizon 47 % down, 34 degrees of the plate's height), so
 * a canvas laid exactly over the 16:9 plate puts the truck's wheels on the photographed concrete at any window
 * size. The scene is lit from the photograph (its picture is the environment) and from lamps placed where the
 * dock's are. Nothing runs by itself: a frame is drawn only when the scroll, the size or the stripe's colour
 * changes, so off the screen it costs nothing.
 *
 * The model is one mesh with one material (it comes from an image-to-3D service), so its regions - paint, glass,
 * tyres, rims - are told apart in the shader, and the cargo box is measured by rays to dress it with rails, seams
 * and the storefront's mark.
 */

const FOV = 34;
const EYE = 1.45;
const HORIZON = 0.47;
const LENGTH = 6.8;
const MAX_PIXEL_RATIO = 1.5;
const MAX_WIDTH = 1920;
const deg = THREE.MathUtils.degToRad;

export type TruckState = {
  /** Where the lens is over the yard, in metres, and how far it looks down (projection.ts: `overYard`). */
  eye: { x: number; y: number; z: number; pitch: number };
  /** 0 - 1: the truck pulls away from the dock and out of the picture. */
  away: number;
  /** 0 - 1: the headlamps and markers come on. */
  lights: number;
  /**
   * How far from the lens the truck stands, 1 being its place in the approved frame. On a wide, low window the
   * photograph keeps less of its height, so the truck stands further back along the yard: smaller, wheels higher,
   * still on the photograph's own ground.
   */
  back: number;
};

export type TruckSceneOptions = {
  slot: HTMLElement;
  model: string;
  plate: string;
  logo: string;
  wordmark: { primary: string; accent: string };
  ink: string;
  fontFamily: string;
  /** Whether nothing on the page is moving. */
  still: () => boolean;
};

export type TruckScene = {
  set(state: TruckState): void;
  setInk(ink: string): void;
  dispose(): void;
};

function radialTexture(stops: readonly (readonly [number, string])[]) {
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

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** How far back the truck stands, in `HOME`s, when its lamps were set. */
const LIT_AT = 1.18;
const DOCK_LIGHT = "/landing/3d/dock-light.webp";

/** Lets the page have its frames between two pieces of the work of setting the scene up. */
const pause = () => new Promise<void>((resolve) => window.setTimeout(resolve, 16));

/** Mounts the scene in `slot`; rejects when WebGL or the model is not to be had, and then leaves the slot empty. */
export async function mountTruckScene(options: TruckSceneOptions): Promise<TruckScene> {
  const { slot } = options;
  // The truck is put together between moves, never in one, however long that takes: its picture stands at the dock for
  // a visitor who gets there sooner.
  const breathe = async () => {
    do await pause();
    while (!options.still());
  };
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const disposables: { dispose(): void }[] = [renderer];
  try {
    return await build(options, canvas, renderer, disposables);
  } catch (error) {
    for (const item of disposables) item.dispose();
    canvas.remove();
    throw error;
  }

  async function build(
    { model: modelSrc, plate: plateSrc, logo: logoSrc, wordmark, fontFamily }: TruckSceneOptions,
    canvas: HTMLCanvasElement,
    renderer: THREE.WebGLRenderer,
    disposables: { dispose(): void }[],
  ): Promise<TruckScene> {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.75;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 200);
    const level = Math.atan((0.5 - HORIZON) * 2 * Math.tan(deg(FOV / 2)));
    const aim = ({ x, y, z, pitch }: TruckState["eye"]) => {
      camera.position.set(x, y, z);
      camera.rotation.set(level - pitch, 0, 0);
      camera.updateMatrixWorld();
    };
    aim({ x: 0, y: EYE, z: 0, pitch: 0 });

    // The photograph lights the truck.
    const plate = await new THREE.TextureLoader().loadAsync(plateSrc);
    plate.colorSpace = THREE.SRGBColorSpace;
    disposables.push(plate);
    // What it throws on every side of the truck, worked out once from the dock's photograph (three's own light map,
    // from its PMREMGenerator) and kept as a file: working it out here would hold the page up for most of a second.
    const light = await new THREE.TextureLoader().loadAsync(DOCK_LIGHT);
    light.colorSpace = THREE.SRGBColorSpace;
    light.mapping = THREE.CubeUVReflectionMapping;
    light.generateMipmaps = false;
    light.minFilter = THREE.LinearFilter;
    scene.environment = light;
    disposables.push(light);
    scene.environmentIntensity = 0.45;

    await breathe();
    scene.add(new THREE.HemisphereLight(0x8ea4c8, 0x3a3226, 0.1));
    // The yard's lamps were set for the truck standing at `LIT_AT`; they go with the place it stands at, so it is lit
    // the same in every window.
    const yard = new THREE.Group();
    scene.add(yard);
    const lamp = (x: number, y: number, z: number) => {
      const spot = new THREE.SpotLight(0xffb866, 220, 40, 0.9, 0.8, 1.4);
      spot.position.set(x, y, z);
      spot.target.position.set(x, 0, z + 6);
      yard.add(spot, spot.target);
      return spot;
    };
    lamp(-7.5, 6, -18);
    const shadowLamp = lamp(5.8, 6, -18);
    shadowLamp.castShadow = true;
    shadowLamp.shadow.mapSize.set(2048, 2048);
    shadowLamp.shadow.radius = 6;
    shadowLamp.shadow.bias = -0.0004;
    const door = new THREE.PointLight(0xffc27a, 160, 30, 1.6);
    door.position.set(12, 2.5, -17);
    yard.add(door);
    const flood = new THREE.SpotLight(0xffc489, 230, 45, deg(16), 1, 1.6);
    flood.position.set(-4, 9.5, -2);
    flood.target.position.set(-2, 2.4, -12.5);
    yard.add(flood, flood.target);
    const rim = new THREE.DirectionalLight(0xff9a6a, 0.9);
    rim.position.set(6, 4, -20);
    const sky = new THREE.DirectionalLight(0x86a6ff, 0.9);
    sky.position.set(-4, 10, -16);
    scene.add(rim, sky);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ opacity: 0.5 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const blobTexture = radialTexture([
      [0, "rgba(0,0,0,1)"],
      [0.55, "rgba(0,0,0,.55)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    const glowTexture = radialTexture([
      [0, "rgba(255,255,255,1)"],
      [0.12, "rgba(255,255,255,.75)"],
      [0.35, "rgba(255,255,255,.18)"],
      [1, "rgba(255,255,255,0)"],
    ]);
    const blob = (width: number, depth: number, opacity: number) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        new THREE.MeshBasicMaterial({
          map: blobTexture,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 1;
      return mesh;
    };

    // ---- the truck
    const truckRoot = new THREE.Group();
    scene.add(truckRoot);
    const gltf = await new GLTFLoader().loadAsync(modelSrc);
    const model = gltf.scene;
    await breathe();
    let found: THREE.Mesh | null = null;
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        found = object;
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    if (!found) throw new Error("The truck model holds no mesh");
    const mesh: THREE.Mesh = found;
    const source = mesh.material as THREE.MeshStandardMaterial;

    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    const scale = LENGTH / size.x;
    model.scale.setScalar(scale);
    const fitted = new THREE.Box3().setFromObject(model);
    model.position.set(
      -(fitted.min.x + fitted.max.x) / 2,
      -fitted.min.y,
      -(fitted.min.z + fitted.max.z) / 2,
    );
    truckRoot.add(model);
    truckRoot.updateMatrixWorld(true);

    // ---- measure the cargo box (root-local is world while the root stands untransformed)
    const raycaster = new THREE.Raycaster();
    const cast = (origin: THREE.Vector3, direction: THREE.Vector3) => {
      raycaster.set(origin, direction.clone().normalize());
      return raycaster.intersectObject(mesh, true)[0];
    };
    const topAt = (x: number) =>
      cast(new THREE.Vector3(x, 50, 0), new THREE.Vector3(0, -1, 0))?.point.y ?? 0;
    const tops: [number, number][] = [];
    for (let i = 0; i <= 160; i += 1) {
      const x = -LENGTH / 2 + (LENGTH * i) / 160;
      tops.push([x, topAt(x)]);
      if (i % 3 === 2) await breathe();
    }
    const boxTop = Math.max(...tops.map(([, y]) => y));
    const inBox = tops.filter(([, y]) => y > boxTop - 0.12).map(([x]) => x);
    const boxMinX = Math.min(...inBox);
    const boxMaxX = Math.max(...inBox);
    const cabIsPlusX = LENGTH / 2 - boxMaxX > boxMinX + LENGTH / 2;
    const cab = cabIsPlusX ? 1 : -1;
    const midX = (boxMinX + boxMaxX) / 2;
    const midY = boxTop * 0.72;
    const sideAt = (x: number, y: number, side: number) =>
      cast(new THREE.Vector3(x, y, side * 20), new THREE.Vector3(0, 0, -side))?.point.z ?? 0;
    let sidePlus = -1;
    let sideMinus = 1;
    for (const share of [0.2, 0.4, 0.6, 0.8]) {
      const x = boxMinX + (boxMaxX - boxMinX) * share;
      sidePlus = Math.max(sidePlus, sideAt(x, midY, 1));
      sideMinus = Math.min(sideMinus, sideAt(x, midY, -1));
      await breathe();
    }
    let boxBottom = 0.8;
    let probes = 0;
    for (let y = midY; y > 0.2; y -= 0.02) {
      if ((probes += 1) % 3 === 0) await breathe();
      if (sideAt(midX, y, 1) < sidePlus - 0.07) {
        boxBottom = y + 0.02;
        break;
      }
    }
    const rearX =
      cast(new THREE.Vector3(-cab * 20, midY, 0), new THREE.Vector3(cab, 0, 0))?.point.x ??
      (cabIsPlusX ? boxMinX : boxMaxX);
    const frontX =
      cast(new THREE.Vector3(cab * 20, boxTop - 0.08, 0), new THREE.Vector3(-cab, 0, 0))?.point.x ??
      (cabIsPlusX ? boxMaxX : boxMinX);
    const boxLength = Math.abs(frontX - rearX);
    const boxHeight = boxTop - boxBottom;
    const boxWidth = sidePlus - sideMinus;
    const boxCentreX = (frontX + rearX) / 2;
    const noseX = (cab * LENGTH) / 2;

    // ---- one material, split into regions in the shader
    const paint = new THREE.MeshPhysicalMaterial({
      map: source.map,
      normalMap: source.normalMap,
      normalScale: new THREE.Vector2(0.15, 0.15),
      roughnessMap: source.roughnessMap,
      metalnessMap: source.metalnessMap,
      roughness: 1,
      metalness: 1,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    });
    for (const texture of [paint.map, paint.normalMap, paint.roughnessMap]) {
      if (texture) {
        texture.anisotropy = maxAnisotropy;
        texture.needsUpdate = true;
      }
    }
    // The mesh's own space: its vertices, before the model's scale and placing.
    const uniforms = {
      uWheelTop: { value: (1.05 - model.position.y) / scale },
      uBoxFront: { value: (frontX - model.position.x) / scale },
      uCab: { value: cab },
      uSmooth: { value: 0.75 },
    };
    const regions = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vObj; uniform float uWheelTop, uBoxFront, uCab, uSmooth;",
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
vec4 tBlur = texture2D(map, vMapUv, 3.0);
float lumB = dot(mix(tBlur.rgb, texture2D(map, vMapUv, 1.0).rgb, 0.6), vec3(.299,.587,.114));
float lowY = 1.0 - smoothstep(uWheelTop - 0.012, uWheelTop + 0.012, vObj.y);
float onCab = smoothstep(-0.01, 0.01, uCab * (vObj.x - uBoxFront));
float dark = 1.0 - smoothstep(0.09, 0.14, lumB);
float light = smoothstep(0.16, 0.24, lumB);
float tyre = dark * lowY;
float glass = dark * (1.0 - lowY) * onCab;
float paint = light * (1.0 - lowY);
float rimm = light * lowY;
// What the model's picture has painted in at the panels' edges looks melted: on the cab the paint is one tone.
diffuseColor.rgb = mix(diffuseColor.rgb, mix(tBlur.rgb, vec3(0.56), onCab * 0.75), paint * uSmooth);
float lp = dot(diffuseColor.rgb, vec3(.299,.587,.114));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lp) * vec3(0.98,1.0,1.03), paint * 0.6);
diffuseColor.rgb *= mix(1.0, 0.45, glass);
diffuseColor.rgb *= mix(1.0, 0.7, tyre);`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
roughnessFactor = clamp(roughnessFactor, 0.45, 0.9);
metalnessFactor = 0.0;
roughnessFactor = mix(roughnessFactor, mix(0.34, 0.5, onCab), paint);
roughnessFactor = mix(roughnessFactor, 0.04, glass);
roughnessFactor = mix(roughnessFactor, 0.93, tyre);
roughnessFactor = mix(roughnessFactor, 0.32, rimm);
metalnessFactor = mix(metalnessFactor, 0.75, rimm);`,
        )
        .replace(
          "#include <lights_physical_fragment>",
          `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= clamp(paint * mix(1.0, 0.3, onCab) + glass, 0.0, 1.0);
#endif`,
        );
    };
    paint.onBeforeCompile = regions;
    mesh.material = paint;

    // ---- stand it at the dock: three-quarter front, the cab toward the left of the frame
    const HOME = new THREE.Vector3(1.3, 0, -14);
    truckRoot.rotation.y = (cabIsPlusX ? Math.PI : 0) + deg(23);
    truckRoot.position.copy(HOME);
    truckRoot.updateMatrixWorld(true);

    /** The way it faces, over the ground. */
    const forward = new THREE.Vector3(cab, 0, 0).applyQuaternion(truckRoot.quaternion);

    // ---- the box's dressing: rails, seams, rivets, door bars
    const dress = new THREE.Group();
    truckRoot.add(dress);
    const aluminium = new THREE.MeshStandardMaterial({
      color: 0xd4d8de,
      metalness: 0.55,
      roughness: 0.38,
    });
    const dullAluminium = new THREE.MeshStandardMaterial({
      color: 0xc4c9cf,
      metalness: 0.35,
      roughness: 0.45,
    });
    const darkness = new THREE.MeshStandardMaterial({
      color: 0x0b0b0c,
      roughness: 1,
      metalness: 0,
    });
    const addBox = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      material: THREE.Material,
    ) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      box.position.set(x, y, z);
      box.castShadow = true;
      box.receiveShadow = true;
      dress.add(box);
      return box;
    };
    const RAIL = 0.075;
    const boxMidY = (boxTop + boxBottom) / 2;
    for (const x of [frontX, rearX])
      for (const z of [sidePlus, sideMinus])
        addBox(RAIL, boxHeight + 0.02, RAIL, x, boxMidY, z, aluminium);
    for (const z of [sidePlus, sideMinus]) {
      addBox(boxLength + RAIL, RAIL, RAIL, boxCentreX, boxTop - RAIL * 0.3, z, aluminium);
      addBox(
        boxLength + RAIL,
        0.16,
        0.06,
        boxCentreX,
        boxBottom + 0.05,
        z + Math.sign(z) * 0.01,
        aluminium,
      );
    }
    for (const x of [frontX, rearX])
      addBox(RAIL, RAIL, boxWidth, x, boxTop - RAIL * 0.3, 0, aluminium);
    addBox(RAIL, 0.16, boxWidth, rearX - cab * 0.01, boxBottom + 0.05, 0, aluminium);
    const panels = Math.max(3, Math.round(boxLength / 1.15));
    const capHeight = boxHeight - 0.2;
    const rivetGeometry = new THREE.SphereGeometry(0.008, 8, 4);
    rivetGeometry.scale(1, 1, 0.45);
    const rivets: [number, number, number][] = [];
    for (const z of [sidePlus, sideMinus]) {
      const side = Math.sign(z);
      for (let i = 1; i < panels; i += 1) {
        const x = rearX + ((frontX - rearX) * i) / panels;
        addBox(0.034, capHeight, 0.007, x, boxMidY + 0.02, z + side * 0.004, dullAluminium);
        for (let y = boxBottom + 0.16; y < boxTop - 0.08; y += 0.13)
          for (const dx of [-0.011, 0.011]) rivets.push([x + dx, y, z + side * 0.009]);
      }
      for (let x = Math.min(frontX, rearX) + 0.05; x < Math.max(frontX, rearX) - 0.04; x += 0.16) {
        rivets.push([x, boxBottom + 0.09, z + side * 0.045]);
        rivets.push([x, boxBottom + 0.01, z + side * 0.045]);
      }
    }
    const doorX = rearX - cab * 0.012;
    addBox(0.01, capHeight, 0.03, doorX, boxMidY + 0.02, 0, dullAluminium);
    for (const z of [-0.36, -0.12, 0.12, 0.36]) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, boxHeight - 0.12, 10),
        aluminium,
      );
      bar.position.set(doorX - cab * 0.02, boxMidY, z * boxWidth);
      bar.castShadow = true;
      dress.add(bar);
    }
    for (const z of [sidePlus - 0.07, sideMinus + 0.07])
      for (const share of [0.18, 0.5, 0.82])
        addBox(
          0.03,
          0.09,
          0.08,
          doorX - cab * 0.01,
          boxBottom + boxHeight * share,
          z,
          dullAluminium,
        );
    const rivetMesh = new THREE.InstancedMesh(rivetGeometry, dullAluminium, rivets.length);
    const matrix = new THREE.Matrix4();
    rivets.forEach(([x, y, z], i) => rivetMesh.setMatrixAt(i, matrix.makeTranslation(x, y, z)));
    dress.add(rivetMesh);
    // Darkness under the body fills the gaps of the chassis and the arches.
    addBox(
      boxLength * 0.92,
      Math.max(0.1, boxBottom - 0.32),
      boxWidth * 0.62,
      boxCentreX,
      (boxBottom + 0.32) / 2,
      0,
      darkness,
    ).castShadow = false;
    addBox(
      Math.abs(noseX - frontX) * 0.6,
      0.45,
      boxWidth * 0.55,
      (noseX + frontX) / 2,
      0.55,
      0,
      darkness,
    ).castShadow = false;

    // ---- lamps on the truck: glowing sprites, and two beams
    type Lit = { material: THREE.SpriteMaterial; full: number };
    const lit: Lit[] = [];
    const glows: THREE.Sprite[] = [];
    const glow = (
      x: number,
      y: number,
      z: number,
      colour: number,
      spread: number,
      opacity: number,
      body = 0,
    ) => {
      const material = new THREE.SpriteMaterial({
        map: glowTexture,
        color: colour,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(spread);
      sprite.renderOrder = 5;
      truckRoot.add(sprite);
      glows.push(sprite);
      lit.push({ material, full: opacity });
      if (body) {
        const lens = new THREE.Mesh(
          new THREE.BoxGeometry(body * 1.6, body, body * 0.6),
          new THREE.MeshStandardMaterial({ color: colour, roughness: 0.3 }),
        );
        lens.position.set(x, y, z);
        truckRoot.add(lens);
      }
    };
    for (const z of [sidePlus, sideMinus]) {
      const side = Math.sign(z);
      for (const share of [0.06, 0.5, 0.94])
        glow(
          rearX + (frontX - rearX) * share,
          boxBottom + 0.05,
          z + side * 0.05,
          0xffa21a,
          0.32,
          0.9,
          0.05,
        );
      glow(rearX + cab * 0.06, boxTop - 0.12, z + side * 0.045, 0xff2a12, 0.38, 0.9, 0.05);
      glow(frontX - cab * 0.05, boxTop - 0.12, z + side * 0.045, 0xffa21a, 0.3, 0.8, 0.05);
    }
    const castLocal = (origin: THREE.Vector3, direction: THREE.Vector3) => {
      const hit = cast(
        truckRoot.localToWorld(origin.clone()),
        direction.clone().applyQuaternion(truckRoot.quaternion),
      );
      return hit ? truckRoot.worldToLocal(hit.point.clone()) : null;
    };
    const HEADLAMP_Y = 0.95;
    const beams: THREE.SpotLight[] = [];
    for (const side of [1, -1]) {
      const hit = castLocal(
        new THREE.Vector3(cab * 20, HEADLAMP_Y, side * boxWidth * 0.5 * 0.74),
        new THREE.Vector3(-cab, 0, 0),
      );
      if (!hit) continue;
      // On the lamp's glass, not ahead of it; a modest halo, so the lamp reads as lit and the cab's front is not
      // lost in a white ball.
      const at = hit.add(new THREE.Vector3(cab * 0.05, 0, side * 0.02));
      glow(at.x, at.y, at.z, 0xfff1d8, 1.15, 0.5);
      glow(at.x, at.y, at.z, 0xffffff, 0.36, 0.9);
      glow(at.x, at.y, at.z, 0xffffff, 0.16, 1);
      const beam = new THREE.SpotLight(0xffe8c4, 60, 18, deg(28), 0.7, 1.6);
      beam.position.copy(at);
      beam.target.position.copy(at).add(new THREE.Vector3(cab * 8, -HEADLAMP_Y, side * 0.4));
      truckRoot.add(beam, beam.target);
      beams.push(beam);
    }
    for (const z of [-0.3, 0, 0.3]) {
      const hit = castLocal(
        new THREE.Vector3(cab * 20, 2.45, z * boxWidth),
        new THREE.Vector3(-cab, 0, 0),
      );
      if (hit) glow(hit.x + cab * 0.02, hit.y, hit.z, 0xffa21a, 0.22, 0.8);
    }

    // ---- contact with the ground
    const contact = blob(LENGTH * 1.12, boxWidth * 1.55, 0.95);
    contact.position.y = 0.005;
    truckRoot.add(contact);
    for (const axle of [noseX - cab * LENGTH * 0.2, rearX + cab * boxLength * 0.3])
      for (const side of [1, -1]) {
        const shade = blob(1.4, 0.9, 1);
        shade.position.set(axle, 0.006, side * boxWidth * 0.42);
        truckRoot.add(shade);
      }

    // ---- the storefront's mark on the side that faces the lens
    await breathe();
    const liveryCanvas = document.createElement("canvas");
    liveryCanvas.width = 2048;
    liveryCanvas.height = 768;
    const liveryTexture = new THREE.CanvasTexture(liveryCanvas);
    liveryTexture.colorSpace = THREE.SRGBColorSpace;
    liveryTexture.anisotropy = maxAnisotropy;
    const logo = await loadImage(logoSrc);
    const paintLivery = (ink: string) => {
      const ctx = liveryCanvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, 2048, 768);
      ctx.fillStyle = ink || "#0f8f86";
      ctx.fillRect(0, 590, 2048, 78);
      if (logo) ctx.drawImage(logo, 90, 80, 440, 440);
      ctx.font = `800 190px ${fontFamily}`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#16294a";
      ctx.fillText(wordmark.primary, 600, 305);
      const width = ctx.measureText(wordmark.primary).width;
      ctx.fillStyle = "#0f8f86";
      ctx.fillText(wordmark.accent, 600 + width, 305);
      liveryTexture.needsUpdate = true;
    };
    paintLivery(options.ink);
    const toCamera = camera.position
      .clone()
      .sub(truckRoot.position)
      .applyQuaternion(truckRoot.quaternion.clone().invert());
    const facing = Math.sign(toCamera.z) || 1;
    const decalHit = cast(
      truckRoot.localToWorld(
        new THREE.Vector3(boxCentreX, boxBottom + boxHeight * 0.5, facing * 5),
      ),
      new THREE.Vector3(0, 0, -facing).applyQuaternion(truckRoot.quaternion),
    );
    let decalMesh: THREE.Mesh | null = null;
    if (decalHit) {
      const normal = new THREE.Vector3(0, 0, facing).applyQuaternion(truckRoot.quaternion);
      const orientation = new THREE.Euler().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(
          decalHit.point.clone().add(normal),
          decalHit.point,
          new THREE.Vector3(0, 1, 0),
        ),
      );
      const width = boxLength * 0.9;
      const decal = new THREE.Mesh(
        new DecalGeometry(
          mesh,
          decalHit.point,
          orientation,
          new THREE.Vector3(width, (width * 768) / 2048, 0.6),
        ),
        new THREE.MeshPhysicalMaterial({
          map: liveryTexture,
          transparent: true,
          roughness: 0.4,
          metalness: 0,
          clearcoat: 0.5,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          depthWrite: false,
        }),
      );
      decal.receiveShadow = true;
      decal.position.copy(normal.multiplyScalar(0.016));
      scene.add(decal);
      // Made in the world's space; from here it rides with the truck.
      truckRoot.attach(decal);
      decalMesh = decal;
    }

    await breathe();
    // ---- the reflection in the wet concrete: the truck mirrored, drawn small on a sheet of its own (layer 1),
    // then streaked, rippled and let through only where the photographed floor is wet
    const REFLECTED = 1;
    const reflect = <M extends THREE.Material>(from: M, withRegions: boolean) => {
      const material = from.clone();
      material.transparent = true;
      material.depthWrite = true;
      material.side = THREE.DoubleSide;
      material.premultipliedAlpha = true;
      material.onBeforeCompile = (shader) => {
        if (withRegions) regions(shader);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying float vWY;")
          .replace(
            "#include <worldpos_vertex>",
            "#include <worldpos_vertex>\nvWY = (modelMatrix * vec4(transformed,1.0)).y;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vWY;")
          .replace(
            "#include <dithering_fragment>",
            "#include <dithering_fragment>\n{ float k = smoothstep(-3.4, 0.0, vWY); gl_FragColor.a = k * k; gl_FragColor.rgb *= gl_FragColor.a; }",
          );
      };
      return material;
    };
    const mirror = new THREE.Group();
    mirror.scale.y = -1;
    const mirrorWrap = new THREE.Group();
    mirrorWrap.rotation.copy(truckRoot.rotation);
    mirrorWrap.add(mirror);
    scene.add(mirrorWrap);
    const mirrored = model.clone(true);
    mirrored.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.material = reflect(paint, true);
        object.castShadow = false;
      }
    });
    mirror.add(mirrored);
    const mirroredDress = dress.clone(true);
    mirroredDress.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.material = reflect(object.material as THREE.Material, false);
        object.castShadow = false;
      }
    });
    mirror.add(mirroredDress);
    for (const sprite of glows) {
      const copy = sprite.clone();
      copy.material = sprite.material.clone();
      copy.scale.multiplyScalar(1.3);
      mirror.add(copy);
      lit.push({ material: copy.material, full: sprite.material.opacity * 0.8 });
    }
    if (decalMesh) {
      const copy = decalMesh.clone();
      copy.material = (decalMesh.material as THREE.Material).clone();
      mirror.add(copy);
    }
    mirrorWrap.traverse((object) => object.layers.set(REFLECTED));
    scene.traverse((object) => {
      if (object instanceof THREE.Light) object.layers.enableAll();
    });

    const reflection = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    disposables.push(reflection);
    const wet = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      premultipliedAlpha: true,
      toneMapped: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        tRefl: { value: reflection.texture },
        tPlate: { value: plate },
        px: { value: new THREE.Vector2(1, 1) },
        uRes: { value: new THREE.Vector2(1, 1) },
        level: { value: 1 },
      },
      vertexShader:
        "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
uniform float level; uniform vec2 uRes; uniform sampler2D tRefl, tPlate; uniform vec2 px;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec2 vUv = gl_FragCoord.xy / uRes;
  float rip = (fbm(vUv * vec2(6.0, 70.0)) - 0.5) * 6.0;
  vec4 acc = vec4(0.0); float wsum = 0.0;
  for (int i = -7; i <= 7; i++) for (int j = -2; j <= 2; j++) {
    float w = exp(-float(i*i) / 30.0 - float(j*j) / 3.0);
    acc += texture2D(tRefl, vUv + vec2((float(j) * 1.5 + rip) * px.x, float(i) * 2.2 * px.y)) * w; wsum += w;
  }
  acc /= wsum;
  // The canvas covers the whole photograph, so a pixel of the one is the same place on the other.
  vec3 pl = texture2D(tPlate, vUv).rgb;
  float wet = smoothstep(0.18, 0.45, sqrt(dot(pl, vec3(0.299, 0.587, 0.114))));
  float breakup = smoothstep(0.32, 0.68, fbm(vUv * vec2(9.0, 26.0) + 3.7));
  float m = mix(0.4, 1.0, wet) * mix(0.35, 1.0, breakup);
  vec3 col = acc.a > 1e-4 ? acc.rgb / acc.a : vec3(0.0);
  gl_FragColor = vec4(col * 0.85, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float a = acc.a * m * level;
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`,
    });
    const wetFloor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), wet);
    wetFloor.rotation.x = -Math.PI / 2;
    wetFloor.position.y = 0.004;
    wetFloor.renderOrder = 10;
    scene.add(wetFloor);

    // ---- the pool the headlamps throw on the floor
    const poolMaterial = new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: 0xffd9a8,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.2), poolMaterial);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(noseX + cab * 3.6, 0.01, 0);
    truckRoot.add(pool);

    // ---- drawing, only when something changed
    let state: TruckState = { eye: { x: 0, y: EYE, z: 0, pitch: 0 }, away: 0, lights: 0, back: 1 };
    let frame = 0;
    let disposed = false;
    /** Nothing is drawn before the shaders stand: a frame asked for earlier would wait for them. */
    let built = false;
    const draw = () => {
      frame = 0;
      if (disposed || !built) return;
      // Gone, it leaves an empty sheet. Hidden instead, it would take its lamps out of the scene, and every material
      // would be built anew for the lights that are left.
      if (state.away >= 1) return renderer.clear();
      aim(state.eye);
      // The wet floor's shine is read off the dock's own photograph: it is only there from where that was taken.
      const wetness = Math.max(0, 1 - Math.abs(state.eye.y - EYE) / 1.6);
      if (wet.uniforms.level) wet.uniforms.level.value = wetness;
      for (const { material, full } of lit) material.opacity = full * state.lights;
      for (const beam of beams) beam.intensity = 60 * state.lights;
      poolMaterial.opacity = 0.16 * state.lights;
      // It pulls out slowly and gathers speed.
      truckRoot.position
        .copy(HOME)
        .multiplyScalar(state.back)
        .addScaledVector(forward, 22 * state.away * state.away);
      mirrorWrap.position.copy(truckRoot.position);
      yard.position.copy(HOME).multiplyScalar(state.back - LIT_AT);
      wetFloor.visible = wetness > 0;
      if (wetness > 0) {
        camera.layers.set(REFLECTED);
        renderer.setRenderTarget(reflection);
        renderer.clear();
        renderer.render(scene, camera);
        camera.layers.set(0);
      }
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    };
    const invalidate = () => {
      if (!frame && !disposed) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      const width = slot.clientWidth;
      if (!width) return;
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, MAX_WIDTH / width);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, (width * 9) / 16, false);
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      const small = buffer.clone().divideScalar(3).round();
      reflection.setSize(small.x, small.y);
      wet.uniforms.uRes?.value.copy(buffer);
      wet.uniforms.px?.value.set(1 / small.x, 1 / small.y);
      invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(slot);
    canvas.setAttribute("aria-hidden", "true");
    renderer.setPixelRatio(1);
    resize();
    // The shaders are built on the side and the textures handed over one at a time; the canvas joins the page once
    // it has drawn.
    /** Every program there is, a shadow's and a reflection's too, has been linked. */
    const linked = async () => {
      const programs = () => (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
      while (!disposed && !programs().every((program) => program.isReady())) await breathe();
    };
    // The shadows are drawn with a program of their own, which no mesh of the scene carries.
    const caster = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }),
    );
    scene.add(caster);
    // Drawn on the reflection's sheet a material is another program than on the canvas.
    renderer.setRenderTarget(reflection);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    await linked();
    renderer.compile(scene, camera);
    await linked();
    scene.remove(caster);
    for (const texture of [
      paint.map,
      paint.normalMap,
      paint.roughnessMap,
      paint.metalnessMap,
      liveryTexture,
    ])
      if (texture) {
        await breathe();
        renderer.initTexture(texture);
      }
    built = true;
    draw();
    slot.append(canvas);

    return {
      set(next) {
        const { eye } = state;
        if (
          next.away === state.away &&
          next.lights === state.lights &&
          next.back === state.back &&
          next.eye.x === eye.x &&
          next.eye.y === eye.y &&
          next.eye.z === eye.z &&
          next.eye.pitch === eye.pitch
        )
          return;
        state = { ...next, eye: { ...next.eye } };
        // With the film's own frame, not one later: the truck stands on the yard as the yard moves.
        draw();
      },
      setInk(ink) {
        paintLivery(ink);
        invalidate();
      },
      dispose() {
        disposed = true;
        if (frame) cancelAnimationFrame(frame);
        observer.disconnect();
        canvas.remove();
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
            object.geometry?.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials) {
              for (const value of Object.values(material)) {
                if (value instanceof THREE.Texture) value.dispose();
              }
              material.dispose();
            }
          }
        });
        for (const item of disposables) item.dispose();
      },
    };
  }
}
