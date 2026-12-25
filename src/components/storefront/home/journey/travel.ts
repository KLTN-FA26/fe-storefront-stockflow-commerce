import { fetchPicture } from "./film";
import { quiet } from "./idle";
import { openLens } from "./lens";

/**
 * The first leg of the camera's way: along one long table top, out of the cafe into the dark beside it, where the design
 * office is. Both photographs show a table edge at the same height, so the two tables are one.
 *
 * The pictures are not slid. The camera moves by one distance, and every line of the frame moves by what that distance
 * is worth at its depth: the rooms behind the table least, the table's far edge a little more, the boards under the
 * lens most. Each frame is gathered over the time a shutter is open, so what goes by fast is drawn out along the way
 * it goes, and nothing is when the camera stands.
 *
 * Plain WebGL on a canvas inside the cafe's picture; one frame per `draw`, nothing runs by itself.
 */

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D from;
uniform sampler2D to;
uniform float lower;   // how much lower the second picture has the table's edge
uniform float way;     // how far the camera has gone, 0 to 1
uniform float shutter; // how much of the way goes by while the shutter is open
out vec4 colour;
const float EDGE = 0.614;
const float HORIZON = 0.36;
const float ROOM = 1.2;  // the way between the two pictures, in their own widths, at the rooms' depth
const float TABLE = 1.34; // the same at the table's far edge
const int TAPS = 28;

vec3 film(vec3 c) { return pow(c, vec3(2.2)); }
float mirror(float x) { return 1.0 - abs(mod(x, 2.0) - 1.0); }

// Between the two pictures either goes on as its own reflection and lets the other come: the way there has no edge, and
// both of its ends are the photographs as they are.
vec3 along(float x, float all, float level) {
  if (x <= 1.0) return film(textureLod(from, vec2(x, uv.y), level).rgb);
  vec3 next = film(textureLod(to, vec2(mirror(x - all), uv.y + lower), level).rgb);
  if (x >= all) return next;
  vec3 last = film(textureLod(from, vec2(mirror(x), uv.y), level).rgb);
  return mix(last, next, smoothstep(1.0, all, x));
}

vec3 frame(float gone, float blur) {
  float level = log2(max(1.0, blur * 2880.0 / float(TAPS) * 1.6));
  // The table: a plane going away to the horizon, so a line of it moves by its distance from there.
  float all = uv.y < EDGE ? ROOM : TABLE * (uv.y - HORIZON) / (EDGE - HORIZON);
  return along(uv.x + gone * all, all, level);
}

void main() {
  vec3 c = vec3(0.0);
  if (shutter < 0.0004) c = frame(way, 0.0);
  else {
    float deep = max(1.0, (uv.y - HORIZON) / (EDGE - HORIZON));
    for (int i = 0; i < TAPS; i++) {
      float open = (float(i) + 0.5) / float(TAPS) - 0.5;
      c += frame(clamp(way + open * shutter, 0.0, 1.0), shutter * ROOM * deep);
    }
    c /= float(TAPS);
  }
  float dust = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5;
  colour = vec4(pow(c, vec3(1.0 / 2.2)) + dust / 255.0, 1.0);
}`;

/** The second photograph's table edge stands this much lower than the first one's, in shares of the height. */
export const EDGE_OFFSET = 0.011;

export interface Travel {
  /** `way`: 0 to 1 from the first place to the second; `shutter`: how much of it one frame takes in. */
  draw(pose: { way: number; shutter: number }): void;
  /** Draws a frame of the middle of the way, for a canvas that is not seen. */
  rehearse(): void;
  dispose(): void;
}

/** Null when WebGL 2 or one of the pictures is not to be had: the second picture then dissolves in. */
export async function mountTravel(
  canvas: HTMLCanvasElement,
  from: string,
  to: string,
  {
    gone,
    calm,
    lost,
  }: {
    /** Asked once the pictures are here: a journey taken down meanwhile must not touch the canvas of the next one. */
    gone: () => boolean;
    /** Nothing moves: the moment to hand a picture over. */
    calm: () => boolean;
    /** The graphics memory was taken away. */
    lost: () => void;
  },
): Promise<Travel | null> {
  const images = await Promise.all([fetchPicture(from), fetchPicture(to)]).catch(() => null);
  if (gone()) return null;
  const lens = images && (await openLens(canvas, FRAGMENT));
  if (!lens) return null;
  canvas.addEventListener("webglcontextlost", lost, { once: true });
  // A strip at a time: a whole picture is more than a frame's work.
  const next = () => quiet(calm);
  await lens.lay("from", images[0], next);
  await lens.lay("to", images[1], next);
  if (gone()) {
    lens.dispose();
    return null;
  }
  return {
    draw: ({ way, shutter }) => lens.draw({ way, shutter, lower: EDGE_OFFSET }),
    rehearse: () => lens.rehearse({ way: 0.5, shutter: 0.02, lower: EDGE_OFFSET }),
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      lens.dispose();
    },
  };
}
