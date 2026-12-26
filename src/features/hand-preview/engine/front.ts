import { COMMON } from "./passes";

/** Which part of a finger's side is looked at, in radii from its bone, and in how many places. */
const LOOKED = { from: 0.25, to: 1.3, places: 24 } as const;
const STEP = (LOOKED.to - LOOKED.from) / (LOOKED.places - 1);
/** From here on out of the bones there is no other finger right beside this one. */
const FREE = 0.95;

/**
 * Where a finger before the thing ends when more of the hand lies behind the two: there is skin on either side, and the bones
 * are not good to a few pixels, so a strip of the palm would show beside the finger, before the thing that hides it. But the
 * finger's own side can mostly be seen as a step in the shade of the skin. Answers how far from the bone it is, in radii, and
 * whether there was a side to look for; then which way out of the finger it lies, as long as a pixel is in radii.
 */
export const FRONT_PASS = /* glsl */ `
${COMMON}
#define PLACES ${LOOKED.places}
uniform sampler2D uBones;
uniform sampler2D uCut;
out vec4 fragColor;
/** How far a place is from the limbs before the thing alone, in radii. */
float aheadAt(vec2 uv) { return REACH * (1.0 - bonesAt(uBones, uv).r); }
/** How fast that grows, where on one side it may leap: at the thing's outline all of the hand begins to be before it. */
float growth(float before, float here, float after) {
  float a = here - before, b = after - here;
  return abs(a) < abs(b) ? a : b;
}
void main() {
  fragColor = vec4(0.0);
  vec4 bones = pick(uBones, vUv);
  float ahead = REACH * (1.0 - bones.r), behind = REACH * (1.0 - bones.g);
  if (ahead < 0.2 || ahead > 1.6 || behind > 1.6) return;
  vec2 d = 3.0 / uSize;
  vec2 up = vec2(
    growth(aheadAt(vUv - vec2(d.x, 0.0)), ahead, aheadAt(vUv + vec2(d.x, 0.0))),
    growth(aheadAt(vUv - vec2(0.0, d.y)), ahead, aheadAt(vUv + vec2(0.0, d.y)))) / 3.0;
  float steep = length(up);
  if (steep < 0.004) return;
  vec2 way = up / steep;
  vec2 along = vec2(-way.y, way.x) * 3.0 / uSize;
  vec2 pace = way * ${STEP.toFixed(4)} / steep / uSize;
  vec2 start = vUv + way * (${LOOKED.from.toFixed(2)} - ahead) / steep / uSize;

  vec2 c[PLACES];
  float last = 0.0;
  int count = PLACES;
  bool open = false;
  for (int i = 0; i < PLACES; i++) {
    vec2 at = start + pace * float(i);
    float off = aheadAt(at);
    // the whole hand ends here, or the thing does, beyond whose outline there is nothing to hide
    if (i > 2 && (off < last - 0.2 || (within(at) && pick(uCut, at).r < 0.0))) {
      // but a slit between two fingers has its sides already
      for (int j = 1; j < 9; j++) if (off >= last - 0.2 && aheadAt(at + pace * float(j)) < last - 0.02) return;
      open = true;
      count = i;
      break;
    }
    // another finger before the thing, right beside this one
    if (off < last - 0.004 && last < ${FREE.toFixed(2)}) return;
    open = open || off > ${FREE.toFixed(2)};
    last = max(last, off);
    vec3 seen = (feel(seenAt(at)) + feel(seenAt(at + along)) + feel(seenAt(at - along))) / 3.0;
    c[i] = vec2(seen.x, 1.5 * (seen.y - seen.z));
  }
  if (!open) return;

  // how unlike the skin is a little further in and a little further out
  float step3[PLACES];
  for (int k = 0; k < count; k++) {
    int in1 = max(k - 2, 0), in2 = max(k - 3, 0), out1 = min(k + 1, count - 1), out2 = min(k + 2, count - 1);
    vec2 off = abs(c[in1] + c[in2] - c[out1] - c[out2]) * 0.5;
    step3[k] = off.x + off.y;
  }
  // on the way out of the bone the finger ends at the first such step, or where a finger mostly does
  float sum = 0.0, left = 1.0, at = 0.0;
  for (int k = 0; k < count; k++) {
    at = ${LOOKED.from.toFixed(2)} + ${STEP.toFixed(4)} * (float(k) - 0.5);
    float own = step3[k];
    bool most = own >= step3[max(k - 1, 0)] && own >= step3[max(k - 2, 0)] && own >= step3[min(k + 1, count - 1)] && own >= step3[min(k + 2, count - 1)];
    float ends = (most ? 0.9 * smoothstep(0.03, 0.12, own) : 0.0) * smoothstep(0.25, 0.55, at);
    ends = max(ends, 0.4 * smoothstep(0.6, 1.1, at));
    sum += left * ends * at;
    left *= 1.0 - ends;
  }
  fragColor = vec4(sum + left * (at + ${STEP.toFixed(4)}), 1.0, up);
}
`;
