import { LANDING_ASSETS } from "../data/landing-assets";
import { openLens, picture } from "./lens";

/**
 * The leg through the finished-goods warehouse: the camera goes down the aisle between the racks, stops, then turns
 * to one bay and goes up to a carton in it, which is the carton the next picture scans.
 *
 * The aisle is not a picture made bigger. Its photograph looks straight down one vanishing point, so it is laid back
 * on the room it was taken in - floor, roof, the faces of the two racks - and every point of the frame is traced to
 * where the camera, now further in, would see that room: the near bays go by, the far end hardly grows.
 */

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D aisle;
uniform sampler2D carton;
uniform float ahead;     // how far the camera has gone down the aisle, 0 to 1
uniform float close;     // and from there up to the carton, 0 to 1
uniform float aheadOpen; // how much of either goes by while the shutter is open
uniform float closeOpen;
out vec4 colour;

const vec2 AIM = vec2(0.305, 0.447); // the aisle's vanishing point, at the lens's own height
// The room round the lens, in heights of the lens over the floor (across: in the picture's own width).
const float RIGHT = 2.98;
const float LEFT = 0.37;
const float ROOF = 2.2;
const float WAY = 3.0;
const vec2 THIS = vec2(0.756, 0.474); // the carton gone up to, where the camera stops; and in the next picture
const vec2 THAT = vec2(0.44, 0.47);
const float CLOSER = 4.6;             // how much larger it is there
const float ARRIVE = 1.06;            // the scale the next picture takes over at
const int TAPS = 22;

vec3 film(vec3 c) { return pow(c, vec3(2.2)); }
float inside(vec2 p, float soft) {
  vec2 d = min(p, 1.0 - p);
  return smoothstep(0.0, soft, min(d.x, d.y));
}
float lod(float travelled) { return log2(max(1.0, travelled * 2880.0 / float(TAPS) * 1.5)); }

vec3 down(vec2 at, float f, float open) {
  vec2 d = at - AIM;
  float side = d.x > 0.0 ? RIGHT / max(d.x, 1e-4) : LEFT / max(-d.x, 1e-4);
  float level = d.y > 0.0 ? 1.0 / max(d.y, 1e-4) : ROOF / max(-d.y, 1e-4);
  float z = min(min(side, level), 60.0);
  float from = z + f;
  vec2 seen = AIM + d * (z / from);
  return film(textureLod(aisle, seen, lod(open * WAY * length(d) * z / (from * from))).rgb);
}

vec3 up(float p, float open) {
  // One point of the frame stands still while everything runs out from it, evenly: each moment as much again.
  float whole = CLOSER * ARRIVE;
  float s = pow(whole, p);
  vec2 rest = 0.5 + (THAT - 0.5) * ARRIVE;
  vec2 still = (rest - THIS * whole) / (1.0 - whole);
  vec2 d = (uv - still) / s;
  vec2 at = still + d;
  float speed = open * log(whole) * length(d);
  vec3 c = down(at, WAY, 0.0);
  if (speed > 0.0004) c = mix(c, down(at, WAY, speed / WAY), 0.5);
  vec2 next = THAT + (at - THIS) * CLOSER;
  float there = inside(next, mix(0.36, 0.02, smoothstep(0.55, 0.95, p))) * smoothstep(0.3, 0.68, p);
  if (there > 0.0) c = mix(c, film(textureLod(carton, next, lod(speed * CLOSER)).rgb), there);
  return c;
}

void main() {
  vec3 c = vec3(0.0);
  bool second = close > 0.0;
  float open = second ? closeOpen : aheadOpen;
  float at = second ? close : ahead;
  int taps = open < 0.0004 ? 1 : TAPS;
  // Every point starts its row of taps elsewhere, so they never show as copies of an edge.
  float shake = taps == 1 ? 0.5 : fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < taps; i++) {
    float t = clamp(at + ((float(i) + shake) / float(taps) - 0.5) * open, 0.0, 1.0);
    c += second ? up(t, open) : down(uv, t * WAY, open);
  }
  c /= float(taps);
  float dust = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5;
  colour = vec4(pow(c, vec3(1.0 / 2.2)) + dust / 255.0, 1.0);
}`;

/** The scale the carton's own picture stands at when it takes over from this one. */
export const CARTON_SCALE = 1.06;

export interface Aisle {
  draw(pose: { ahead: number; close: number; aheadOpen: number; closeOpen: number }): void;
  dispose(): void;
}

/** Null when WebGL 2 or a picture is not to be had: the aisle's plain photograph then stands in. */
export async function mountAisle(
  canvas: HTMLCanvasElement,
  gone: () => boolean,
): Promise<Aisle | null> {
  const images = await Promise.all([
    picture(LANDING_ASSETS.P4.src),
    picture(LANDING_ASSETS.P9.src),
  ]).catch(() => null);
  if (gone() || !images) return null;
  const lens = openLens(canvas, FRAGMENT);
  if (!lens) return null;
  lens.show("aisle", images[0]);
  lens.show("carton", images[1]);
  return { draw: (pose) => lens.draw(pose), dispose: () => lens.dispose() };
}
