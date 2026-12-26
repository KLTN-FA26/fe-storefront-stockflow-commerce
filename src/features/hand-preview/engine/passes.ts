import { LIMB_COUNT } from "./hand";
import { SHADE } from "./shade";

/**
 * The picture is put together in a few passes, all at the camera's own size and only enlarged at the very end, so the thing
 * in the hand is never sharper than the hand. Here: where the hand is by its bones, and which colours it and the room have.
 * The exact edge is found in `edge.ts`, the thing is laid into the picture in `join.ts`.
 *
 * The camera's texture comes as the camera gives it: first row on top and not mirrored. `seenAt` turns it.
 */

export const QUAD = /* glsl */ `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** How far from a bone the hand is still looked for, in radii of the finger. */
const REACH = 1.9;
/** So far before the paper is the skin of a finger that lies on it, at its sides, millimetres. */
const RISEN = 6;
/**
 * How many times larger than from an arm's length the hand is seen; a centimetre of it is 25 pixels there. The bones are as
 * much further off, in pixels, and the camera's grain is as coarse on a hand whose edge is so much longer.
 */
export const LARGER = "clamp(uClose / 25.0, 1.0, 2.5)";
/** Where the forearm lies is only guessed: a place on it counts as near its skin at best, and the colours have to say the rest. */
const GUESSED = 0.95;

export const COMMON = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uSeen;
uniform vec2 uSize;
uniform vec4 uRect; // the part of the picture with the hand and the thing in it: left, bottom, right, top; nothing was drawn beside it
#define REACH ${REACH.toFixed(1)}
/** A picture's own pixels: none of them has smaller copies, and saying so lets the loops round this stay loops. */
vec4 pick(sampler2D picture, vec2 uv) { return textureLod(picture, uv, 0.0); }
vec3 seenAt(vec2 uv) { return pick(uSeen, vec2(1.0 - uv.x, 1.0 - uv.y)).rgb; }
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
/** Brightness and two colour differences: skin differs from a room more in colour than in brightness. */
vec3 feel(vec3 c) { float y = dot(c, vec3(0.299, 0.587, 0.114)); return vec3(y, (c.r - y) * 0.713, (c.b - y) * 0.564); }
bool within(vec2 uv) { return all(greaterThan(uv, uRect.xy)) && all(lessThan(uv, uRect.zw)); }
/** What was found at a place, or that there was nothing to find. A hand does not end at the picture's border, but goes on as it is there. */
vec4 foundAt(sampler2D found, vec2 uv, vec4 nothing) {
  vec2 at = clamp(uv, 0.5 / uSize, 1.0 - 0.5 / uSize);
  return within(at) ? pick(found, at) : nothing;
}
/** What the bones say of a place, see LIMBS_PASS; far from the hand where nothing was drawn. */
vec4 bonesAt(sampler2D bones, vec2 uv) { return foundAt(bones, uv, vec4(0.0, 0.0, 1.0, 1.0)); }
/** How far a place is from the hand's bones, in radii: 0 on one, 1 at the skin; fingers that touch flow together. */
float farOf(vec4 bones) { return REACH * (1.0 - log2(exp2(10.0 * bones.r) + exp2(10.0 * bones.g) - 1.0) / 10.0); }
/** Straight out of the hand: the bones say along which line, their distance to which side of it. */
vec2 outOf(sampler2D bones, sampler2D sides, vec2 uv) {
  vec2 step5 = 5.0 / uSize;
  vec2 up = vec2(
    farOf(bonesAt(bones, uv + vec2(step5.x, 0.0))) - farOf(bonesAt(bones, uv - vec2(step5.x, 0.0))),
    farOf(bonesAt(bones, uv + vec2(0.0, step5.y))) - farOf(bonesAt(bones, uv - vec2(0.0, step5.y))));
  vec2 twice = pick(sides, uv).xy;
  float angle = 0.5 * atan(twice.y, twice.x + 1e-9);
  vec2 way = vec2(cos(angle), sin(angle));
  return dot(way, up) < 0.0 ? -way : way;
}
`;

/** What tells skin from walls and shirts: its colour, which the light read off this very hand knows. */
export const SKIN = /* glsl */ `
uniform vec3 uTint; // the hand's own colour, its red being one
/** How far a colour has gone from the hand's own towards white, grey and blue: nothing at the hand's own, one at grey. */
float greyness(vec3 seen) {
  vec3 c = toLinear(seen) + 0.004;
  vec2 off = (c.gb / c.r - uTint.gb) / max(1.0 - uTint.gb, 0.15);
  return 0.5 * (off.x + off.y);
}
/** How much of it is burnt out to white, and so has no colour to tell. */
float burntAt(vec3 seen) { return smoothstep(0.9, 0.98, max(seen.r, max(seen.g, seen.b))); }
/** Skin burns out to white by way of a pale red, never of blue or green: such a white is a wall's. */
float warmAt(vec3 seen) { return smoothstep(-0.02, 0.0, seen.r - 0.5 * (seen.g + seen.b)); }
`;

/**
 * Where the hand is, from its limbs alone. Answers first: how near a finger IN FRONT of the thing is and how near one behind
 * or beside it (one on the bone, nothing at REACH), and how far it is to the outside of the hand, in pixels as from an arm's
 * length, 64 being one, with the forearm and without; then across which line the nearest limbs lie, as a doubled angle, and
 * how much of its light the hand keeps here.
 */
export const LIMBS_PASS = /* glsl */ `
${COMMON}
${SHADE}
#define LIMBS ${2 * LIMB_COUNT}
uniform int uCount; // the holding hand's limbs first, then the other's
uniform vec4 uFrom[LIMBS]; // pixels from the top left, millimetres away, radius in pixels
uniform vec4 uTo[LIMBS];
uniform sampler2D uDepth;
uniform vec2 uRange;
uniform float uFocal;
uniform float uTuck; // so many millimetres nearer than it is the hand counts as before the thing
uniform float uClose; // so many pixels are a centimetre of the hand
layout(location = 0) out vec4 bones;
layout(location = 1) out vec4 sides;
void main() {
  vec2 at = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  // a little beyond its outline the thing still counts as there, or what lies behind it would be cut out along its pixels
  float raw = pick(uDepth, vUv).r;
  for (int i = 0; i < 4; i++) {
    vec2 way = 3.0 * vec2(i < 2 ? 1.0 : -1.0, i % 2 == 0 ? 1.0 : -1.0) / uSize;
    raw = min(raw, pick(uDepth, vUv + way).r);
  }
  float wall = uRange.x * uRange.y / (uRange.y - raw * (uRange.y - uRange.x));
  float front = 0.0, back = 0.0, outside = 64.0, armless = 64.0, larger = ${LARGER};
  vec2 across = vec2(0.0);
  vec4 skinAt = vec4(0.0); // the way out of the skin and how deep it lies, the nearest limbs counting most
  float weights = 0.0;
  for (int i = 0; i < uCount; i++) {
    vec2 a = uFrom[i].xy;
    vec2 ab = uTo[i].xy - a;
    float h = clamp(dot(at - a, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0);
    float r = mix(uFrom[i].w, uTo[i].w, h);
    vec2 off = (at - a - h * ab) / r;
    float d = length(off);
    bool arm = i % ${LIMB_COUNT} == ${LIMB_COUNT - 1};
    float beyond = (d - 1.0) * r / larger;
    outside = min(outside, beyond);
    if (!arm) armless = min(armless, beyond);
    if (d > REACH) continue;
    float deep = mix(uFrom[i].z, uTo[i].z, h);
    float skin = deep - r * deep / uFocal * sqrt(max(1.0 - d * d, 0.0));
    float near = exp2(10.0 * (1.0 - max(d, arm ? ${GUESSED} : 0.0) / REACH)) - 1.0;
    float ahead = smoothstep(-4.0, 3.0, wall + uTuck - skin);
    front += near * ahead;
    back += near * (1.0 - ahead);
    across += near * vec2(off.x * off.x - off.y * off.y, -2.0 * off.x * off.y) / max(d * d, 1e-4);
    // what is only on its way out of the paper is not in the dark of the thing's inside
    skin = mix(skin, min(skin, wall - ${RISEN.toFixed(1)}), ahead);
    // limbs flow into each other here, or their ends would show as arcs in the shade
    float weight = exp2(clamp((uFrom[0].z - skin) / 12.0, -40.0, 40.0)) * (1.0 - smoothstep(0.3, 1.6, d));
    skinAt += weight * vec4(off.x, -off.y, sqrt(max(1.0 - d * d, 0.0)) + 0.25, skin);
    weights += weight;
  }
  bones = vec4(log2(1.0 + front) / 10.0, log2(1.0 + back) / 10.0, vec2(outside, armless) / 64.0);
  sides = vec4(across / max(length(across), 1e-4), 1.0, 0.0);
  if (weights > 1e-6) {
    float deep = skinAt.w / weights;
    vec2 aside = (at - 0.5 * uSize) / uFocal * deep;
    sides.b = shadeAt(vec3(aside.x, -aside.y, -deep), normalize(skinAt.xyz));
    sides.a = 1.0 - smoothstep(1.0, 1.5, REACH * (1.0 - max(bones.r, bones.g)));
  }
}
`;

/**
 * The colours of the hand and of what is not the hand, gathered for each place from its own neighbourhood: means and means of
 * squares, with how much of either there is; how much of the hand is burnt out or not; and the shade on the hand, to smooth it.
 */
export const GATHER_PASS = /* glsl */ `
${COMMON}
${SKIN}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uRoom;
layout(location = 0) out vec4 handMean;
layout(location = 1) out vec4 handSquare;
layout(location = 2) out vec4 roomMean;
layout(location = 3) out vec4 roomSquare;
vec2 squares(vec3 c) { return vec2(c.x * c.x, 0.5 * dot(c.yz, c.yz)); }
void main() {
  vec4 bones = pick(uBones, vUv);
  vec4 sides = pick(uSides, vUv);
  vec3 seen = seenAt(vUv);
  vec3 c = feel(seen);
  float hand = 1.0 - smoothstep(0.5, 0.7, farOf(bones));
  // the bones are not good to a pixel: a wall between two fingers must not pass for a colour of the hand
  float burnt = burntAt(seen);
  float clear = hand * (0.02 + (1.0 - burnt) * (1.0 - smoothstep(0.45, 0.8, greyness(seen))));
  // a wall that the bones reach over is no proof that the lamp has burnt out the skin
  vec4 kept = pick(uRoom, vUv);
  vec3 off = abs(seen - kept.rgb);
  float known = smoothstep(0.1, 0.4, kept.a) * (1.0 - smoothstep(0.02, 0.05, max(off.r, max(off.g, off.b))));
  burnt *= warmAt(seen) * (1.0 - 0.8 * known);
  // the forearm is mostly behind the thing, and lighter or darker than the fingers before it: it counts as room
  float room = smoothstep(0.1, 0.2, bones.a);
  handMean = vec4(c, 1.0) * clear;
  handSquare = vec4(squares(c) * clear, hand, sides.b * sides.a);
  roomMean = vec4(c, 1.0) * room;
  roomSquare = vec4(squares(c) * room, hand * burnt, sides.a);
}
`;

/** Spreads what was gathered over about fifteen pixels, first across and then down. */
export const SPREAD_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
uniform sampler2D uD;
uniform vec2 uStep;
layout(location = 0) out vec4 a;
layout(location = 1) out vec4 b;
layout(location = 2) out vec4 c;
layout(location = 3) out vec4 d;
void main() {
  a = b = c = d = vec4(0.0);
  for (int i = -8; i <= 8; i++) {
    float w = exp(-float(i * i) / 28.0);
    vec2 uv = vUv + float(i) * uStep;
    if (!within(uv)) continue;
    a += w * pick(uA, uv);
    b += w * pick(uB, uv);
    c += w * pick(uC, uv);
    d += w * pick(uD, uv);
  }
}
`;
