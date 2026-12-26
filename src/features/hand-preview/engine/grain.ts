import { MathUtils } from "three";

/**
 * A camera covers its picture with grain, and what is laid into the picture has to have the same, or it looks like plastic.
 * The pattern was measured on bare walls in a bright and in a dim room: how strong it is for patches of every size, and how
 * that goes with the brightness of the wall.
 */

/** A camera's grain against the usual one: the sand of single pixels, the soft patches, and these in colour. */
export type Grain = { sand: number; soft: number; colour: number };

/** What a room under the usual grain shows of it in a small picture where that is flat, in brightness and in red; and its sand, see `sandOf`. Of 255. */
export const USUAL: Grain = { soft: 1.27, colour: 1.85, sand: 0.58 };

/** The usual grain is that of a middle grey. It falls by so much on the way from dark to bright. */
const FALLS = { from: 1.45, by: 0.9 } as const;
/** Below this brightness it runs out, for black has none; and from here on up to white all but this share of it does. */
const BLACK = 0.2;
const WHITE = { from: 0.85, left: 0.15 } as const;

/** How much of the grain something has that is this bright, 0 to 1. */
export function grainOn(bright: number): number {
  const dark = MathUtils.smoothstep(bright, 0, BLACK);
  const white = MathUtils.smoothstep(bright, WHITE.from, 1);
  return dark * (FALLS.from - FALLS.by * bright) * MathUtils.lerp(1, WHITE.left, white);
}

/** The same for the shader, and the pattern itself. */
export const GRAIN = /* glsl */ `
uniform vec3 uGrain; // the camera's grain against the usual one: its sand, its soft patches, and these in colour
uniform float uBeat; // every picture has its own
vec3 hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
vec3 grainAt(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y) - 0.5;
}
/** The grain of a middle grey here. Each of its patterns is turned its own way, or their rows would show. */
vec3 grainHere() {
  vec2 at = vUv * uSize + uBeat * vec2(37.0, 17.0);
  float bright = 3.9 * uGrain.x * grainAt(at / 1.15).x + 6.9 * uGrain.y * grainAt(mat2(0.8, 0.6, -0.6, 0.8) * at / 5.4 + 91.0).x;
  vec2 colour = uGrain.z * vec2(7.3, 8.1) * grainAt(mat2(0.6, 0.8, -0.8, 0.6) * at / 7.0 + 211.0).xy;
  return vec3(bright + 1.4 * colour.x, bright - 0.71 * colour.x - 0.34 * colour.y, bright + 1.77 * colour.y) / 255.0;
}
float grainOn(float y) {
  return smoothstep(0.0, ${BLACK.toFixed(2)}, y) * (${FALLS.from.toFixed(2)} - ${FALLS.by.toFixed(2)} * y) * mix(1.0, ${WHITE.left.toFixed(2)}, smoothstep(${WHITE.from.toFixed(2)}, 1.0, y));
}
/** A colour of the screen, under so much of the grain. */
vec3 grainy(vec3 c, float much) { return clamp(c + much * grainOn(dot(c, vec3(0.299, 0.587, 0.114))) * grainHere(), 0.0, 1.0); }
`;
