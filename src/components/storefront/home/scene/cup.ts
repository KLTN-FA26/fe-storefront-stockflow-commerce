import {
  BufferAttribute,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { MATERIALS } from "./palette";

/**
 * The 12oz paper cup (model M1), one unit tall: 90 mm across the top, 60 mm across the base, 110 mm high, the same
 * measures as `scripts/make-sample-glb.mjs`. Built in code so the opening screen waits for no file; a `.glb` can take
 * its place by returning the same shape from `buildCup` - a group whose printed part uses the print material.
 */
const HEIGHT = 1;
const TOP_R = 45 / 110;
const BOTTOM_R = 30 / 110;
/** The printed band stops 8 mm above the base and 6 mm under the rim. */
const BAND_FROM = 8 / 110;
const BAND_TO = 1 - 6 / 110;
const WALL = 0.008;
/** The floor of a paper cup sits above its foot. */
const FLOOR = 0.07;

const radiusAt = (y: number) => BOTTOM_R + (TOP_R - BOTTOM_R) * (y / HEIGHT);
const ring = (y: number, inset = 0) => new Vector2(radiusAt(y) - inset, y);

/** With the group at this turn the badge of the print faces the camera; the other badge is half a turn on. */
export const CUP_REST_TURN = -Math.PI / 2;

export interface PrintMaterial {
  material: MeshPhysicalMaterial;
  /** 0 to 1: how far round the cup the print shows; the rest is blank paper. */
  reveal: { value: number };
  /** The light bar of the sample check: where it is across the face (in u), and how bright. */
  sweepAt: { value: number };
  sweepGlow: { value: number };
}

export interface CupPaper {
  /** The outer wall where nothing is printed, and the rolled rim. */
  paper: MeshPhysicalMaterial;
  /** The PE-lined inside: a little glossier, darker towards the floor. */
  inside: MeshStandardMaterial;
}

/**
 * Coated cup paper: mostly rough, with the thin PE coat showing as a soft second highlight, and fibre you only see
 * when the light grazes it. That pair of highlights is what stops it reading as plastic.
 */
export function createCupPaper(fibre: Texture): CupPaper {
  const paper = new MeshPhysicalMaterial({
    color: MATERIALS.paper,
    roughness: 0.62,
    clearcoat: 0.22,
    clearcoatRoughness: 0.42,
    normalMap: fibre,
    normalScale: new Vector2(0.16, 0.16),
  });
  const inside = new MeshStandardMaterial({
    color: MATERIALS.paperInside,
    roughness: 0.38,
    side: DoubleSide,
    vertexColors: true,
  });
  return { paper, inside };
}

/**
 * The printed wall's material: the artwork, wiped on round the cup by `reveal`. Ink lies on the coat and is a touch
 * glossier than bare paper; the glue seam shows as a hairline; the light bar adds to the emitted light so the bloom
 * of the set picks it up.
 */
export function createPrintMaterial(artwork: Texture, fibre: Texture): PrintMaterial {
  const reveal = { value: 1 };
  const sweepAt = { value: 0 };
  const sweepGlow = { value: 0 };
  const paper = new Color(MATERIALS.paper);
  const material = new MeshPhysicalMaterial({
    map: artwork,
    color: MATERIALS.paper,
    roughness: 0.6,
    clearcoat: 0.22,
    clearcoatRoughness: 0.42,
    normalMap: fibre,
    normalScale: new Vector2(0.16, 0.16),
  });
  material.customProgramCacheKey = () => "landing-cup-print";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReveal = reveal;
    shader.uniforms.uPaper = { value: paper };
    shader.uniforms.uSweepAt = sweepAt;
    shader.uniforms.uSweepGlow = sweepGlow;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uReveal;
        uniform vec3 uPaper;
        uniform float uSweepAt;
        uniform float uSweepGlow;
        float landingInk = 0.0;
        float landingBar = 0.0;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float blank = smoothstep(uReveal - 0.012, uReveal + 0.004, vMapUv.x) * (1.0 - step(0.9995, uReveal));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaper, blank);
        landingInk = clamp(distance(diffuseColor.rgb, uPaper) * 1.6, 0.0, 1.0);
        float seam = 1.0 - smoothstep(0.0, 0.0035, min(vMapUv.x, 1.0 - vMapUv.x));
        diffuseColor.rgb *= 1.0 - 0.1 * seam;
        float across = abs(vMapUv.x - uSweepAt + (vMapUv.y - 0.5) * 0.035);
        landingBar = 1.0 - smoothstep(0.0, 0.05, across);
        landingBar *= landingBar;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, 0.62, landingInk);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += (diffuseColor.rgb * 0.7 + 0.3) * landingBar * uSweepGlow;`,
      );
  };
  return { material, reveal, sweepAt, sweepGlow };
}

/** The inner wall and floor, shaded darker towards the bottom: the light a real cup loses inside. */
function wellGeometry(segments: number): BufferGeometry {
  const geometry = new LatheGeometry(
    [
      ring(HEIGHT - 0.012, WALL * 0.4),
      ring(HEIGHT - 0.03, WALL),
      ring(FLOOR + 0.02, WALL),
      ring(FLOOR, WALL + 0.012),
      new Vector2(0, FLOOR),
    ],
    segments,
  );
  const position = geometry.getAttribute("position");
  const shade = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const depth = Math.min(1, Math.max(0, (position.getY(index) - FLOOR) / (HEIGHT - FLOOR)));
    const light = 0.42 + 0.58 * depth * depth;
    shade.set([light, light, light], index * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(shade, 3));
  return geometry;
}

/** The rim: paper rolled outwards into a bead. */
function rimGeometry(segments: number, tube: number): BufferGeometry {
  const geometry = new TorusGeometry(radiusAt(HEIGHT - 0.016) + 0.006, 0.0165, tube, segments);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, HEIGHT - 0.016, 0);
  return geometry;
}

/** The unprinted paper of the outer wall: the foot under the band, the collar over it, the recessed underside. */
function blankGeometry(segments: number, tube: number): BufferGeometry {
  const parts = [
    new LatheGeometry([ring(0.004), ring(BAND_FROM)], segments),
    new LatheGeometry([ring(BAND_TO), ring(HEIGHT - 0.02)], segments),
    new LatheGeometry(
      [
        new Vector2(0, FLOOR - 0.012),
        new Vector2(BOTTOM_R - 0.02, FLOOR - 0.012),
        new Vector2(BOTTOM_R - 0.014, 0),
        new Vector2(BOTTOM_R - 0.004, 0),
        ring(0.004),
      ],
      segments,
    ),
    rimGeometry(segments, tube),
  ];
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

const bandGeometry = (segments: number) =>
  new LatheGeometry([ring(BAND_FROM), ring(BAND_TO)], segments);

export function buildCup(print: MeshPhysicalMaterial, paper: CupPaper, segments = 128): Group {
  const group = new Group();
  // The printed band: u runs once round the cup, v from the band's lower edge to its upper edge.
  const band = new Mesh(bandGeometry(segments), print);
  band.name = "print:BODY";
  const blank = new Mesh(blankGeometry(segments, 16), paper.paper);
  const well = new Mesh(wellGeometry(segments), paper.inside);
  for (const mesh of [band, blank, well]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** The cups of the stacks: the same cup with fewer segments, three draw calls for all of them. */
export function buildCupInstances(
  print: MeshPhysicalMaterial,
  paper: CupPaper,
  count: number,
): InstancedMesh[] {
  const meshes = [
    new InstancedMesh(bandGeometry(40), print, count),
    new InstancedMesh(blankGeometry(40, 8), paper.paper, count),
    new InstancedMesh(wellGeometry(40), paper.inside, count),
  ];
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return meshes;
}
