import {
  DoubleSide,
  Group,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";

import { ARTWORK_ASPECT, drawCupArtwork } from "../cup-demo-artwork";
import type { Journey } from "../stage/journey";

import { buildCargo, PALLET_CENTRE, PALLET_SIZE } from "./cargo";
import { buildCup, createPrintMaterial, CUP_REST_TURN } from "./cup";
import {
  canvasTexture,
  documentTexture,
  drawCartonLabel,
  softPatch,
  stampTexture,
} from "./textures";
import { buildTruck, TRUCK } from "./truck";

/** The band goes all the way round the cup and only a third of it faces the camera: drawn large to stay sharp. */
const ARTWORK_WIDTH = 4096;
/** The lane the truck uses, behind the pallet; and where its rear stops. */
const LANE_Z = PALLET_CENTRE.z - 9;
const PARK_X = -2;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** What the visitor does with the pointer, written by the stage's drag pad and read here every frame. */
export interface StageInput {
  /** Radians the cup still has to turn from dragging. */
  turn: number;
  dragging: boolean;
}

export interface StageWorld {
  /** Puts every object and the camera where the journey says, `delta` seconds after the frame before. */
  frame(state: Journey, delta: number): void;
  drawArtwork(ink: string, shopName: string): void;
  drawLabel(name: string): void;
  /**
   * Draws the scene once at the given state, with the subject in the middle, and answers a 16:10 picture of it as a
   * data URL; then draws `back` again. The stills A5-0 to A5-5 and the closing section's cup are made with it.
   */
  snapshot(state: Journey, width: number, back: Journey): string;
  dispose(): void;
}

/**
 * Everything the stage shows, built once with plain three.js and moved by hand every frame: no React state takes part,
 * so a scroll never renders a component. Each prop (cup, cargo, truck) comes from its own builder and is only placed
 * here, which is where a GLB would be swapped in.
 */
export function createStageWorld(
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  input: StageInput,
): StageWorld {
  const artwork = canvasTexture(ARTWORK_WIDTH, Math.round(ARTWORK_WIDTH / ARTWORK_ASPECT));
  artwork.texture.generateMipmaps = true;
  const label = canvasTexture(512, 312);
  label.texture.generateMipmaps = true;
  label.texture.minFilter = LinearMipmapLinearFilter;
  artwork.texture.minFilter = LinearMipmapLinearFilter;
  const print = createPrintMaterial(artwork.texture);

  const root = new Group();
  const cup = buildCup(print.material);
  cup.rotation.y = CUP_REST_TURN + 0.5;
  root.add(cup);

  // The flat band beside the cup: the same artwork, unrolled.
  const bandHeight = 0.46;
  const band = new Mesh(
    new PlaneGeometry(bandHeight * ARTWORK_ASPECT, bandHeight),
    new MeshBasicMaterial({
      map: artwork.texture,
      transparent: true,
      side: DoubleSide,
      toneMapped: false,
    }),
  );
  band.rotation.y = 0.95;
  root.add(band);

  // The quote and the contract behind the cup, and the stamp on the contract.
  const sheet = (kind: "quote" | "contract") =>
    new Mesh(
      new PlaneGeometry(1.06, 1.5),
      new MeshBasicMaterial({ map: documentTexture(kind), transparent: true, toneMapped: false }),
    );
  const quote = sheet("quote");
  const contract = sheet("contract");
  quote.rotation.z = MathUtils.degToRad(6);
  contract.rotation.z = MathUtils.degToRad(-6);
  const stamp = new Mesh(
    new PlaneGeometry(0.46, 0.2),
    new MeshBasicMaterial({ map: stampTexture(), transparent: true, toneMapped: false }),
  );
  stamp.position.set(0.2, -0.42, 0.01);
  stamp.rotation.z = MathUtils.degToRad(-8);
  contract.add(stamp);
  root.add(quote, contract);

  const cargo = buildCargo(print.material, label.texture);
  root.add(cargo.group);
  const truck = buildTruck();
  root.add(truck.group);

  // The floor is not drawn: a pool of light and soft contact shadows say where it is.
  const patch = (texture: ReturnType<typeof softPatch>, opacity: number) => {
    const mesh = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = -1;
    root.add(mesh);
    return mesh;
  };
  const pool = patch(softPatch("white"), 0.1);
  const cupShadow = patch(softPatch("black"), 0.7);
  const cargoShadow = patch(softPatch("black", true), 0.75);
  const truckShadow = patch(softPatch("black", true), 0.75);

  artwork.texture.anisotropy = gl.capabilities.getMaxAnisotropy();
  scene.add(root);

  // The cup's own turn, kept out of the journey: it runs on time and on the pointer, not on scroll.
  let turn = CUP_REST_TURN + 0.5;
  let entrance = 0;
  const target = new Vector3();

  const apply = (state: Journey, delta: number, restTurn = false) => {
    // The entrance: the scene grows from 0,96 to 1 in its first 600 ms (the stage fades it in at the same time).
    entrance = Math.min(1, entrance + delta / 0.6);
    root.scale.setScalar(0.96 + 0.04 * easeOut(entrance));

    // Camera: orbit position from distance, elevation and azimuth; the subject sits right of the copy.
    target.set(state.tx, state.ty, state.tz);
    const flat = Math.cos(state.camElev) * state.camDist;
    camera.position.set(
      target.x + Math.sin(state.camAzim) * flat,
      target.y + Math.sin(state.camElev) * state.camDist,
      target.z + Math.cos(state.camAzim) * flat,
    );
    camera.near = Math.max(0.05, state.camDist / 60);
    camera.far = state.camDist * 6 + 60;
    camera.lookAt(target);
    const { width, height } = gl.domElement;
    if (state.shift === 0) camera.clearViewOffset();
    else camera.setViewOffset(width, height, -state.shift * width, 0, width, height);
    camera.updateProjectionMatrix();

    // The cup turns by itself and by dragging while `spin` is up; otherwise it comes to rest facing the camera.
    if (restTurn) {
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
    stamp.visible = state.stamp > 0.01;
    stamp.material.opacity = state.stamp;
    stamp.scale.setScalar(1.6 - 0.6 * easeOut(state.stamp));

    // The badge facing the camera sits at u = 0,25: the bar crosses the face from 0,03 to 0,47.
    print.sweepAt.value = MathUtils.lerp(0.03, 0.47, state.sweep);
    print.sweepGlow.value = Math.sin(Math.PI * state.sweep) * 0.55;

    cargo.update(state);
    // Loading: back onto the lane and up to the deck, then forward into the box; then away with the truck.
    const lift = easeInOut(Math.min(1, state.load / 0.42));
    const slide = easeInOut(Math.max(0, (state.load - 0.42) / 0.58));
    const away = -easeInOut(state.drive) * 80;
    cargo.group.position.set(
      -slide * (PALLET_SIZE.x + 3.2) + away,
      lift * (TRUCK.deck + 0.36),
      lift * (LANE_Z - PALLET_CENTRE.z),
    );

    truck.group.visible = state.truck > 0.001;
    const truckX = PARK_X + (1 - easeOut(state.truck)) * 70 + away;
    truck.group.position.set(truckX, 0, LANE_Z);
    truck.setDoors(easeInOut(state.door));
    truck.roll(truckX);

    pool.position.set(target.x, -0.37, target.z);
    pool.scale.setScalar(state.camDist * 1.5);
    cupShadow.visible = state.box < 0.5;
    cupShadow.position.set(0, 0.002, 0);
    cupShadow.scale.setScalar(1.5);
    const built = easeOut(Math.min(1, state.pallet * 2));
    cargoShadow.visible = state.box > 0.2 && state.load < 0.3;
    cargoShadow.material.opacity = 0.75 * (1 - state.load / 0.3);
    cargoShadow.position.set(
      PALLET_CENTRE.x * built,
      built * -0.36 + 0.001,
      PALLET_CENTRE.z * built,
    );
    cargoShadow.scale.set(
      MathUtils.lerp(3.4, PALLET_SIZE.x * 1.75, built),
      MathUtils.lerp(3.4, PALLET_SIZE.z * 1.75, built),
      1,
    );
    truckShadow.visible = truck.group.visible;
    truckShadow.position.set(truckX - (TRUCK.length + TRUCK.cab) / 2, 0.001, LANE_Z);
    truckShadow.scale.set((TRUCK.length + TRUCK.cab) * 1.7, TRUCK.width * 2.1, 1);
  };

  return {
    frame: (state, delta) => apply(state, delta),
    drawArtwork(ink, shopName) {
      drawCupArtwork(artwork.canvas, ink, shopName);
      artwork.texture.needsUpdate = true;
    },
    drawLabel(name) {
      drawCartonLabel(label.canvas, name);
      label.texture.needsUpdate = true;
    },
    snapshot(state, width, back) {
      const height = Math.round(width / 1.6);
      const grown = entrance;
      entrance = 1;
      apply({ ...state, shift: 0 }, 0, true);
      // No pool of light in a picture: cut by the frame, its edge would show on the page.
      pool.visible = false;
      gl.render(scene, camera);
      pool.visible = true;
      const source = gl.domElement;
      const cropWidth = Math.min(source.width, source.height * 1.6);
      const cropHeight = cropWidth / 1.6;
      const out = document.createElement("canvas");
      out.width = width;
      out.height = height;
      out
        .getContext("2d")
        ?.drawImage(
          source,
          (source.width - cropWidth) / 2,
          (source.height - cropHeight) / 2,
          cropWidth,
          cropHeight,
          0,
          0,
          width,
          height,
        );
      entrance = grown;
      apply(back, 0);
      gl.render(scene, camera);
      return out.toDataURL("image/webp", 0.9);
    },
    dispose() {
      scene.remove(root);
      root.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
          material.map?.dispose();
          material.dispose();
        }
      });
    },
  };
}
