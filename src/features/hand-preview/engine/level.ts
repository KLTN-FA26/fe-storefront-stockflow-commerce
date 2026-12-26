import { SURE } from "./edge";
import { COMMON, LARGER } from "./passes";

/** Pixels, as from an arm's length: so far along a finger, either way, its side is evened. */
const FAR = 20;
/** Stretches of a side that do not agree are no reason for a soft edge: what is left of it is made this much surer. */
const SURER = "2.0";
/** A place that is so much nearer to the bones than it ought to be, in radii, is on the next finger already. */
const NEXT = "0.2";

/**
 * A finger's side runs on as its bones do. Where skin and room are about as dark as each other the pixels of one short stretch
 * say little of where the side is, so what they say is evened along the finger, always as far from its bones as here.
 */
export const LEVEL_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uBones;
uniform sampler2D uSides;
uniform sampler2D uCut;
uniform float uClose; // so many pixels are a centimetre of the hand
out vec4 fragColor;
void main() {
  vec2 sum = pick(uCut, vUv).rg;
  fragColor = vec4(sum, 0.0, 1.0);
  float far = farOf(pick(uBones, vUv));
  if (far < 0.3 || far > REACH - 0.02) return;
  vec2 way = outOf(uBones, uSides, vUv), step2 = 2.0 * way / uSize;
  float steep = (farOf(bonesAt(uBones, vUv + step2)) - farOf(bonesAt(uBones, vUv - step2))) / 4.0;
  if (steep < 0.005) return;
  vec2 along = vec2(-way.y, way.x) * ${(FAR / 6).toFixed(2)} * ${LARGER} / uSize;
  float all = 1.0;
  for (int i = -6; i <= 6; i++) {
    vec2 at = vUv + along * float(i);
    float off = (far - farOf(bonesAt(uBones, at))) / steep;
    // where the bones bend away the side is another one
    if (i == 0 || abs(off) > ${FAR.toFixed(1)}) continue;
    at += way * off / uSize;
    // nor has the finger a side that far out where the next one touches it
    if (abs(farOf(bonesAt(uBones, at)) - far) > ${NEXT}) continue;
    float w = exp(-0.07 * float(i * i));
    sum += w * foundAt(uCut, at, vec4(-${SURE})).rg;
    all += w;
  }
  fragColor.rg = clamp(${SURER} * sum / all, -${SURE}, ${SURE});
}
`;
