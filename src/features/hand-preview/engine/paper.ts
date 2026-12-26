import { type MeshStandardMaterial, Vector3, Vector4 } from "three";

import { createAround, type Around } from "./around";
import { FLAT_LIMBS, LIMB_COUNT, type Limb } from "./hand";
import { LIGHT } from "./shade";

import type { Body } from "./grip";

/**
 * The paper of a thing in the hand and the ink on it, in the light of the room as the camera sees it, shaded by the fingers
 * that lie on it.
 */

/** The room's light on the thing, in the camera's own brightness: what a white sheet would show. */
export type RoomLight = {
  /** What a sheet that looks across the light shows, linear red, green, blue. */
  base: Vector3;
  /** How much more one shows that looks straight at it: 0 for a light that comes from everywhere alike, 1 for twice as much. */
  lean: number;
  /** Towards the light, a unit vector in the camera's space. */
  toward: Vector3;
  /** The hand's own colour in this light, its red being one. */
  skin: Vector3;
  /** What the room beside and behind the thing sheds on its sides. */
  around: Around;
};

const inOrder = ({ left, right, below, above }: Around) => [left, right, below, above];

/** The numbers every paper material shares, changed in place. */
export const createShared = () => ({
  uLimbFrom: { value: Array.from({ length: LIMB_COUNT }, () => new Vector4(0, 0, 1e6, 1)) },
  uLimbTo: { value: Array.from({ length: LIMB_COUNT }, () => new Vector4(0, 0, 1e6, 1)) },
  uBase: { value: new Vector3(0.5, 0.5, 0.5) },
  uLean: { value: 0.6 },
  uToward: { value: new Vector3(-0.1, 0.85, 0.5).normalize() },
  uSkin: { value: new Vector3(0.47, 0.3, 0.215) },
  uAround: { value: inOrder(createAround()) },
  uTouch: { value: 1 },
});
export type Shared = ReturnType<typeof createShared>;

export function setLight(shared: Shared, { base, lean, toward, around }: RoomLight) {
  inOrder(around).forEach((light, i) => shared.uAround.value[i]!.copy(light));
  shared.uBase.value.copy(base);
  shared.uToward.value.copy(toward);
  shared.uLean.value = lean;
}

export function setLimbs(shared: Shared, limbs: readonly Limb[]) {
  limbs.slice(0, LIMB_COUNT).forEach(({ from, to, fromRadius, toRadius }, i) => {
    shared.uLimbFrom.value[i]!.set(from.x, from.y, from.z, fromRadius);
    shared.uLimbTo.value[i]!.set(to.x, to.y, to.z, toRadius);
  });
}

/** How bright the made-up room of soft-room.ts is behind the thing. */
const ROOM_BEHIND = 0.6;
/** A box is folded, not cut from glass: its board bends round over this much at every edge, millimetres, and the ink breaks there. */
const FOLD = { round: 1.1, broken: 0.45 } as const;
/** Its sides stand a little outwards in their middle: so far they lean at their edges, radians. */
const BULGE = 0.045;
/** The lamp of a room is about so far away, millimetres: what is nearer to it is lit more. */
const LAMP_AWAY = 1700;

/** Half the size of a square thing, for the shader. */
const halfOf = (body: Body | undefined) =>
  body?.kind === "square"
    ? [body.width, body.height, body.depth].map((one) => (one / 2).toFixed(2)).join(", ")
    : undefined;

/** What the folds of a square thing do to its normal. */
function foldsOf(body: Body | undefined): string {
  const half = halfOf(body);
  if (!half) return "";
  return /* glsl */ `
    vec3 half3 = vec3(${half});
    vec3 inBox = vThing - vec3(0.0, half3.y, 0.0);
    vec3 toFold = max(half3 - abs(inBox), 0.0);
    vec3 acrossIt = 1.0 - abs(vThingNormal);
    normal = normalize(normal + normalMatrix * (acrossIt * (sign(inBox) * exp(-toFold / ${FOLD.round.toFixed(2)}) + ${BULGE} * inBox / half3)));
  `;
}
/** How much of the ink is left at a place of the paper, as the shader has it: it breaks where a square thing is folded. */
export function inkLeft(body: Body | undefined): string {
  const half = halfOf(body);
  return half ? `foldInk(vec3(${half}))` : "1.0";
}

const VERTEX_HEAD = /* glsl */ `
varying vec3 vThing;
varying vec3 vThingNormal;
varying vec3 vPlace;
`;
const VERTEX_BODY = /* glsl */ `
vThing = position;
vThingNormal = normal;
vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const FRAGMENT_HEAD = /* glsl */ `
#define LIMBS ${LIMB_COUNT}
varying vec3 vThing;
varying vec3 vThingNormal;
varying vec3 vPlace;
uniform vec4 uLimbFrom[LIMBS];
uniform vec4 uLimbTo[LIMBS];
uniform vec3 uBase;
uniform vec3 uSkin;
uniform vec3 uAround[4]; // left, right, below, above
uniform float uTouch;
uniform mat3 normalMatrix;
${LIGHT}
/** The ink at the folds of a box of this half size. */
float foldInk(vec3 half3) {
  vec3 to = exp(-max(half3 - abs(vThing - vec3(0.0, half3.y, 0.0)), 0.0) / ${FOLD.broken.toFixed(2)}) * (1.0 - abs(vThingNormal));
  return 1.0 - 0.5 * max(to.x, max(to.y, to.z));
}

/** What a limb takes from a place: the share of the sky it hides, how wide it looks from there, the lamp's light, and which way it is. */
struct Taken { vec3 way; float sky; float wide; float lamp; };
Taken takenBy(int i, vec3 at, vec3 n) {
  vec3 a = uLimbFrom[i].xyz;
  vec3 ab = uLimbTo[i].xyz - a;
  vec3 pa = at - a;
  float abab = dot(ab, ab);
  float paab = dot(pa, ab);
  float h = clamp(paab / abab, 0.0, 1.0);
  float r = mix(uLimbFrom[i].w, uLimbTo[i].w, h);
  vec3 d = h * ab - pa;
  // skin lies on the paper where the straight line of the bones would have it in the paper
  float over = dot(d, n);
  d += n * max(r - over, 0.0) * smoothstep(-r, 0.0, over);
  float l = max(length(d), r * 0.98);
  float s = r / l;
  // a long round limb hides (r / l) cos of a half sky, less where it dips below the horizon, and less the shorter it is
  float high = dot(d, n) / l;
  float up = clamp(0.5 + 0.5 * high / s, 0.0, 1.0);
  if (high < s) high = up * up * (0.5 * (high + s) + 0.25 * s * (1.0 - up));
  vec2 ends = atan((vec2(h, 1.0 - h) * sqrt(abab) + 0.5 * r) / l);
  ends += 0.5 * sin(2.0 * ends);
  // what hides the lamp's side of the sky hides more
  float dome = min(0.6 * uLean, 1.0);
  float bright = max(1.0 + dome * dot(d, uToward) / l, 0.1) / max(1.0 + 0.66 * dome * dot(n, uToward), 0.3);
  // how near the way to the lamp passes the limb, and how far off: a lamp is no point, so its shadows widen
  float pal = dot(pa, uToward);
  float abl = dot(ab, uToward);
  float t = max((abl * paab - pal * abab) / max(abab - abl * abl, 1e-3), 0.0);
  float k = clamp((paab + t * abl) / abab, 0.0, 1.0);
  t = max(dot(a + k * ab - at, uToward), 0.0);
  float off = length(a + k * ab - at - t * uToward) - mix(uLimbFrom[i].w, uLimbTo[i].w, k);
  float wide = 1.5 + 0.42 * t;
  float lamp = (1.0 - smoothstep(-wide, wide, off)) * smoothstep(0.0, r, t);
  return Taken(d / l, s * max(high, 0.0) * (ends.x + ends.y) / 3.1416 * bright, asin(min(s, 1.0)), lamp);
}

/** What the room beside and behind the thing sheds this way. */
vec3 roomAt(vec3 way) {
  vec2 q = way.xy * way.xy / max(dot(way.xy, way.xy), 1e-5);
  return q.x * uAround[way.x < 0.0 ? 0 : 1] + q.y * uAround[way.y < 0.0 ? 2 : 3];
}

/** How far one part of the hand lies beside another, seen from the paper: 0 right behind it, 1 clear of it. */
float beside(vec4 a, float aWide, vec4 b, float bWide) {
  return min(acos(clamp(dot(a.xyz, b.xyz), -1.0, 1.0)) / (2.0 * (aWide + bWide) + 1e-3), 1.0);
}
/** Paper that is seen at all lies beside the finger and not under it, where half the sky is still free. */
float besideIt(float sky) {
  float more = clamp((sky - 0.3) / 0.7, 0.0, 1.0);
  return min(sky, 0.3) + 0.27 * more * (2.0 - more);
}
/** What the hand leaves of the light: x from all round, y from the lamp. The limbs of a finger lie one beside the other. */
vec2 leftByHand(vec3 at, vec3 n) {
  vec2 left = vec2(1.0);
  // the way to a part of the hand and the share of the sky it hides: this one, the one before it, the strongest so far
  vec4 part = vec4(0.0), last = vec4(0.0), most = vec4(0.0);
  vec3 wide = vec3(0.0);
  float dark = 0.0;
  for (int i = 0; i < LIMBS; i++) {
    // the line of the knuckles adds nothing to the palm's bones
    if (i >= 20 && i < 23) continue;
    Taken one = takenBy(i, at, n);
    part += vec4(one.way * (one.sky + 1e-4), one.sky);
    wide.x = max(wide.x, one.wide);
    dark = max(dark, one.lamp);
    // a finger has three limbs, the thumb four, the web beside it two; the palm's bones and the forearm are one each
    if (i < 12 ? i % 3 < 2 : i < 15 || i == 23) continue;
    part = vec4(normalize(part.xyz), besideIt(part.w));
    // what lies behind a stronger one hides only what is not hidden already
    if (part.w <= most.w) {
      float free = beside(part, wide.x, most, wide.z);
      if (last.w >= part.w) free = min(free, beside(part, wide.x, last, wide.y));
      left.x *= 1.0 - part.w * free;
    } else {
      left.x *= 1.0 - most.w * beside(most, wide.z, part, wide.x);
      most = part;
      wide.z = wide.x;
    }
    left.y *= 1.0 - dark;
    last = part;
    wide.y = wide.x;
    part = vec4(0.0);
    wide.x = dark = 0.0;
  }
  left.x *= 1.0 - most.w;
  return mix(vec2(1.0), left, uTouch);
}
`;

/** The room's light in place of three's own: camera space is the world here, and a normal of the view is one of the world. */
const IN_ROOM = /* glsl */ `
  vec2 left = leftByHand(vPlace, normal);
  vec2 light = lightOn(normal);
  // the light was read off the palm; what is nearer to the lamp than that has more of it
  vec3 palm = 0.5 * (uLimbFrom[${FLAT_LIMBS.from + 1}].xyz + uLimbTo[${FLAT_LIMBS.from + 1}].xyz);
  light.y *= clamp(1.0 + 2.0 * dot(vPlace - palm, uToward) / ${LAMP_AWAY.toFixed(1)}, 0.75, 1.35);
  // what the hand hides it gives back in part, in its own colour
  vec3 back = uSkin * light.x * (1.0 - left.x) * 0.4;
  // the more a place turns away from the viewer, the more it sees of the room behind the thing
  vec3 open = mix(uBase * light.x, roomAt(normal), 0.5 - 0.5 * normal.z);
  vec3 lit = open * left.x + uBase * (light.y * left.x * left.y + back);
  // the light that the gloss mirrors: what a sheet half turned to it shows
  vec3 shine = uBase * (1.0 + 0.5 * uLean);
  vec3 glance = reflect(-geometryViewDir, normal);
  reflectedLight.directDiffuse = vec3(0.0);
  reflectedLight.directSpecular *= left.y * shine;
  reflectedLight.indirectDiffuse = lit * diffuseColor.rgb;
  vec3 mirrored = left.x * mix(shine, roomAt(glance) / ${ROOM_BEHIND.toFixed(1)}, 1.0 - smoothstep(-0.6, 0.3, glance.z));
  reflectedLight.indirectSpecular *= mirrored;
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= left.y * shine;
  clearcoatSpecularIndirect *= mirrored;
#endif
`;

/** What one kind of material adds of its own to the shader. */
export type Look = {
  /** Tells its shader from the others'. */
  name: string;
  uniforms?: Record<string, { value: unknown }>;
  vertex?: { head: string; body: string };
  /** `colour` comes after the material's own colour, which is `diffuseColor`; `end` after its light, `outgoingLight`. */
  fragment?: { head: string; colour: string; end?: string };
};

/** A material like this one that is lit by the room as `shared` tells; what is `folded` has its edges bent round. */
export function inRoom(
  material: MeshStandardMaterial,
  shared: Shared,
  folded: Body | undefined,
  look?: Look,
): MeshStandardMaterial {
  const made = material.clone();
  const { uniforms, vertex, fragment } = look ?? {};
  made.envMapIntensity = 1;
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}\n${vertex?.head ?? ""}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>\n${VERTEX_BODY}\n${vertex?.body ?? ""}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_HEAD}\n${fragment?.head ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${fragment?.colour ?? ""}`)
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${foldsOf(folded)}`,
      )
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>\n${IN_ROOM}`)
      .replace("#include <opaque_fragment>", `${fragment?.end ?? ""}\n#include <opaque_fragment>`);
  };
  made.customProgramCacheKey = () => `held:${look?.name ?? ""}:${halfOf(folded) ?? ""}`;
  return made;
}
