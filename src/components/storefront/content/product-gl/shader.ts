/**
 * One product, photographed bare, with its print. For every point of the picture the shader asks where on the product
 * it lies: on a cup, how far round the wall and how far down it, so the print can be turned about the cup's axis while
 * the photograph, and the light on it, stays where it is.
 *
 * The geometry (the wall's outline, how far its rows sag toward the lens) and the way paper and plastic take ink are
 * those of the home page's still drawing (`home/showcase-print.ts`), so a cup looks the same on both.
 */
export const VERTEX = `#version 300 es
in vec2 corner;
out vec2 at;
uniform float tall;
void main() {
  at = vec2(corner.x * 0.5 + 0.5, (0.5 - corner.y * 0.5) * tall);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
out vec4 colour;
uniform sampler2D photo;
uniform sampler2D art;
uniform float wide;      // canvas pixels across the picture
uniform vec4 wallTop;    // top, left, right, plastic
uniform vec4 wallFoot;   // bottom, left, right, bag
uniform vec4 stand;      // foot, base left, base right, floor drawn
uniform float turn;
uniform float slip;
uniform float dent;
uniform vec2 lamp;       // where the light lies on a bag, how strong
const float TAU = 6.28318530718;
const float ASPECT = 1.25;

vec4 inkAt(vec2 p) {
  if (wallFoot.w > 0.5) {
    vec2 q = vec2((p.x - wallTop.y) / (wallTop.z - wallTop.y), (p.y - wallTop.x) / (wallFoot.x - wallTop.x));
    vec4 ink = texture(art, q);
    return (q.x < -0.01 || q.x > 1.01 || q.y < 0.0 || q.y > 1.0) ? vec4(0.0) : ink;
  }
  float high = wallFoot.x - wallTop.x;
  float t = (p.y - wallTop.x) / high;
  float across = 0.0;
  float half_ = 1.0;
  for (int i = 0; i < 3; i++) {
    float left = mix(wallTop.y, wallFoot.y, t);
    float right = mix(wallTop.z, wallFoot.z, t);
    half_ = (right - left) * 0.5;
    across = clamp((p.x - (left + right) * 0.5) / half_, -0.9999, 0.9999);
    t = (p.y - wallTop.x - mix(0.024, 0.018, t) * sqrt(1.0 - across * across)) / high;
  }
  float angle = asin(across);
  // A print out of register: it sits too low and runs downhill round the cup.
  float v = t - slip * (0.10 + 0.17 * angle);
  float u = 0.25 + angle / TAU + turn;
  // Toward the sides a pixel of the picture covers several of the print.
  float reach = min(0.012, 1.0 / (TAU * wide * half_ * max(0.05, cos(angle))));
  vec4 ink = vec4(0.0);
  for (int k = 0; k < 4; k++) ink += textureLod(art, vec2(u + ((float(k) + 0.5) / 4.0 - 0.5) * reach, v), 0.6);
  ink *= 0.25;
  float px = 1.0 / (wide * ASPECT * high);
  float inside = smoothstep(0.0, px, t) * smoothstep(0.0, px, 1.0 - t);
  inside *= smoothstep(0.0, px, v) * smoothstep(0.0, px, 1.0 - v);
  return ink * inside * clamp((1.0 - abs(across)) * half_ * wide, 0.0, 1.0);
}

float bump(float x) { return exp(-x * x); }

vec4 product(vec2 p) {
  float shade = 1.0;
  if (dent > 0.0) {
    // The wall pushed in low on the right, the rim pressed down above it, and the light on the folds.
    float wall = smoothstep(0.44, 0.72, p.x);
    float low = (p.y - 0.735) / 0.062;
    float push = 0.062 * bump(low) * wall * dent;
    float slope = -2.0 * low / 0.062 * push;
    float rim = bump((p.x - 0.70) / 0.10) * clamp((0.52 - p.y) / 0.30, 0.0, 1.0) * 0.030 * dent;
    float body = smoothstep(0.2, 0.22, p.y) * smoothstep(0.885, 0.865, p.y);
    float fold = bump((p.y - 0.735 - 0.05 * (p.x - 0.6)) / 0.006) * smoothstep(0.52, 0.6, p.x) * smoothstep(0.70, 0.67, p.x);
    shade += body * dent * (clamp(-slope * 0.5, -0.5, 0.28) - 0.34 * fold);
    p = vec2(p.x + push, p.y - rim);
  }
  if (p.y < 0.0 || p.y > 1.0) return vec4(0.0);
  // A little sharper than the size asks for, as the browser itself shrinks a picture.
  vec4 bare = texture(photo, p, -0.7);
  vec4 ink = inkAt(p);
  vec4 made;
  if (wallTop.w > 0.5) {
    // Plastic carries the ink as a film, with a breath of the wall's own shine over it.
    ink.rgb = mix(ink.rgb, ink.a * bare.rgb / max(bare.a, 0.01), 0.07 * bare.a);
    ink *= 0.95;
    made = vec4(ink.rgb + bare.rgb * (1.0 - ink.a), ink.a + bare.a * (1.0 - ink.a));
  } else {
    // Paper takes it in, so its own light and grain come through.
    made = vec4(bare.rgb * (ink.rgb + 1.0 - ink.a), bare.a);
  }
  made.rgb *= shade * (1.0 + lamp.y * (bump((p.x - lamp.x) / 0.34) - 0.45));
  return vec4(min(made.rgb, vec3(made.a)), made.a);
}

float dark(vec2 p, float dx, float broad, float flat_, float strength) {
  float half_ = (stand.z - stand.y) * 0.5;
  vec2 q = vec2(p.x - (stand.y + stand.z) * 0.5 - dx * half_, p.y - stand.x + 0.004) / vec2(half_ * broad, flat_);
  float r = length(q);
  return strength * (r < 0.72 ? mix(1.0, 0.55, r / 0.72) : 0.55 * max(0.0, (1.0 - r) / 0.28));
}

void main() {
  vec4 it = product(at);
  if (stand.w > 0.5 && it.a < 1.0) {
    // The dark where it touches the shelf, a fainter one away from the lamp, and its likeness in the surface.
    float close = dark(at, 0.0, 1.05, 0.013, 0.95);
    float far = dark(at, 0.1, 1.5, 0.034, 0.62);
    float shadow = 1.0 - (1.0 - close) * (1.0 - far);
    it += vec4(0.0, 0.0, 0.0, shadow) * (1.0 - it.a);
    float below = (at.y - stand.x) / 0.1556;
    if (below > 0.0 && below < 1.0) {
      vec4 seen = vec4(0.0);
      for (int i = -2; i <= 2; i++)
        for (int j = -1; j <= 1; j++)
          seen += product(vec2(at.x + float(j) * 0.006, 2.0 * stand.x - at.y + float(i) * 0.005));
      float fade = below < 0.35 ? mix(0.26, 0.13, below / 0.35) : mix(0.13, 0.0, (below - 0.35) / 0.65);
      it += seen / 15.0 * fade * (1.0 - it.a);
    }
  }
  colour = it;
}`;
