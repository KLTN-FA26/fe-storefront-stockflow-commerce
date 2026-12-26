import { MathUtils, Vector2, Vector4 } from "three";

import { toPicture, type Lens, type Limb } from "./hand";

/**
 * Where a finger before the thing ends. The bones say it to some five millimetres, and beyond the nail the picture goes on
 * with the hollow of the hand: a strip of that would stick to the fingertip as a dark cap.
 */

/** The last limb of each finger; the thumb ends about where its bones say. */
const LAST = [2, 5, 8, 11] as const;
/** A finger of which so little of the last bone's length is seen points at the viewer, and has no end to be seen. */
const LIES = 0.6;
/**
 * In radii beyond the last point: where a finger mostly ends, and how near to that point it may at all. Its end is half an
 * oval, so long and so wide.
 */
const END = { mostly: 0.91, least: 0.35, long: 0.85, wide: 0.93 } as const;
/** So much darker than the nail has to be what lies behind it for the finger to be seen to end there. */
const DARKER = { from: 0.05, to: 0.12 } as const;

/** What lies so much further away than a fingertip, millimetres, lies behind the thing. */
const BEHIND = 15;
/** That near to a limb, in its radii, there is skin of it to be seen, and that far none. */
const NEAR = { from: 1.75, to: 2.05 } as const;

/**
 * What the two shaders take: each finger's last point, pixels from the top left, with its radius along it, or nothing; and
 * whether there is a limb behind the thing where the finger ends. With none it is the finger itself that goes on there.
 */
export const fingertips = () => ({
  uTips: { value: LAST.map(() => new Vector4()) },
  uBacked: { value: new Vector4() },
});

/** Looks up where these limbs' fingers have their last points in the picture. */
export function pointAt(
  { uTips, uBacked }: ReturnType<typeof fingertips>,
  limbs: readonly Limb[],
  lens: Lens,
) {
  const seen = limbs.map(({ from, to, fromRadius, toRadius, further = [1, 1] }) => {
    const a = new Vector2(...toPicture(from, lens));
    const [ra, rb] = [(further[0] * fromRadius) / -from.z, (further[1] * toRadius) / -to.z];
    return {
      a,
      ab: new Vector2(...toPicture(to, lens)).sub(a),
      ra: ra * lens.focal,
      rb: rb * lens.focal,
    };
  });
  uTips.value.forEach((tip, k) => {
    tip.set(0, 0, 0, 0);
    uBacked.value.setComponent(k, 0);
    const [own, limb] = [seen[LAST[k]!], limbs[LAST[k]!]];
    if (!own || !limb) return;
    const long = own.ab.length();
    if (long < (LIES * lens.focal * limb.from.distanceTo(limb.to)) / -limb.to.z) return;
    const [last, along] = [own.a.clone().add(own.ab), own.ab.clone().multiplyScalar(own.rb / long)];
    tip.set(last.x, last.y, along.x, along.y);
    last.addScaledVector(along, END.mostly);
    const off = seen.map(({ a, ab, ra, rb }, i) => {
      const from = last.clone().sub(a);
      const h = MathUtils.clamp(from.dot(ab) / Math.max(ab.lengthSq(), 1), 0, 1);
      const deep = MathUtils.lerp(limbs[i]!.from.z, limbs[i]!.to.z, h);
      return deep > limb.to.z - BEHIND
        ? Infinity
        : from.addScaledVector(ab, -h).length() / MathUtils.lerp(ra, rb, h);
    });
    uBacked.value.setComponent(k, 1 - MathUtils.smoothstep(Math.min(...off), NEAR.from, NEAR.to));
  });
}

/**
 * Over the whole picture, and once for all of it: how far beyond its last point each finger ends, in radii, and how sure that
 * is. A finger is round and grows dark towards its end little by little, so no step is to be seen there: it ends where most
 * of the way down from the brightness of its nail to that of what lies behind it is done.
 */
export const FINGERTIPS_QUAD = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec3 position;
in vec2 uv;
uniform sampler2D uSeen;
uniform sampler2D uCut;
uniform vec2 uSize;
uniform vec4 uTips[${LAST.length}];
uniform vec4 uBacked;
out vec2 vUv;
flat out vec4 vEnds;
flat out vec4 vSure;
/**
 * How bright the hand is so far beyond a last point, right across the finger: so the camera's grain says nothing. Less than
 * nothing where the room is seen.
 */
float brightAt(vec4 tip, float far) {
  vec4 sum = vec4(0.0);
  for (int i = -2; i <= 2; i++) {
    vec2 at = (tip.xy + far * tip.zw + 0.2 * float(i) * vec2(-tip.w, tip.z)) / uSize;
    if (textureLod(uCut, vec2(at.x, 1.0 - at.y), 0.0).r < 0.0) continue;
    sum += vec4(textureLod(uSeen, vec2(1.0 - at.x, at.y), 0.0).rgb, 1.0);
  }
  return sum.a < 3.0 ? -1.0 : dot(sum.rgb, vec3(0.299, 0.587, 0.114)) / sum.a;
}
/** For one finger, from half a radius before its last point to well beyond any end. */
vec2 endOf(vec4 tip, float backed) {
  if (dot(tip.zw, tip.zw) < 1.0) return vec2(0.0);
  float bright[17], nail = 0.0, behind = 1.0;
  int brightest = 0, count = 0;
  float a = brightAt(tip, -0.6), b = brightAt(tip, -0.5);
  for (int i = 0; i < 17; i++) {
    float c = brightAt(tip, 0.1 * float(i) - 0.4);
    if (min(a, min(b, c)) < 0.0) break;
    bright[i] = (a + b + c) / 3.0;
    count = i + 1;
    a = b;
    b = c;
    if (i < 11 && bright[i] > nail) { nail = bright[i]; brightest = i; }
    if (i > 9) behind = min(behind, bright[i]);
  }
  float left = 1.0, end = 0.1 * float(brightest) - 0.45;
  for (int i = brightest + 1; i < count; i++) {
    left *= 1.0 - smoothstep(0.5, 0.9, (nail - bright[i]) / max(nail - behind, 1e-3));
    end += 0.1 * left;
  }
  float sure = backed * smoothstep(${DARKER.from.toFixed(2)}, ${DARKER.to.toFixed(2)}, nail - behind);
  return vec2(mix(${END.mostly.toFixed(2)}, clamp(end, ${END.least.toFixed(2)}, 1.0), sure), sure);
}
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
  vec2 a = endOf(uTips[0], uBacked.x), b = endOf(uTips[1], uBacked.y);
  vec2 c = endOf(uTips[2], uBacked.z), d = endOf(uTips[3], uBacked.w);
  vEnds = vec4(a.x, b.x, c.x, d.x);
  vSure = vec4(a.y, b.y, c.y, d.y);
}
`;

/** For the pass that asks at each place: where the finger ends on the way out through here, and how sure that is. */
export const FINGERTIPS = /* glsl */ `
uniform vec4 uTips[${LAST.length}];
flat in vec4 vEnds;
flat in vec4 vSure;
/** Nothing for a place that does not lie beyond a finger's last point, which is so many radii off. */
vec2 endAt(float ahead) {
  vec2 at = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  for (int i = 0; i < ${LAST.length}; i++) {
    vec2 off = at - uTips[i].xy;
    float r = length(uTips[i].zw), far = max(length(off), 1e-3);
    float on = dot(off, uTips[i].zw) / max(far * r, 1e-3);
    // nearer to another limb than to this finger's end it is none of its own
    if (vSure[i] <= 0.0 || on <= 0.0 || abs(far / r - ahead) > 0.15) continue;
    // the oval lies as far back as it has to for ending there
    float back = vEnds[i] / ${END.long.toFixed(2)} - 1.0;
    vec2 to = vec2(on / ${END.long.toFixed(2)}, sqrt(max(1.0 - on * on, 0.0)) / ${END.wide.toFixed(2)});
    float along = back * to.x, all = dot(to, to);
    return vec2((along + sqrt(along * along + all * (1.0 - back * back))) / all, vSure[i]);
  }
  return vec2(0.0);
}
`;
