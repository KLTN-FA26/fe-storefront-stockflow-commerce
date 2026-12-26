import { COMMON, LARGER, SKIN } from "./passes";

/**
 * The exact edge of the hand. The bones say about where it is; the colours say the rest: a pixel is either like the hand
 * round here, or like what the room showed at this very place before the hand came, or like the room right beside the hand.
 */

/** One sigma squared of a colour that ought to be the same: brightness and the two colour differences. */
const HAND_LEAST = "vec3(0.004, 0.0002, 0.0002)";
const ROOM_LEAST = "vec3(0.0016, 0.00012, 0.00012)";
const BURNT = "vec3(0.002, 0.0002, 0.0002)";
const KEPT = "vec3(0.0008, 0.00006, 0.00006)";
const BESIDE = "vec3(0.0012, 0.00008, 0.00008)";

/** The camera mixes the room into this many pixels of the hand's edge and sharpens them: a dark line, a bright one beside it. */
export const RIM = 2.6;
/** How much an edge in the picture speaks for the hand to end there, against what the pixels' colours say. */
const SEEN_EDGE = "10.0";
/** What speaks against a hand that begins only beside its bone: the bones are rarely that far off. */
const BESIDE_BONE = "16.0";
/** How many steps the end of the hand is looked for, either way. */
const STEPS = 13;
/** Pixels: a notch in the side of a finger narrower than this is none. */
const NOTCH = 15;
/** Beyond this a pixel is not hand or room any more surely than another. */
export const SURE = "4.0";

/**
 * How unlike the hand and what lies behind it are where they begin to be told apart and where they are; below that how much
 * is still heard of what the colours say, and how fast, a pixel, it speaks against the hand to go on beyond its bones.
 */
const ALIKE = { from: "1.5", to: "6.0", heard: "0.3", pull: "0.5" } as const;

/** Where to look for the room beside the hand: pixels further out than where it surely begins, and to the side. */
const AROUND = [
  [0, 0], [9, 0], [18, 6], [28, -6], [3, -10], [3, 10], [8, -24],
  [8, 24], [4, -42], [4, 42], [14, -60], [14, 60], [24, -34], [24, 34],
] as const; // prettier-ignore

/**
 * For each pixel by itself: how much speaks for hand, against it where negative; then its brightness and its colour, and how
 * much the picture changes here on the way out of the hand.
 */
export const SCORE_PASS = /* glsl */ `
${COMMON}
${SKIN}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uRoom;
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
uniform sampler2D uD;
uniform float uClose; // so many pixels are a centimetre of the hand
out vec4 fragColor;
const vec2 AROUND[${AROUND.length}] = vec2[](${AROUND.map(([x, y]) => `vec2(${x}, ${y})`).join(", ")});
/** How unlike a colour is to one that is known with this spread (a likelihood's logarithm, times minus two). */
float unlike(vec3 c, vec3 to, vec3 wide) { vec3 d = c - to; return dot(d * d / wide, vec3(1.0)) + log(wide.x * wide.y * wide.z); }
/** How wide the colours round here spread, from their mean and their mean squares. */
vec3 spreadOf(vec2 squares, vec3 mean, vec3 least) {
  return max(squares - vec2(mean.x * mean.x, 0.5 * dot(mean.yz, mean.yz)), 0.0).xyy + least;
}
void main() {
  vec4 bones = pick(uBones, vUv);
  float far = farOf(bones);
  fragColor = vec4(-9.0, 0.0, 0.0, 0.0);
  if (far > REACH - 0.02) return;
  vec3 seen = seenAt(vUv);
  vec3 c = feel(seen);
  vec2 way = outOf(uBones, uSides, vUv);
  vec2 along = vec2(-way.y, way.x);

  // a room may show anything, a hand hardly a colour that it does not show close by, and never a wall's grey or a shirt's blue
  float grey = greyness(seen);
  // the dark line between two fingers has a colour of its own, but it is a shade of skin
  float like = mix(1.0, 8.0, smoothstep(0.1, 0.5, grey)), look = 0.0;
  vec4 hand = pick(uA, vUv);
  vec4 more = pick(uB, vUv);
  vec4 rest = pick(uD, vUv);
  vec3 handAt = hand.rgb / max(hand.a, 1e-4);
  vec3 handWide = spreadOf(more.xy / max(hand.a, 1e-4), handAt, ${HAND_LEAST});
  if (hand.a > 0.002) like = min(like, unlike(c, handAt, handWide));
  like += 24.0 * smoothstep(0.55, 1.0, grey) * smoothstep(0.006, 0.03, toLinear(seen).g);
  // white may be skin that the lamp has burnt out, where it has done so close by, and what is nearly white has kept some of
  // its colour; rather too little of the hand than a halo
  float burnt = rest.z / max(more.z, 1e-4);
  if (c.x > 0.88 && more.z > 0.002 && burnt > 0.03) {
    vec2 own = hand.a > 0.002 ? handAt.yz : vec2(0.0);
    vec2 left = own * clamp(dot(c.yz, own) / max(dot(own, own), 1e-5), 0.0, 1.0);
    like = min(like, unlike(c, vec3(1.0, left), ${BURNT}) - 2.0 * log(burnt) + 5.0 + 12.0 * (1.0 - warmAt(seen)));
  }

  vec4 room = pick(uC, vUv);
  vec3 roomAt = room.rgb / max(room.a, 1e-4);
  vec3 roomWide = spreadOf(rest.xy / max(room.a, 1e-4), roomAt, ${ROOM_LEAST});
  float near = room.a > 0.004 ? unlike(c, roomAt, roomWide) : 0.0;
  // an arm or a face behind the hand: its colours say nothing, only the grain would speak, so the bones have to
  vec3 apart = handAt - roomAt;
  float same = hand.a > 0.002 && room.a > 0.004 ? 1.0 - smoothstep(${ALIKE.from}, ${ALIKE.to}, dot(apart * apart / (handWide + roomWide), vec3(1.0))) : 0.0;
  vec4 kept = pick(uRoom, vUv);
  look = min(look, kept.a > 0.3 ? near + 6.0 : near);
  if (kept.a > 0.3) look = min(look, unlike(c, feel(kept.rgb), ${KEPT}));
  float begins = (14.0 - 64.0 * bones.a) * ${LARGER};
  for (int i = 0; i < ${AROUND.length}; i++) {
    vec2 to = vUv + (way * (begins + AROUND[i].x) + along * AROUND[i].y) / uSize;
    if (bonesAt(uBones, to).a > 0.14 && all(greaterThan(to, vec2(0.0))) && all(lessThan(to, vec2(1.0))))
      look = min(look, 1.5 + unlike(c, feel(seenAt(to)), ${BESIDE}));
  }
  float says = clamp(0.5 * (look - like), -12.0, 7.0);
  vec3 inner = feel(seenAt(vUv - 1.3 * way / uSize)), outer = feel(seenAt(vUv + 1.3 * way / uSize));
  float jump = abs(outer.x - inner.x) + 1.5 * abs(outer.y - outer.z - inner.y + inner.z);
  float bone = (1.0 - far) * (far < 1.0 ? 8.0 : 16.0);
  // but what is nothing like the hand is not grain, and on the bones themselves the colours have the last word
  same *= smoothstep(-7.0, -4.0, says) * smoothstep(0.95, 1.05, far);
  bone = mix(bone, min(bone, -${ALIKE.pull} * 64.0 * bones.a), same);
  fragColor = vec4(says * mix(1.0, ${ALIKE.heard}, same) + clamp(bone, -9.0, 7.0), c.x, c.y - c.z, jump);
}
`;

/**
 * What the pixels say together along the finger's side, not across it: so the edge is as smooth as skin and as sharp as the
 * camera. Answers how much speaks for hand, how visible an edge would be here, and how far it is from the bones.
 */
export const EVEN_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uScore;
uniform float uClose; // so many pixels are a centimetre of the hand
out vec4 fragColor;
void main() {
  float far = farOf(pick(uBones, vUv));
  fragColor = vec4(-9.0, 0.0, far, 1.0);
  if (far > REACH - 0.02) return;
  vec2 way = outOf(uBones, uSides, vUv);
  vec2 along = vec2(-way.y, way.x) * 1.6 * ${LARGER} / uSize;
  vec4 own = pick(uScore, vUv);
  vec2 sum = own.ra;
  float all = 1.0;
  for (int i = -5; i <= 5; i++) {
    vec2 at = vUv + along * float(i);
    if (i == 0 || !within(at)) continue;
    vec4 there = pick(uScore, at);
    // those of another colour, across a notch between two fingers, hardly count
    vec2 off = (there.gb - own.gb) / vec2(0.25, 0.1);
    float w = exp(-0.074 * float(i * i) - 0.5 * dot(off, off));
    sum += w * there.ra;
    all += w;
  }
  fragColor.rg = sum / all;
}
`;

/**
 * Where the hand ends. On the way from the bone out of it there is one such place: the one that agrees best with all the
 * pixels on this way, and where the camera shows an edge if it shows one anywhere near. So no speck of the room is ever
 * taken for hand, nor a speck of the hand for room. Where the pixels are sure of it, the bone itself may lie beside the
 * hand, which then begins further out. Answers how surely this is hand, and how surely it is well inside.
 */
export const CUT_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uEven;
out vec4 fragColor;
/** What an edge that can be seen adds for a cut at it. */
float seenEdge(float a, float b) { return ${SEEN_EDGE} * smoothstep(0.05, 0.2, max(a, b)); }
vec4 evenAt(vec2 uv) { return foundAt(uEven, uv, vec4(-9.0, 0.0, REACH, 1.0)); }
void main() {
  fragColor = vec4(-${SURE}, -${SURE}, 0.0, 1.0);
  if (farOf(pick(uBones, vUv)) > REACH - 0.02) return;
  // half of what the camera mixes at an edge, in one step
  vec2 outward = outOf(uBones, uSides, vUv) * ${(RIM / 2).toFixed(2)} / uSize;
  vec4 own = evenAt(vUv);

  // the hand ends right here or a little further out, or beyond the rim; or it only begins further out
  float sum = own.r, close = -1e3, beyond = -1e3, later = -1e3, run = -1e3;
  vec4 last = own;
  for (int i = 1; i <= ${STEPS}; i++) {
    vec4 next = evenAt(vUv + outward * float(i));
    // from here on it is another finger that is near
    if (next.b < last.b - 0.005) { beyond = max(beyond, sum); break; }
    float edge = seenEdge(last.g, next.g);
    float cut = sum + edge;
    if (i <= 2) close = max(close, cut); else beyond = max(beyond, cut);
    later = max(later, run + edge);
    run = max(run, edge - ${BESIDE_BONE}) + next.r;
    sum += next.r;
    last = next;
  }
  later = max(later, run);
  // or it has ended before; or it began not at the bone but on the way here
  float before = -1e3, begun = -1e3;
  sum = 0.0;
  last = own;
  for (int i = 1; i <= ${STEPS}; i++) {
    vec4 next = evenAt(vUv - outward * float(i));
    float edge = seenEdge(last.g, next.g);
    before = max(before, edge - sum);
    begun = max(begun, edge - ${BESIDE_BONE} + sum);
    if (next.b > last.b + 0.005) break;
    sum += next.r;
    last = next;
  }
  float inner = max(sum, begun);
  close += inner;
  beyond += inner;
  before = max(before + sum, later);
  fragColor.rg = clamp(vec2(max(close, beyond) - before, beyond - max(close, before)), -${SURE}, ${SURE});
}
`;

/**
 * The edge itself, its last pixels of raggedness taken off. Answers how much of a pixel is a finger in front of the thing,
 * how much is any part of the hand, how much of its light the hand keeps here, and whether this is well inside the edge.
 */
export const EDGE_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uCut;
uniform sampler2D uFront;
uniform sampler2D uGaps;
uniform sampler2D uB;
uniform sampler2D uD;
uniform float uClose; // so many pixels are a centimetre of the hand
out vec4 fragColor;
vec2 cutAt(vec2 uv) { return foundAt(uCut, uv, vec4(-${SURE})).rg; }
/** A finger's side has no notch in it that is narrower than this, only a dimple or a crease as dark as the room. */
vec2 bridged() {
  vec2 way = outOf(uBones, uSides, vUv);
  vec2 along = vec2(-way.y, way.x) * ${(NOTCH / 6).toFixed(2)} / uSize;
  vec2 best = vec2(-${SURE}), before[5];
  vec2 most = vec2(-${SURE});
  // the best on one side up to so many steps away, with the best on the other in what is left of the width
  for (int i = 0; i < 5; i++) before[i] = most = max(most, cutAt(vUv - along * float(i + 1)));
  most = vec2(-${SURE});
  for (int i = 0; i < 5; i++) {
    most = max(most, cutAt(vUv + along * float(i + 1)));
    best = max(best, min(most, before[4 - i]));
  }
  return best;
}
void main() {
  vec4 bones = pick(uBones, vUv);
  float keeps = pick(uD, vUv).a;
  float far = farOf(bones);
  // a finger may go on further than its bones were found: its shade ends there softly
  keeps = keeps > 1e-3 ? mix(pick(uB, vUv).a / keeps, 1.0, smoothstep(1.05, 1.7, far)) : 1.0;
  fragColor = vec4(0.0, 0.0, keeps, 0.0);
  if (far > REACH - 0.02) return;
  vec2 cut = pick(uCut, vUv).rg;
  float all = 1.0;
  for (int i = 0; i < 12; i++) {
    float turn = 1.0472 * float(i) + (i < 6 ? 0.0 : 0.5236);
    vec2 at = vUv + (i < 6 ? 1.3 : 2.5) * ${LARGER} * vec2(cos(turn), sin(turn)) / uSize;
    float w = i < 6 ? 0.65 : 0.2;
    cut += w * cutAt(at);
    all += w;
  }
  cut /= all;
  if (cut.r < 2.5) cut = max(cut, bridged());
  // nor has it a slit, but the end of the notch between two fingertips is none of it, see gaps.ts
  vec4 gap = pick(uGaps, vUv);
  vec2 sure = max(smoothstep(-1.0, 2.5, cut), gap.r) * (1.0 - gap.b);
  // which part of the hand it is: a finger before the thing hides what lies behind it
  float ahead = REACH * (1.0 - bones.r), behind = REACH * (1.0 - bones.g);
  float covered = 1.0 - smoothstep(0.9, 1.1, behind);
  float front = max(1.0 - smoothstep(0.92, 1.06, ahead), (1.0 - covered) * smoothstep(-0.1, 0.1, behind - ahead));
  // where more of the hand lies behind the thing the finger's own side was looked for: it runs straight on along the finger,
  // also past a place where it could not be seen
  vec4 side = pick(uFront, vUv);
  if (side.g > 1e-3) {
    float steep = length(side.ba);
    vec2 along = vec2(-side.a, side.b) / steep * 1.8 * ${LARGER} / uSize;
    vec2 mean = vec2(0.0);
    float close = 0.0, every = 0.0;
    for (int i = -9; i <= 9; i++) {
      float off = float(i) * (1.0 + 0.012 * float(i * i));
      vec2 there = foundAt(uFront, vUv + along * off, vec4(0.0)).rg;
      float w = exp(-0.07 * off * off);
      mean += (w + 0.3 * (1.0 - min(side.g, 1.0)) * exp(-0.005 * off * off)) * there.g * vec2(there.r, 1.0);
      close += w * step(1e-3, there.g);
      every += w;
    }
    front = mix(front, smoothstep(-1.2, 1.2, (mean.r / mean.g - ahead) / steep), smoothstep(0.55, 0.9, close / every));
  }
  fragColor = vec4(sure.x * front, sure.x, keeps, sure.y);
}
`;

/** Remembers the room behind the hand: what each place showed when no hand was there, and how far that can be believed. */
export const ROOM_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uBones;
uniform sampler2D uEdge;
uniform sampler2D uBefore;
uniform vec3 uGain;   // how much brighter the camera has made its picture since
uniform float uWatch; // whether it is known where the hands are, or that there are none
uniform float uFade;
out vec4 fragColor;
void main() {
  vec4 before = pick(uBefore, vUv);
  before.rgb = toScreen(clamp(toLinear(before.rgb) * uGain, 0.0, 1.0));
  vec3 now = seenAt(vUv);
  float outside = 64.0 * bonesAt(uBones, vUv).b;
  float skin = within(vUv) ? pick(uEdge, vUv).g : 0.0;
  // close to the hand only what does not look like it is taken for the room
  float free = uWatch * (outside > 45.0 ? 1.0 : outside > 14.0 ? 1.0 - smoothstep(0.02, 0.1, skin) : 0.0);
  vec3 off = abs(now - before.rgb);
  float known = step(0.05, before.a);
  float jump = smoothstep(0.05, 0.12, max(off.r, max(off.g, off.b))) * known;
  float rate = mix(1.0, max(0.25, jump), known);
  fragColor = vec4(mix(before.rgb, now, rate * free), free > 0.5 ? min(1.0, before.a * (1.0 - 0.7 * jump) + 0.25) : before.a * uFade);
}
`;
