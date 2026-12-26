import { RIM } from "./edge";
import { COMMON, SKIN } from "./passes";

/** How much darker skin is right where the thing lies on it. */
const CREASE = 0.4;
/** The little light between two fingers has come through both of them, and is redder than their skin. */
const REDDER = "vec3(1.0, 0.72, 0.85)";

/** Puts the thing into the picture. */
export const JOIN_PASS = /* glsl */ `
${COMMON}
${SKIN}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uEdge;
uniform sampler2D uEven;     // how visible an edge would be at a place, see edge.ts
uniform sampler2D uSoftEdge; // the same edge as soft as the camera makes every edge, and so is the thing
uniform sampler2D uThing;
uniform sampler2D uGaps;   // where a bright wall shines through between two fingers, see gaps.ts
uniform float uShow;
uniform float uSoft;      // how far the camera spreads a point, pixels
uniform vec2 uMove;       // how far the thing goes while the shutter is open, pixels, at uMiddle
uniform vec4 uMoveBy;     // and how that changes to the right and upwards
uniform vec2 uMiddle;
uniform vec4 uThingRect;  // the part of the picture with the thing in it
uniform vec3 uGrain;      // the camera's grain against the usual one: its sand, its soft patches, and these in colour
uniform float uBeat;
uniform float uClose;     // so many pixels are a centimetre of the hand
out vec4 fragColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float grainAt(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y) - 0.5;
}
float lumaOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** Beside this part of the picture there is nothing of the thing, but what was left there by an earlier picture. */
bool nearThing(vec2 uv) { return all(greaterThan(uv, uThingRect.xy)) && all(lessThan(uv, uThingRect.zw)); }
/** The thing on its way while the shutter is open. */
vec4 movedAt(vec2 uv, vec2 move, int many) {
  if (many < 2) return pick(uThing, uv);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < many; i++) sum += pick(uThing, uv + move * (float(i) / float(many - 1) - 0.5));
  return sum / float(many);
}
/** The thing as this camera would see it: its colours are softer still than its brightness. */
vec4 thingAt(vec2 uv, vec2 move) {
  bool still = length(move * uSize) < 0.7;
  vec4 near = movedAt(uv, move, still ? 1 : 13);
  if (near.a < 1e-4) return vec4(0.0);
  vec4 wide = near * 0.36;
  for (int i = 0; i < 4; i++) {
    vec2 way = vec2(i < 2 ? 1.0 : -1.0, i % 2 == 0 ? 1.0 : -1.0) * (1.0 + uSoft) / uSize;
    wide += 0.16 * movedAt(uv + way, move, still ? 1 : 5);
  }
  return vec4(max(wide.rgb * lumaOf(near.rgb) / max(lumaOf(wide.rgb), 1e-4), 0.0), near.a);
}
/** The pattern of the camera's grain here, as measured on rooms: a little sand, more of soft patches, and these in colour too. */
vec3 grainHere() {
  vec2 at = vUv * uSize + uBeat * vec2(37.0, 17.0);
  float bright = 3.6 * uGrain.x * grainAt(at / 1.15) + 9.9 * uGrain.y * grainAt(at / 4.3 + 91.0);
  vec2 colour = 7.0 * uGrain.z * vec2(grainAt(at / 4.6 + 211.0), grainAt(at / 4.9 + 331.0));
  return vec3(bright + 1.4 * colour.x, bright - 0.71 * colour.x - 0.34 * colour.y, bright + 1.77 * colour.y) / 255.0;
}
/** How much of it something this bright has. */
float grainOn(float y) { return mix(0.45, 1.0, smoothstep(0.0, 0.28, y)) * (1.0 - 0.9 * smoothstep(0.7, 0.96, y)); }
/** A camera's film: straight up to the lights, then rounding off. */
vec3 film(vec3 c) { return mix(c, 1.0 - exp(-(c - 0.6) / 0.4) * 0.4, step(0.6, c)); }

/** Skin that the thing keeps the light from. Where the lamp had burnt it out to white, its colour and its grain come back as the light goes. */
vec3 shaded(vec3 skin, float left, vec3 grain) {
  float burnt = smoothstep(0.5, 0.9, skin.b) * min(2.0 * (1.0 - left), 1.0);
  vec3 own = mix(skin, uTint * 1.1 * max(skin.r, skin.g), burnt) * left;
  if (burnt < 0.02) return own;
  vec3 seen = toScreen(own);
  return toLinear(clamp(seen + burnt * grain * grainOn(dot(seen, vec3(0.299, 0.587, 0.114))), 0.0, 1.0));
}
vec4 edgeAt(vec2 uv) { return foundAt(uEdge, uv, vec4(0.0, 0.0, 1.0, 1.0)); }
/** How close by the thing's outline runs: a half right at it, nothing some four pixels off. */
float meets(vec2 uv) {
  if (!nearThing(uv)) return 0.0;
  float sum = 0.0;
  for (int i = 0; i < 16; i++) {
    float turn = 0.7854 * float(i) + (i < 8 ? 0.0 : 0.3927);
    sum += pick(uThing, uv + (i < 8 ? 1.9 : 4.2) * vec2(cos(turn), sin(turn)) / uSize).a;
  }
  return sum / 16.0;
}
/**
 * How much of the light beside the skin's edge is the skin's: the camera mixes it into the last pixels, and a bright line runs
 * along some edges. Where the thing takes the light from the hand, this has to go dark with it, or it shines as an outline.
 */
float rimAt(vec3 seen, vec4 edge) {
  vec2 outward = outOf(uBones, uSides, vUv) / uSize;
  float inside = 0.0, skin = 0.0, behind = 0.0, most = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 at = vUv - outward * (2.5 + 2.0 * float(i));
    float w = edgeAt(at).g;
    inside = max(inside, w);
    skin += w * lumaOf(toLinear(seenAt(at)));
    most += w;
  }
  if (inside < 0.02) return 0.0;
  skin /= most;
  most = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 at = vUv + outward * (4.0 + 2.0 * float(i));
    float light = lumaOf(toLinear(seenAt(at))), w = 1.0 - 0.98 * edgeAt(at).g;
    behind += w * light;
    most += w;
  }
  behind /= most;
  float here = lumaOf(seen);
  float line = smoothstep(0.04, 0.16, here - behind);
  float mixed = clamp((here - behind) * skin / max((skin - behind) * here, 1e-4), 0.0, 1.0);
  return inside * (1.0 - edge.g) * max(line, mixed * smoothstep(1.25, 1.8, skin / max(behind, 1e-3)));
}
/**
 * How much this is the skin of the hand, too, beside what was found of it: the bones do not say how far the heel of a hand
 * reaches. Where the hand is like the places beside it, with no edge to be seen between them, its shade has to run out
 * softly, or it would leave a light patch with a hard edge.
 */
float goesOn() {
  // without the grain, or it would be seen as blotches in the shade
  vec3 own = feel(seenAt(vUv));
  for (int i = 0; i < 8; i++) own += feel(seenAt(vUv + (i % 2 == 0 ? 2.5 : 5.0) * vec2(cos(0.7854 * float(i)), sin(0.7854 * float(i))) / uSize));
  own /= 9.0;
  float coarse = clamp(max(uGrain.y, uGrain.z), 1.0, 3.0);
  float hand = 0.0, all = 0.5;
  for (int i = 0; i < 20; i++) {
    float turn = 2.4 * float(i);
    vec2 way = 0.24 * uClose * sqrt(float(i) + 0.5) * vec2(cos(turn), sin(turn)) / uSize;
    if (!within(vUv + way)) continue;
    vec3 off = (feel(seenAt(vUv + way)) - own) / (coarse * vec3(0.1, 0.025, 0.025));
    float edge = max(pick(uEven, vUv + 0.35 * way).g, pick(uEven, vUv + 0.75 * way).g);
    float like = exp(-0.5 * dot(off, off)) * (1.0 - smoothstep(0.06, 0.14, edge / coarse));
    hand += like * pick(uEdge, vUv + way).g;
    all += like;
  }
  return smoothstep(0.05, 0.45, hand / all);
}
/**
 * Whether there is only a slit here between two fingers: beside one finger half of what lies around is hand, more of it the
 * further inside this is, between two nearly all of it. Light hardly gets into it, neither onto the thing nor onto the
 * fingers' sides.
 */
float slitAt(vec2 uv, float inside) {
  float around = 0.0;
  for (int i = 0; i < 16; i++) {
    float turn = 0.7854 * float(i) + (i < 8 ? 0.0 : 0.3927);
    around += pick(uSoftEdge, uv + (i < 8 ? 5.0 : 11.0) * vec2(cos(turn), sin(turn)) / uSize).r;
  }
  return smoothstep(mix(0.56, 0.86, inside), mix(0.86, 1.0, inside), around / 16.0);
}
/**
 * A finger's colour near its edge. Into the last pixels the camera has mixed the room: there it is the skin from right
 * beside it. The camera's colours are coarser than its brightness, and the room's reach further in: a white wall leaves a
 * grey rim round a finger, a blue shirt a blue one. So the colour comes from the middle of the finger, the brightness stays.
 * What is soft tells how much of the finger is here, and how far inside this is, one being some five pixels in.
 */
vec3 fingerAt(vec3 seen, vec2 soft, float slit) {
  if (soft.r < 0.004) return seen;
  vec2 inward = -outOf(uBones, uSides, vUv) / uSize;
  // it begins well inside and grows towards the edge, or a line would show where it begins
  float deep = 0.0;
  for (int i = 1; i <= 5; i++) deep += 0.2 * edgeAt(vUv - inward * 2.6 * float(i)).r;
  if (min(deep, soft.g) > 0.995) return seen;
  // from here inwards it is all skin
  float clear = 0.4 + ${(RIM / 1.2).toFixed(2)} * uSoft + 3.0 * uSoft * (0.5 - soft.r);
  vec3 own = seen * (soft.g + 1e-3);
  float all = soft.g + 1e-3;
  for (int i = 0; i < 3; i++) {
    vec2 at = vUv + inward * (clear + 1.5 * float(i));
    vec4 there = edgeAt(at);
    float w = there.r * there.a * there.a * (1.0 - soft.g) * exp2(-float(i));
    own += w * toLinear(seenAt(at));
    all += w;
  }
  own /= all;
  vec3 skin = vec3(0.0);
  all = 1e-3;
  for (int i = 1; i <= 4; i++) {
    vec2 at = vUv + inward * (2.0 + 2.5 * float(i));
    vec4 there = edgeAt(at);
    float w = there.r * there.a * float(i);
    skin += w * toLinear(seenAt(at));
    all += w;
  }
  float bright = lumaOf(own) / max(lumaOf(skin / all), 1e-3);
  // a speck of wall that was left in the notch between two fingers would shine there: a notch is rather dark
  float most = mix(1.25, 0.88, max(smoothstep(0.45, 0.8, greyness(toScreen(own))), slit));
  bright = bright < 0.8 * most ? bright : most * (1.0 - 0.2 * exp(-(bright / most - 0.8) / 0.2));
  bright *= 1.0 - 0.3 * slit * (1.0 - soft.g);
  return mix(own, skin / all * bright, (1.0 - min(deep, soft.g)) * min(all, 1.0));
}

void main() {
  vec2 away = vUv * uSize - uMiddle;
  vec2 move = (uMove + uMoveBy.xy * away.x + uMoveBy.zw * away.y) / uSize;
  vec4 thing = vec4(0.0);
  if (uShow > 0.0 && nearThing(vUv)) thing = uShow * thingAt(vUv, move);

  vec4 edge = edgeAt(vUv);
  vec3 seen = toLinear(seenAt(vUv));
  vec2 soft = thing.a > 0.0 ? pick(uSoftEdge, vUv).ra : edge.ra;
  float cover = soft.r;
  float left = mix(1.0, edge.b, uShow);
  float slit = thing.a > 0.0 && soft.g < 0.995 ? slitAt(vUv, soft.g) : 0.0;
  vec3 finger = fingerAt(seen, soft, slit);
  vec3 crease = uTint * ${REDDER};
  crease /= lumaOf(crease);
  if (cover * thing.a > 0.0 && within(vUv)) {
    vec2 gap = pick(uGaps, vUv).rg;
    finger = mix(finger, crease * gap.g * lumaOf(finger), gap.r);
  }
  vec3 grain = grainHere();
  finger = shaded(finger, left, grain);
  if (left < 0.97 && thing.a < 1.0) {
    float skin = min(edge.g + rimAt(seen, edge), 1.0);
    if (skin < 0.99 && within(vUv)) skin = max(skin, goesOn());
    // hardly any light finds its way in between where they touch
    float crease = 1.0 - ${CREASE.toFixed(2)} * 2.0 * meets(vUv) * smoothstep(0.95, 0.75, left);
    seen = mix(seen, shaded(seen, left, grain) * crease, skin);
  }

  vec3 paper = film(thing.rgb / max(thing.a, 1e-3)) * mix(vec3(1.0), 0.35 * crease, slit);
  paper = toScreen(paper);
  paper = toLinear(clamp(paper + grain * grainOn(dot(paper, vec3(0.299, 0.587, 0.114))), 0.0, 1.0));
  vec3 under = mix(seen, paper, thing.a);
  fragColor = vec4(toScreen(mix(under, finger, cover * step(0.001, thing.a))), 1.0);
}
`;

/** Enlarges the finished picture to the screen, filling it (Catmull-Rom, which keeps edges as crisp as they came). */
export const SCREEN_PASS = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uPicture;
uniform vec2 uSize;
uniform vec2 uCrop;
out vec4 fragColor;
void main() {
  vec2 at = ((vUv - 0.5) * uCrop + 0.5) * uSize;
  vec2 base = floor(at - 0.5) + 0.5;
  vec2 f = at - base;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 p0 = (base - 1.0) / uSize;
  vec2 p3 = (base + 2.0) / uSize;
  vec2 p12 = (base + w2 / w12) / uSize;
  vec3 sum = texture(uPicture, vec2(p0.x, p0.y)).rgb * w0.x * w0.y + texture(uPicture, vec2(p12.x, p0.y)).rgb * w12.x * w0.y
    + texture(uPicture, vec2(p3.x, p0.y)).rgb * w3.x * w0.y + texture(uPicture, vec2(p0.x, p12.y)).rgb * w0.x * w12.y
    + texture(uPicture, vec2(p12.x, p12.y)).rgb * w12.x * w12.y + texture(uPicture, vec2(p3.x, p12.y)).rgb * w3.x * w12.y
    + texture(uPicture, vec2(p0.x, p3.y)).rgb * w0.x * w3.y + texture(uPicture, vec2(p12.x, p3.y)).rgb * w12.x * w3.y
    + texture(uPicture, vec2(p3.x, p3.y)).rgb * w3.x * w3.y;
  fragColor = vec4(clamp(sum, 0.0, 1.0), 1.0);
}
`;
