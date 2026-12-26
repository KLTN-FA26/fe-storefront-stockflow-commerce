import { COMMON } from "./passes";

/** Which part of a finger's side is looked at, in radii from its bone, and in how many places. */
const LOOKED = { from: 0.25, to: 1.3, places: 24 } as const;
const STEP = (LOOKED.to - LOOKED.from) / (LOOKED.places - 1);
/** From here on out of the bones a finger may end; and further out than this it hardly does. */
const FREE = 0.95;
const FAR = 1.2;
/**
 * Two fingers whose bones are no further apart than twice this, in radii, touch: between them there is a crease and nothing
 * else to be seen. Answered as a side that far out that both go on up to each other.
 */
const TOUCH = 1.2;
const BEYOND = 1.7;
/** So much further on, in radii, the other finger's bone has come nearer by this much; at a finger's own bent joint it has not. */
const NEXT = { on: 0.6, nearer: 0.3 } as const;
/**
 * What an answer weighs where no step was seen and the finger is only taken to end where one mostly does, or where the room
 * begins. The further out that is, the more it may be something else that ends there.
 */
const GUESSED = { weighs: 0.2, from: 0.85, less: 8 } as const;

/**
 * Where a finger before the thing ends when more of the hand lies behind the two: there is skin on either side, and the bones
 * are not good to a few pixels, so a strip of the palm would show beside the finger, before the thing that hides it. But the
 * finger's own side can mostly be seen as a step in the shade of the skin. Answers how far from the bone it is, in radii, and
 * how sure that is, nothing if there was no side to look for; then which way out of the finger it lies, as long as a pixel is in radii.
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
  if (ahead < 0.2 || ahead > 1.85) return;
  // nothing of the hand lies behind, but an arm or a face may
  bool alone = behind > 1.85;
  vec2 d = 3.0 / uSize;
  vec2 up = vec2(
    growth(aheadAt(vUv - vec2(d.x, 0.0)), ahead, aheadAt(vUv + vec2(d.x, 0.0))),
    growth(aheadAt(vUv - vec2(0.0, d.y)), ahead, aheadAt(vUv + vec2(0.0, d.y)))) / 3.0;
  float steep = length(up);
  if (steep < 0.004) return;
  vec2 way = up / steep;
  // the camera's grain is told from a side by looking at three places along it
  vec2 along = vec2(-way.y, way.x) * clamp(0.13 / steep, 3.0, 8.0) / uSize;
  vec2 pace = way * ${STEP.toFixed(4)} / steep / uSize;
  vec2 start = vUv + way * (${LOOKED.from.toFixed(2)} - ahead) / steep / uSize;

  vec2 c[PLACES];
  float last = 0.0;
  int count = PLACES;
  bool open = false, room = false;
  for (int i = 0; i < PLACES; i++) {
    vec2 at = start + pace * float(i);
    float off = aheadAt(at);
    // the whole hand ends here, or the thing does, beyond whose outline there is nothing to hide
    room = within(at) && pick(uCut, at).r < 0.0;
    if (i > 2 && (off < last - 0.2 || room)) {
      // but a slit between two fingers has its sides already
      for (int j = 1; j < 9; j++) if (off >= last - 0.2 && aheadAt(at + pace * float(j)) < last - 0.02) return;
      open = true;
      count = i;
      break;
    }
    // another finger before the thing, right beside this one
    if (off < last - 0.004 && last < ${TOUCH.toFixed(2)}) {
      bool other = aheadAt(at + pace * ${(NEXT.on / STEP).toFixed(1)}) < last - ${NEXT.nearer.toFixed(1)};
      if (other) fragColor = vec4(${BEYOND.toFixed(2)}, 1.0, up);
      if (other || last < ${FREE.toFixed(2)}) return;
    }
    open = open || off > ${FREE.toFixed(2)};
    last = max(last, off);
    vec3 seen = (feel(seenAt(at)) + feel(seenAt(at + along)) + feel(seenAt(at - along))) / 3.0;
    c[i] = vec2(seen.x, 1.5 * (seen.y - seen.z));
  }
  if (!open) return;
  // the room beginning much further out than a finger ends says nothing about the finger
  float begins = ${LOOKED.from.toFixed(2)} + ${STEP.toFixed(4)} * float(count);
  bool there = room && begins < ${FAR.toFixed(2)};

  // a step is more than what the shade changes by on either side of it anyway: a finger grows darker towards its side all by itself
  float step3[PLACES];
  for (int k = 0; k < count; k++) {
    vec2 in1 = c[max(k - 2, 0)], out1 = c[min(k + 1, count - 1)];
    vec2 leaps = in1 - out1;
    float leap = length(leaps);
    vec2 to = leaps / max(leap, 1e-4);
    step3[k] = leap - max(0.0, max(dot(c[max(k - 5, 0)] - in1, to), dot(out1 - c[min(k + 4, count - 1)], to)));
  }
  // on the way out of the bone the finger ends at the first such step, or where a finger mostly does
  float sum = 0.0, left = 1.0, at = 0.0, told = 0.0;
  for (int k = 0; k < count; k++) {
    at = ${LOOKED.from.toFixed(2)} + ${STEP.toFixed(4)} * (float(k) - 0.5);
    float own = step3[k];
    bool most = own >= step3[max(k - 1, 0)] && own >= step3[max(k - 2, 0)] && own >= step3[min(k + 1, count - 1)] && own >= step3[min(k + 2, count - 1)];
    // that near to its bone a finger mostly goes on, but not into something far brighter: it is no lamp
    float glares = c[min(k + 1, count - 1)].x - c[max(k - 2, 0)].x;
    glares = smoothstep(0.12, 0.18, min(own, glares));
    float early = 0.25 * glares;
    float ends = (most ? 0.9 * smoothstep(0.045, 0.13, own) : 0.0) * smoothstep(0.25 - early, 0.55 - early, at);
    // before the room alone a finger ends where that begins, but for a bare arm that shines in between
    if (alone && room) ends *= glares;
    // where the room begins it is mostly the finger that ends there: a dark line right before that is its own, and so is its nail
    if (room) ends *= smoothstep(0.4 - early, 0.55 - early, at) * smoothstep(0.1, 0.25, begins - at);
    told += left * ends;
    if (!there) ends = max(ends, 0.4 * smoothstep(0.6, 1.1, at));
    sum += left * ends * at;
    left *= 1.0 - ends;
  }
  if (alone && told < 0.5) return;
  float side = sum + left * (at + ${STEP.toFixed(4)} + (there ? 0.15 : 0.0));
  float guessed = ${GUESSED.weighs.toFixed(2)} * exp(-${GUESSED.less.toFixed(1)} * max(side - ${GUESSED.from.toFixed(2)}, 0.0));
  fragColor = vec4(side, mix(guessed, 1.0, told), up);
}
`;
