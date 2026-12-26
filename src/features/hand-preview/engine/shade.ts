/** The room's light on a place, from everywhere and from the lamp: together one for a place that looks across it. */
export const LIGHT = /* glsl */ `
uniform float uLean;
uniform vec3 uToward;
vec2 lightOn(vec3 n) {
  float facing = dot(n, uToward);
  return vec2(max(1.0 + uLean * min(facing, 0.0), 0.15), uLean * max(facing, 0.0));
}
`;

/**
 * What the thing keeps from the hand: a bowl on a palm takes the lamp and most of the sky from it, a cup darkens the skin
 * right where it touches. The hand's surface comes from its limbs, the thing is taken as the plain solid it nearly is.
 */
export const SHADE = /* glsl */ `
uniform vec4 uBody;      // a round one: radius at the foot, radius at the mouth, height, 0; a box: half its width, half its depth, height, 1
uniform mat3 uBodyTurn;  // from the camera's space into the thing's own
uniform vec3 uBodyAt;    // its foot, in the camera's space
uniform float uSolid;    // how much of the light it stops: 1 for paper, little for clear plastic
${LIGHT}

/** How far a place in the thing's own space is from it; negative inside. */
float bodyFrom(vec3 p) {
  if (uBody.w > 0.5) {
    vec3 q = abs(p - vec3(0.0, uBody.z * 0.5, 0.0)) - vec3(uBody.x, uBody.z * 0.5, uBody.y);
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
  }
  float h = uBody.z * 0.5;
  vec2 q = vec2(length(p.xz), p.y - h);
  vec2 k1 = vec2(uBody.y, h);
  vec2 k2 = vec2(uBody.y - uBody.x, 2.0 * h);
  vec2 ca = vec2(q.x - min(q.x, q.y < 0.0 ? uBody.x : uBody.y), abs(q.y) - h);
  vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
  float side = cb.x < 0.0 && ca.y < 0.0 ? -1.0 : 1.0;
  return side * sqrt(min(dot(ca, ca), dot(cb, cb)));
}

/** The share of the sky over a place that the thing leaves free: six wide cones. */
float skyLeft(vec3 p, vec3 n) {
  vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, a);
  float left = 0.0;
  for (int i = 0; i < 6; i++) {
    float turn = float(i) * 1.2566371;
    vec3 way = i == 5 ? n : 0.6 * n + 0.8 * (a * cos(turn) + b * sin(turn));
    float open = 1.0;
    float t = 2.5;
    for (int s = 0; s < 5; s++) {
      open = min(open, 0.5 + bodyFrom(p + way * t) / (1.15 * t));
      t *= 2.3;
    }
    left += clamp(open, 0.0, 1.0) * (i == 5 ? 0.25 : 0.15);
  }
  return left;
}

/** The share of the lamp's light that gets past the thing. */
float lampLeft(vec3 p, vec3 way) {
  float open = 1.0;
  float t = 3.0;
  for (int s = 0; s < 14; s++) {
    float far = bodyFrom(p + way * t);
    open = min(open, 0.5 + far / (0.5 * t + 3.0));
    if (open <= 0.0 || t > 420.0) break;
    t += max(far * 0.8, 7.0);
  }
  return smoothstep(0.0, 1.0, clamp(open, 0.0, 1.0));
}

/** How bright skin at this place stays, against how bright it is without the thing. */
float shadeAt(vec3 place, vec3 n) {
  vec3 p = uBodyTurn * (place - uBodyAt);
  if (bodyFrom(p) > 260.0) return 1.0;
  vec2 light = lightOn(n);
  vec3 own = uBodyTurn * n;
  float left = skyLeft(p, own);
  float lit = light.y > 0.0 ? lampLeft(p, uBodyTurn * uToward) : 1.0;
  // paper gives some of it back
  return mix(1.0, (light.x * (left + 0.22 * (1.0 - left)) + light.y * lit) / (light.x + light.y), uSolid);
}
`;
