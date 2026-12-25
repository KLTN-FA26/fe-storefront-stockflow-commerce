import * as THREE from "three";

import { AXLES, BOX, BOX_HEIGHT, BOX_LENGTH, RIM_HOLES, RIMS, SCALE, SHIFT } from "./measures";

/**
 * The truck's one material. The model is one mesh with one picture (it comes from an image-to-3D service), so what is
 * paint, glass, grille, tyre and rim is told apart here, by where it is on the truck and by how dark the picture has it;
 * and the shop's mark is laid on the side of its box (livery.ts).
 */

const number = (value: number) => value.toFixed(4);
const pair = (...values: readonly number[]) => values.map(number).join(", ");

const PLACES = `
varying vec3 vAt;
uniform sampler2D livery;
const vec2 FRONT_AXLE = vec2(${pair(AXLES.front, AXLES.radius)});
const vec2 REAR_AXLE = vec2(${pair(AXLES.rear, AXLES.radius)});
const vec2 SIDE_FROM = vec2(${pair(BOX.front, BOX.bottom)});
const vec2 SIDE = vec2(${pair(BOX_LENGTH, BOX_HEIGHT)});
const float SLAT = ${number(0.0635)};
const float ROUND = ${number(RIM_HOLES.count / (2 * Math.PI))};`;

const COLOURS = `#include <map_fragment>
vec4 tBlur = texture2D(map, vMapUv, 3.0);
float lumB = dot(mix(tBlur.rgb, texture2D(map, vMapUv, 1.0).rgb, 0.6), vec3(.299,.587,.114));
float dark = 1.0 - smoothstep(0.09, 0.14, lumB);
float light = smoothstep(0.16, 0.24, lumB);
float low = 1.0 - smoothstep(1.0, 1.1, vAt.y);
float onCab = 1.0 - smoothstep(${pair(BOX.front - 0.036, BOX.front + 0.036)}, vAt.x);
float fromFront = distance(vAt.xy, FRONT_AXLE);
float inWheel = 1.0 - smoothstep(${pair(AXLES.radius - 0.01, AXLES.radius + 0.015)}, min(fromFront, distance(vAt.xy, REAR_AXLE)));
// The inside of the cab's arch, behind the wheel, lies in the dark.
float arch = (1.0 - inWheel) * (1.0 - smoothstep(0.8, 0.9, fromFront)) * (1.0 - smoothstep(0.9, 0.97, abs(vAt.z)));
arch *= max(onCab, step(vAt.y, SIDE_FROM.y));
// Bare metal are the rims and the rails along the box's foot. The cab is painted down to its bumper.
float metal = max(inWheel, low * (1.0 - onCab));
float shiny = onCab * smoothstep(0.74, 0.8, vAt.y) * max(1.0 - low, 1.0 - smoothstep(-2.8, -2.72, vAt.x));
// Black plastic: the grille between the headlamps, and what the mirrors stand on at the cab's corners.
float grille = dark * (1.0 - smoothstep(-3.25, -3.2, vAt.x)) * smoothstep(0.74, 0.76, vAt.y) * (1.0 - smoothstep(1.2, 1.24, vAt.y));
float foot = step(1.005, abs(vAt.z)) * (1.0 - smoothstep(-3.175, -3.16, vAt.x)) * smoothstep(1.34, 1.35, vAt.y) * (1.0 - smoothstep(1.56, 1.57, vAt.y));
float glass = dark * shiny * (1.0 - grille);
float tyre = dark * low * (1.0 - shiny);
float rimm = light * metal * (1.0 - arch);
vec2 spoke = vAt.xy - vec2(vAt.x < 0.0 ? ${pair(RIMS.front)} : ${pair(RIMS.rear)}, ${pair(RIMS.high)});
float turn = fract(atan(spoke.y, spoke.x) * ROUND) - 0.5;
float hole = 1.0 - smoothstep(${pair(RIM_HOLES.radius - 0.004, RIM_HOLES.radius + 0.004)}, length(vec2(length(spoke) - ${pair(RIM_HOLES.out)}, turn / ROUND * ${pair(RIM_HOLES.out)})));
hole *= rimm * inWheel;
rimm *= 1.0 - hole;
float paint = light * (1.0 - metal) * (1.0 - arch) * (1.0 - foot);
// What the model's picture has painted in at the panels' edges looks melted: on the cab the paint is one tone.
diffuseColor.rgb = mix(diffuseColor.rgb, mix(tBlur.rgb, vec3(0.56), onCab * 0.75), paint * 0.75);
float lp = dot(diffuseColor.rgb, vec3(.299,.587,.114));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lp) * vec3(0.98,1.0,1.03), paint * 0.6);
diffuseColor.rgb *= mix(1.0, 0.45, glass) * mix(1.0, 0.7, tyre) * mix(1.0, 0.02, arch) * mix(1.0, 0.5, rimm) * mix(1.0, 0.03, hole);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), foot);
// The grille's slats, their upper faces towards the light. Too far off to be told apart they are one tone.
float slat = fract((vAt.y - 0.757) / SLAT);
float fine = clamp(fwidth(vAt.y) / SLAT, 0.0, 1.0);
float shows = smoothstep(0.42 - fine, 0.42 + fine, slat) * (1.0 - smoothstep(0.94 - fine, 0.94 + fine, slat));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(mix(0.004, 0.05, mix(shows, 0.5, smoothstep(0.3, 0.6, fine)))), grille);
vec4 mark = texture2D(livery, (vAt.xy - SIDE_FROM) / SIDE);
diffuseColor.rgb = mix(diffuseColor.rgb, mark.rgb, mark.a * step(1.1, vAt.z) * (1.0 - onCab) * step(SIDE_FROM.y, vAt.y));`;

const SURFACES = `#include <metalnessmap_fragment>
roughnessFactor = clamp(roughnessFactor, 0.45, 0.9);
metalnessFactor = 0.0;
roughnessFactor = mix(roughnessFactor, mix(0.34, 0.5, onCab), paint);
roughnessFactor = mix(roughnessFactor, 0.04, glass);
roughnessFactor = mix(roughnessFactor, 0.93, max(tyre, arch));
roughnessFactor = mix(roughnessFactor, 0.55, max(grille, foot));
roughnessFactor = mix(roughnessFactor, 0.46, rimm);
metalnessFactor = mix(metalnessFactor, 0.6, rimm);`;

const COAT = `#include <lights_physical_fragment>
// Not even a rough surface shines where no light comes.
material.specularColor *= 1.0 - arch;
material.specularColorBlended *= 1.0 - arch;
material.specularF90 *= 1.0 - arch;
#ifdef USE_CLEARCOAT
material.clearcoat *= clamp(paint * mix(1.0, 0.3, onCab) + glass, 0.0, 1.0);
#endif`;

/** Puts those regions into the shader three has written for the material. */
export function regions(shader: THREE.WebGLProgramParametersWithUniforms, livery: THREE.Texture) {
  shader.uniforms.livery = { value: livery };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\nvAt = position * ${number(SCALE)} + vec3(${pair(...SHIFT)});`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${PLACES}`)
    .replace("#include <map_fragment>", COLOURS)
    .replace("#include <metalnessmap_fragment>", SURFACES)
    .replace("#include <lights_physical_fragment>", COAT);
}

/** The material, with the pictures the model came with. */
export function paintOf(source: THREE.MeshStandardMaterial, livery: THREE.Texture, sharp: number) {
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
  for (const picture of [paint.map, paint.normalMap, paint.roughnessMap])
    if (picture) picture.anisotropy = sharp;
  paint.onBeforeCompile = (shader) => regions(shader, livery);
  return paint;
}
