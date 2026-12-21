import {
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector2,
  type Texture,
} from "three";

import { MATERIALS } from "./palette";

/**
 * The 12oz paper cup (model M1), one unit tall: 90 mm across the top, 60 mm across the base, 110 mm high, the same
 * measures as `scripts/make-sample-glb.mjs`. Built in code so the opening screen waits for no file; a `.glb` can take
 * its place by returning the same shape from `buildCup` - a group whose printed part uses `printMaterial`.
 */
const HEIGHT = 1;
const TOP_R = 45 / 110;
const BOTTOM_R = 30 / 110;
/** The printed band stops 8 mm above the base and 6 mm under the rim. */
const BAND_FROM = 8 / 110;
const BAND_TO = 1 - 6 / 110;
const WALL = 0.008;

const radiusAt = (y: number) => BOTTOM_R + (TOP_R - BOTTOM_R) * (y / HEIGHT);
const ring = (y: number, inset = 0) => new Vector2(radiusAt(y) - inset, y);

/** With the group at this turn the badge of the print faces the camera; the other badge is half a turn on. */
export const CUP_REST_TURN = -Math.PI / 2;

export interface PrintMaterial {
  material: MeshStandardMaterial;
  /** 0 to 1: how far round the cup the print shows; the rest is blank paper. */
  reveal: { value: number };
  /** The light bar of the sample check: where it is across the face (in u), and how bright. */
  sweepAt: { value: number };
  sweepGlow: { value: number };
}

/** The printed wall's material: the artwork, wiped on round the cup by `reveal`. */
export function createPrintMaterial(artwork: Texture): PrintMaterial {
  const reveal = { value: 1 };
  const sweepAt = { value: 0 };
  const sweepGlow = { value: 0 };
  const paper = new Color(MATERIALS.paper);
  const material = new MeshStandardMaterial({ map: artwork, roughness: 0.72, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReveal = reveal;
    shader.uniforms.uPaper = { value: paper };
    shader.uniforms.uSweepAt = sweepAt;
    shader.uniforms.uSweepGlow = sweepGlow;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uReveal;\nuniform vec3 uPaper;\nuniform float uSweepAt;\nuniform float uSweepGlow;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float blank = smoothstep(uReveal - 0.012, uReveal + 0.004, vMapUv.x) * (1.0 - step(0.9995, uReveal));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaper, blank);
        float bar = 1.0 - smoothstep(0.0, 0.045, abs(vMapUv.x - uSweepAt));
        diffuseColor.rgb += vec3(bar * bar * uSweepGlow);`,
      );
  };
  return { material, reveal, sweepAt, sweepGlow };
}

export function buildCup(print: MeshStandardMaterial, segments = 128): Group {
  const paper = new MeshStandardMaterial({ color: MATERIALS.paper, roughness: 0.85 });
  const inside = new MeshStandardMaterial({
    color: MATERIALS.paperInside,
    roughness: 0.5,
    side: DoubleSide,
  });
  const group = new Group();
  // The printed band: u runs once round the cup, v from the band's lower edge to its upper edge.
  const band = new Mesh(new LatheGeometry([ring(BAND_FROM), ring(BAND_TO)], segments), print);
  band.name = "print:BODY";
  const foot = new Mesh(new LatheGeometry([ring(0), ring(BAND_FROM)], segments), paper);
  const collar = new Mesh(
    new LatheGeometry([ring(BAND_TO), ring(HEIGHT - 0.012)], segments),
    paper,
  );
  const rim = new Mesh(
    new TorusGeometry(radiusAt(HEIGHT - 0.014) + 0.004, 0.015, 12, segments),
    paper,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = HEIGHT - 0.014;
  // The inner wall, down to a floor that sits a little above the base, as a real cup's does.
  const well = new Mesh(
    new LatheGeometry(
      [ring(HEIGHT - 0.014, WALL), ring(0.07, WALL), new Vector2(0, 0.07)],
      segments,
    ),
    inside,
  );
  group.add(band, foot, collar, rim, well);
  return group;
}

/** The light cup the stacks are made of: two draw calls for all of them. */
export function buildCupInstances(
  print: MeshStandardMaterial,
  count: number,
): { body: InstancedMesh; well: InstancedMesh } {
  const inside = new MeshStandardMaterial({
    color: MATERIALS.paperInside,
    roughness: 0.6,
    side: DoubleSide,
  });
  // The whole outer wall carries the print here (a little stretched): at this size the blank foot does not read.
  const body = new InstancedMesh(new LatheGeometry([ring(0), ring(HEIGHT)], 28), print, count);
  const well = new InstancedMesh(
    new LatheGeometry(
      [ring(HEIGHT), ring(HEIGHT, WALL), ring(0.07, WALL), new Vector2(0, 0.07)],
      28,
    ),
    inside,
    count,
  );
  body.frustumCulled = false;
  well.frustumCulled = false;
  return { body, well };
}
