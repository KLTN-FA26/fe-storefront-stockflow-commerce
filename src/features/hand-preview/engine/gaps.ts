import { COMMON, LARGER, SKIN } from "./passes";

/** Over the whole picture, and once for all of it: whether some of the room beside the hand is brighter than the hand. */
export const GAPS_QUAD = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec3 position;
in vec2 uv;
uniform sampler2D uHand; // the hand's colours and the room's, as the spreading pass left them
uniform sampler2D uWall;
uniform vec4 uRect;
out vec2 vUv;
flat out float vWhite;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
  vec2 hand = vec2(1e-3), bright = vec2(1e-3);
  for (int step = 0; step < 2; step++)
    for (int i = 0; i < 100; i++) {
      vec2 at = mix(uRect.xy, uRect.zw, (vec2(i % 10, i / 10) + 0.5) / 10.0);
      if (step == 0) {
        hand += textureLod(uHand, at, 0.0).ra;
        continue;
      }
      vec4 wall = textureLod(uWall, at, 0.0);
      if (wall.a > 0.01) bright += vec2(smoothstep(0.03, 0.12, wall.r / wall.a - hand.x / hand.y), 1.0);
    }
  vWhite = smoothstep(0.05, 0.25, bright.x / bright.y);
}
`;

/** A crease between two fingers has so much of the light that the skin beside it has. */
const CREASE = "0.4";

/**
 * Between two fingers that nearly touch, a bright wall behind them shines through a slit too narrow to find its edges. With a
 * thing in the hand nothing shines there: it is a shade of skin, and darker than the fingers. Such a slit is as grey as the
 * wall and no darker than the skin on either hand, and it lies about where the bones say that two fingers meet.
 * Answers how surely there is one, and by how much its own brightness is to be taken down; how surely this is the open end
 * of one, in the notch between two fingertips, where the thing itself is to be seen; and how deep in the crease this is.
 */
export const GAPS_PASS = /* glsl */ `
${COMMON}
${SKIN}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uCut;
uniform sampler2D uWall;
uniform sampler2D uDepth;
uniform float uClose; // so many pixels are a centimetre of the hand
flat in float vWhite;
out vec4 fragColor;
float lumaOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** The picture's light here, averaged along a slit: what the grain does to one pixel says nothing about it. */
vec3 alongAt(vec2 uv, vec2 along) {
  vec3 sum = toLinear(seenAt(uv));
  for (int i = 1; i <= 3; i++) sum += toLinear(seenAt(uv + along * 2.2 * float(i))) + toLinear(seenAt(uv - along * 2.2 * float(i)));
  return sum / 7.0;
}
/** The skin on one side of a place, up to some ten pixels off: how bright it is, and whether there is any. */
vec2 besideAt(vec2 way, vec2 along) {
  vec2 sum = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 there = seenAt(vUv + way * (3.6 + 2.2 * ${LARGER} * float(i / 2)) + along * (i % 2 == 0 ? 2.5 : -2.5));
    float w = 1.0 - smoothstep(0.25, 0.5, greyness(there));
    sum += w * vec2(lumaOf(toLinear(there)), 1.0);
  }
  return vec2(sum.x / max(sum.y, 1e-3), smoothstep(0.5, 2.5, sum.y));
}
/** Across the fingers round here: beside a joint the bones at one place alone may point anywhere. */
vec2 acrossAt() {
  vec2 twice = pick(uSides, vUv).xy;
  for (int i = 0; i < 8; i++)
    twice += pick(uSides, vUv + 9.0 * ${LARGER} * vec2(cos(0.7854 * float(i)), sin(0.7854 * float(i))) / uSize).xy;
  float angle = 0.5 * atan(twice.y, twice.x + 1e-9);
  return vec2(cos(angle), sin(angle));
}
/**
 * Whether a slit is the narrow end of a notch: that goes on along it, on one side, and gets wider there than any slit is. And
 * how much of the notch the thing fills: where the fingertips reach past the thing there is only the room in it.
 */
vec2 opens(vec2 across, vec2 along) {
  vec2 wide = 3.5 * ${LARGER} * across;
  vec2 most = vec2(0.0);
  for (int side = -1; side <= 1; side += 2) {
    vec2 sum = vec2(0.0);
    for (int i = 0; i < 12; i++) {
      vec2 way = float(side) * along + 0.35 * float(i % 3 - 1) * across;
      vec2 at = vUv + 0.24 * float(1 + i / 3) * uClose * way;
      float hand = foundAt(uCut, at, vec4(1.0)).r;
      hand = max(hand, max(foundAt(uCut, at + wide, vec4(1.0)).r, foundAt(uCut, at - wide, vec4(1.0)).r));
      sum += step(hand, 0.0) * vec2(1.0, pick(uDepth, at).r < 1.0);
    }
    if (sum.x > most.x) most = sum;
  }
  return vec2(smoothstep(0.5, 2.5, most.x), most.y / max(most.x, 1.0));
}
/** How bright a place is but for the light that shines through a slit: on ways across it, all wider than one, the least is not. */
float darkAt(vec2 across, vec2 along) {
  float line[13], dark = 0.0;
  for (int i = 0; i < 13; i++) line[i] = lumaOf(alongAt(vUv + 1.5 * ${LARGER} * float(i - 6) * across, along));
  for (int i = 0; i < 7; i++) {
    float least = line[i];
    for (int j = 1; j < 7; j++) least = min(least, line[i + j]);
    dark = max(dark, least);
  }
  return dark;
}
void main() {
  fragColor = vec4(0.0);
  if (vWhite <= 0.0) return;
  vec2 across = acrossAt() / uSize;
  float here = farOf(pick(uBones, vUv)), between = 0.0;
  for (int i = 1; i <= 3; i++) {
    vec2 off = across * 7.0 * float(i);
    between = max(between, here - max(farOf(bonesAt(uBones, vUv + off)), farOf(bonesAt(uBones, vUv - off))));
  }
  if (between <= 0.02) return;
  vec2 along = vec2(-across.y * uSize.y, across.x * uSize.x) / uSize;
  vec3 mean = alongAt(vUv, along);
  float grey = greyness(toScreen(mean));
  for (int i = -1; i <= 1; i += 2) grey = max(grey, greyness(toScreen(alongAt(vUv + 1.7 * float(i) * across, along))));
  if (grey <= 0.25) return;
  vec2 a = besideAt(across, along), b = besideAt(-across, along);
  float skin = max(min(a.x, b.x), 1e-3);
  // the light that shines through: how far off the middle of it is, and how wide it is. The camera mixes it into the pixels
  // beside it as well, or draws a dark line there; a pale rim of a finger has none of it beside it
  float wall = 0.0, light = 0.0, off = 0.0;
  for (int i = 0; i < 21; i++) {
    float by = 1.7 * float(i % 7 - 3);
    vec3 there = alongAt(vUv + across * by + along * 6.0 * float(i / 7 - 1), along);
    float w = smoothstep(0.48, 0.64, greyness(toScreen(there))) * smoothstep(0.7, 0.95, lumaOf(there) / skin);
    wall = max(wall, w);
    light += w;
    off += w * by;
  }
  if (light <= 0.0) return;
  off = abs(off) / light;
  float wide = 0.5 * 1.7 * light / 3.0;
  // where the room can be seen right beside it, that is what would shine through: a dark shirt does not
  vec4 room = pick(uWall, vUv);
  if (room.a > 0.01) wall *= smoothstep(-0.05, 0.05, room.r / room.a - toScreen(vec3(skin)).x);
  float bright = max(lumaOf(mean), 1e-3);
  float slit = vWhite * wall * a.y * b.y * smoothstep(0.02, 0.1, between);
  slit *= smoothstep(0.25, 0.5, grey) * (1.0 - smoothstep(wide + 1.2, wide + 3.6, off));
  if (slit <= 0.0) return;
  vec2 open = opens(across, along);
  // one soft line: darkest in the middle, and rising to the skin on either hand; the dark rims were there for the light only
  float deep = 1.0 - smoothstep(0.2 * wide, wide + 2.2, off);
  float shade = mix(mix(min(bright, skin), skin, 0.6), ${CREASE} * darkAt(across, along), deep);
  fragColor = vec4(slit * (1.0 - open.x), shade / bright, slit * open.x * open.y, deep);
}
`;
