/**
 * One product, photographed bare, with its print. For every point of the picture the shader asks where on the product
 * it lies: on a cup, how far round the wall and how far down it, so the print can be turned about the cup's axis while
 * the photograph, and the light on it, stays where it is.
 *
 * While a product is given another print it carries both: a cup takes the next one from a place of its wall on, so it
 * comes round as the cup turns; a bag takes it over the whole of its face. Or a press goes down the wall of either: the
 * print before is gone a little ahead of the next, and between the two the bare material shows.
 *
 * The geometry (the wall's outline, how far its rows sag toward the lens) and the way paper and plastic take ink are
 * those of the home page's still drawing (`home/showcase-print.ts`), so a cup looks the same on both.
 */
export const VERTEX = `#version 300 es
layout(location = 0) in vec2 corner;
out vec2 at;
uniform vec4 view;       // the part of the picture drawn: left, top, width, height
void main() {
  at = view.xy + vec2(corner.x * 0.5 + 0.5, 0.5 - corner.y * 0.5) * view.zw;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/**
 * What a picture may ask for besides a print on a dry shelf: a wet floor with its likeness in it; to be looked at from
 * so close that the pixels of the photograph and of the print would show; a wall that has been pushed in.
 */
export const TRAITS = ["WET", "NEAR", "DENTED"] as const;
export type Trait = (typeof TRAITS)[number];

/**
 * The program for a picture with these traits, and with nothing it does not need: with all of them in one a browser
 * builds for four seconds, for a print on a dry shelf it takes a tenth of one.
 */
export const fragment = (traits: readonly Trait[]) =>
  ["#version 300 es", ...traits.map((trait) => `#define ${trait}`), FRAGMENT].join("\n");

const FRAGMENT = `precision highp float;
in vec2 at;
out vec4 colour;
uniform sampler2D photo;
uniform sampler2D art;
uniform sampler2D next;
uniform vec2 change;     // from where round a cup the next print lies, how far a bag has taken it
uniform vec2 laid;       // how far down the wall the next print has come, how far the one before is gone
uniform float wide;      // canvas pixels across the picture
uniform vec4 wallTop;    // top, left, right, plastic
uniform vec4 wallFoot;   // bottom, left, right, bag
uniform vec3 stand;      // foot, base left, base right
uniform vec2 sag;        // how far a cup's rows hang toward the lens, at the wall's top and at its foot
uniform float turn;
uniform float slip;
uniform vec2 lamp;       // where the light lies on a bag, how strong
uniform vec2 dusk;       // how much of the light comes from behind it at the right, how much darker all of it is
const float TAU = 6.28318530718;
const float ASPECT = 1.25;

// How much of a point is wall that can be printed; inkAt says so with the ink.
float walled = 0.0;

// The print from close by: between two of its flat colours the line is as sharp as this picture is drawn, not as the
// print's own pixels are. "finer" is how many of those lie in one of the picture's.
vec4 crisp(vec2 q, float finer) {
  vec2 px = 1.0 / vec2(textureSize(art, 0));
  vec4 ink = textureLod(art, q, 0.0);
  vec4 right = textureLod(art, q + vec2(px.x, 0.0), 0.0) - textureLod(art, q - vec2(px.x, 0.0), 0.0);
  vec4 down = textureLod(art, q + vec2(0.0, px.y), 0.0) - textureLod(art, q - vec2(0.0, px.y), 0.0);
  float across = dot(right, right);
  float along = dot(down, down);
  if (across + along < 0.001) return ink;
  // From the one colour to the other: the way the two differ most.
  float angle = 0.5 * atan(2.0 * dot(right, down), across - along);
  vec2 reach = 1.5 * vec2(cos(angle), sin(angle)) * px;
  vec4 one = textureLod(art, q - reach, 0.0);
  vec4 change_ = textureLod(art, q + reach, 0.0) - one;
  float far = dot(change_, change_);
  if (far < 0.01) return ink;
  float share = dot(ink - one, change_) / far;
  float soft = 0.5 * clamp(finer, 0.1, 1.0);
  // What is thinner than that reach lies between no two flat colours: a line's end stays as it is.
  float other = length(ink - one - change_ * clamp(share, 0.0, 1.0));
  vec4 line = one + change_ * smoothstep(0.5 - soft, 0.5 + soft, share);
  return mix(line, ink, smoothstep(0.03, 0.15, other));
}

vec4 inkAt(vec2 p) {
  if (wallFoot.w > 0.5) {
    vec2 size = vec2(wallTop.z - wallTop.y, wallFoot.x - wallTop.x);
    vec2 q = (p - vec2(wallTop.y, wallTop.x)) / size;
    walled = (q.x < -0.01 || q.x > 1.01 || q.y < 0.0 || q.y > 1.0) ? 0.0 : 1.0;
#ifdef NEAR
    return crisp(q, float(textureSize(art, 0).x) / (size.x * wide)) * walled;
#endif
    vec4 comes = texture(next, q);
    vec2 past = clamp((laid - q.y) * size.y * ASPECT * wide + 0.5, 0.0, 1.0);
    return mix(mix(texture(art, q), comes, change.y) * (1.0 - past.y), comes, past.x) * walled;
  }
  float high = wallFoot.x - wallTop.x;
  float t = (p.y - wallTop.x) / high;
  float across = 0.0;
  float half_ = 1.0;
  for (int i = 0; i < 3; i++) {
    float left = mix(wallTop.y, wallFoot.y, t);
    float right = mix(wallTop.z, wallFoot.z, t);
    // On paper the print runs a little past the wall as measured, and the paper's own edge cuts it.
    half_ = (right - left) * 0.5 + (wallTop.w > 0.5 ? 0.0 : 0.002);
    across = clamp((p.x - (left + right) * 0.5) / half_, -0.9999, 0.9999);
    t = (p.y - wallTop.x - mix(sag.x, sag.y, t) * sqrt(1.0 - across * across)) / high;
  }
  float angle = asin(across);
  // A print out of register: so low that the cup's foot cuts through the name, and not quite level.
  float v = t - slip * (0.148 + 0.022 * angle);
  float u = 0.25 + angle / TAU + turn;
  // Toward the sides a pixel of the picture covers several of the print.
  float reach = min(0.012, 1.0 / (TAU * wide * half_ * max(0.05, cos(angle))));
  float px = 1.0 / (wide * ASPECT * high);
  // The paper goes on below the print's place, down to the foot: a print that sits too low is cut there.
  walled = smoothstep(0.0, px, t) * smoothstep(0.0, px, 1.0 + 0.045 * slip - t);
  walled *= smoothstep(0.0, px, v) * smoothstep(0.0, px, 1.0 - v);
  walled *= clamp((0.9999 - abs(across)) * half_ * wide, 0.0, 1.0);
#ifdef NEAR
  vec2 finer = vec2(reach, px) * vec2(textureSize(art, 0));
  if (finer.x < 1.0) return crisp(vec2(u, v), max(finer.x, finer.y)) * walled;
#endif
  vec2 past = clamp((laid - v) / px + 0.5, 0.0, 1.0);
  vec4 was = vec4(0.0);
  vec4 comes = vec4(0.0);
  // As fine as the picture is drawn: the print's own pixels round the wall by the picture's.
  float lod = max(0.0, log2(float(textureSize(art, 0).x) / (TAU * wide * half_)));
  for (int k = 0; k < 4; k++) {
    vec2 q = vec2(u + ((float(k) + 0.5) / 4.0 - 0.5) * reach, v);
    if (past.x < 1.0) was += q.x < change.x ? textureLod(art, q, lod) : textureLod(next, q, lod);
    if (past.x > 0.0) comes += textureLod(next, q, lod);
  }
  return mix(was * (1.0 - past.y), comes, past.x) * 0.25 * walled;
}

float bump(float x) { return exp(-x * x); }
float grey(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

// Where it touches the floor below a point: a cup's foot is round, and seen from a little above.
float footAt(float x) {
  if (wallFoot.w > 0.5) return stand.x;
  float across = clamp((2.0 * x - stand.y - stand.z) / (stand.z - stand.y), -1.0, 1.0);
  return stand.x - sag.y * (1.0 - sqrt(1.0 - across * across));
}

// 1 on the thing itself, 0 on what its photograph still holds of the floor it stood on, under the foot and beside it:
// close to its edge that is known by being darker than any of the products is there.
float itself(vec2 p, vec4 bare) {
  float over = 1.0 - smoothstep(0.0015, 0.005, p.y - footAt(p.x));
  float t = (p.y - wallTop.x) / (wallFoot.x - wallTop.x);
  if (t < 0.6) return over;
  float half_ = 0.5 * max(mix(wallTop.z - wallTop.y, wallFoot.z - wallFoot.y, t), stand.z - stand.y);
  float past = abs(p.x - 0.5 * mix(wallTop.y + wallTop.z, wallFoot.y + wallFoot.z, t)) - half_;
  float ground = 1.0 - smoothstep(0.27, 0.34, grey(bare.rgb) / max(bare.a, 0.01));
  return over * (1.0 - max(smoothstep(0.006, 0.014, past), ground * smoothstep(-0.005, -0.001, past)));
}

float hash(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 q) {
  vec2 cell = floor(q);
  vec2 f = fract(q);
  f *= f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
             mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x), f.y) - 0.5;
}
// The wall from close by: its light is the photograph's without the marks of its compression, and paper has a grain as
// fine as the picture is drawn.
vec3 fromNear(vec2 p, vec4 bare) {
  vec4 broad = textureLod(photo, p, 3.0);
  vec4 stock = textureLod(photo, p, 6.0);
  float light = grey(broad.rgb) / max(broad.a, 0.01);
  vec3 hue = stock.rgb / max(grey(stock.rgb), 0.01);
  vec3 seen = mix(bare.rgb, light * hue * bare.a, 0.85 * walled);
  if (wallTop.w > 0.5) return seen;
  vec2 q = p * vec2(1.0, ASPECT) * wide;
  return seen * (1.0 + 0.05 * grain(q / 2.2) + 0.05 * grain(q / 6.0 + 17.0));
}

// How a wall that has been pushed in is seen: the place of the whole cup that lies there now, for its print and for its
// photograph, what the light on it has become, the shine the ink has there, and how much of it has cracked off. No place at all where the wall stood and
// does no longer.
struct Seen { vec2 at; vec2 on; float light; float shine; float worn; bool gone; };

// A fold: a point of its crease and the way that runs, and the two flat faces that meet in it, over it and under it.
struct Fold { vec3 at; vec3 along; vec3 over; vec3 under; };

// The sine of how far the lens looks down on the cup: its rows sag by that.
const float DOWN = 0.098;

float halfAt(float t) {
  return 0.5 * (mix(wallTop.z, wallFoot.z, t) - mix(wallTop.y, wallFoot.y, t));
}
float middleAt(float t) {
  return 0.5 * (mix(wallTop.y, wallFoot.y, t) + mix(wallTop.z, wallFoot.z, t));
}

// The crease lies "deep" (a share of the wall's radius) from the axle, "round" the cup from the lens, runs a little
// uphill by "roll", and its faces lean back to the wall by the two angles.
Fold foldAt(float round_, float t, float deep, float roll, float up, float low) {
  vec3 out_ = vec3(sin(round_), 0.0, cos(round_));
  vec3 side = vec3(cos(round_), 0.0, -sin(round_));
  vec3 along = side * cos(roll) + vec3(0.0, sin(roll), 0.0);
  vec3 rise = vec3(0.0, cos(roll), 0.0) - side * sin(roll);
  vec3 place = out_ * halfAt(t) * deep;
  place.y = -(wallTop.x + (wallFoot.x - wallTop.x) * t) * ASPECT;
  return Fold(place, along, out_ * cos(up) - rise * sin(up), out_ * cos(low) + rise * sin(low));
}

// The wall as it was, at a place of the paper, as far round as "most": at its very edge the photograph is half
// background already.
vec2 wallAt(float angle, float t, float most) {
  return vec2(middleAt(t) + halfAt(t) * clamp(sin(angle), -most, most),
              mix(wallTop.x, wallFoot.x, t) + mix(sag.x, sag.y, t) * cos(angle));
}
float lightAt(vec2 p) {
  vec4 broad = textureLod(photo, p, 5.0);
  return grey(broad.rgb) / max(broad.a, 0.01);
}

// Paper does not stretch: pushed in by an edge a round wall breaks into two flat faces, with a crease between them. So
// the ray through a point of the picture goes on through what is no longer there until it meets one of the faces.
Seen crushed(vec2 p) {
  Seen seen = Seen(p, p, 1.0, 0.0, 0.0, false);
  float high = wallFoot.x - wallTop.x;
  float t = (p.y - wallTop.x) / high;
  if (t < 0.02 || t > 1.0) return seen;
  float wall = halfAt(t);
  float x = p.x - middleAt(t);
  // The paper itself ends a little outside the wall as measured: that rim of it goes where the wall beside it goes.
  bool beside = abs(x) > 0.997 * wall;
  if (beside) x = sign(x) * 0.997 * wall;
  // The wall's radius along the ray, which comes from the lens at large z: a + b * z.
  float a = wall;
  float b = (halfAt(0.0) - halfAt(1.0)) * DOWN / (ASPECT * high);
  float inside = a * a * b * b - (1.0 - b * b) * (x * x - a * a);
  if (inside <= 0.0) return seen;
  float front = (a * b + sqrt(inside)) / (1.0 - b * b);
  float back = (a * b - sqrt(inside)) / (1.0 - b * b);
  Fold it = foldAt(1.2, 0.48, 0.42, 0.12, 0.56, 0.62);
  vec3 way = vec3(0.0, DOWN, 1.0);
  vec3 from = vec3(x, -p.y * ASPECT, 0.0) + way * front - it.at;
  vec2 past = vec2(dot(from, it.over), dot(from, it.under));
  float edge = min(past.x, past.y);
  if (edge < 0.00001) {
    // Where the wall bends over into a face its edge catches a little of the light.
    float lip = bump(edge / 0.004);
    seen.light = 1.0 + 0.08 * lip;
    seen.shine = 0.012 * lip;
    return seen;
  }
  vec2 ends = front - past / vec2(dot(way, it.over), dot(way, it.under));
  float z = max(ends.x, ends.y);
  if (beside || z < back) return Seen(p, p, 1.0, 0.0, 0.0, true);
  vec3 hit = vec3(x, -p.y * ASPECT, 0.0) + way * z;
  vec3 facing = ends.x > ends.y ? it.over : it.under;
  float angle = atan(hit.x, hit.z);
  float down = (-hit.y / ASPECT - wallTop.x) / high;
  seen.at = wallAt(angle, down, 0.998);
  seen.on = wallAt(angle, down, 0.97);
  float crease = length(cross(hit - it.at, it.along));
  float rim = a + b * z - length(hit.xz);
  // The light the wall has where it faces the same way; a face that looks up takes more of it, one that looks down less.
  float same = lightAt(wallAt(mix(atan(facing.x, facing.z), angle, 0.5), down, 0.97));
  float deep = 1.0 - length(hit.xz) / (a + b * z);
  seen.light = same / max(lightAt(seen.on), 0.02);
  seen.light *= 1.0 + facing.y * (facing.y < 0.0 ? 0.72 : 0.42);
  seen.light *= (1.0 - 0.38 * deep) * (1.0 - 0.4 * exp(-crease / 0.012));
  float lip = bump(rim / 0.004);
  seen.light *= 1.0 + 0.08 * lip;
  seen.shine = (facing.y > 0.0 ? 0.03 : 0.008) * (1.0 - deep) + 0.012 * lip;
  // The wall bends into the face over a finger's breadth: no line is seen where it begins.
  float bent = smoothstep(0.0, 0.03, rim);
  seen.light = mix(1.0, seen.light, bent);
  seen.shine *= bent;
  // The ink cracks along the crease only.
  seen.worn = 0.45 * bump(crease / 0.0014);
  return seen;
}

vec4 printed(vec2 p, vec2 on, float shade, float shine, float worn) {
  if (p.y < 0.0 || p.y > 1.0) return vec4(0.0);
  // A little sharper than the size asks for, as the browser itself shrinks a picture.
  vec4 bare = texture(photo, on, -0.7);
  bare *= itself(on, bare);
  vec4 ink = inkAt(p);
#ifdef DENTED
  // Ink cracks off a fold here more and there less.
  if (worn > 0.01) ink *= 1.0 - worn * smoothstep(-0.3, 0.3, grain(p * vec2(1.0, ASPECT) * 46.0) + 0.5 * grain(p * 310.0));
#endif
#ifdef NEAR
  bare.rgb = fromNear(p, bare);
#endif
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
  made.rgb = made.rgb * shade + shine * made.a;
  made.rgb *= (1.0 + lamp.y * (bump((p.x - lamp.x) / 0.34) - 0.45));
  if (dusk.x > 0.0) {
    // The side towards the lamps takes their colour, a round wall more than a flat one; the other falls into the dark.
    float side = (2.0 * p.x - wallTop.y - wallTop.z) / (wallTop.z - wallTop.y);
    float warm = smoothstep(0.3, 1.0, side) * (max(wallFoot.w, wallTop.w) > 0.5 ? 0.5 : 1.0);
    float dim = 1.0 - smoothstep(-1.0, 0.1, side);
    made.rgb *= mix(vec3(1.0), vec3(1.1, 1.0, 0.86), warm * dusk.x) * (1.0 - 0.18 * dim * dusk.x);
  }
  made.rgb *= 1.0 - dusk.y;
  return vec4(min(made.rgb, vec3(made.a)), made.a);
}

vec4 product(vec2 p) {
#ifndef DENTED
  return printed(p, p, 1.0, 0.0, 0.0);
#else
  // The faces have hard edges: four looks to a pixel.
  vec4 all = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 off = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * 0.5 / (wide * vec2(1.0, ASPECT));
    Seen seen = crushed(p + off);
    if (!seen.gone) all += printed(seen.at, seen.on, seen.light, seen.shine, seen.worn);
  }
  return all * 0.25;
#endif
}

float dark(vec2 p, float dx, float broad, float flat_, float strength) {
  float half_ = (stand.z - stand.y) * 0.5;
  vec2 q = vec2(p.x - (stand.y + stand.z) * 0.5 - dx * half_, (p.y - stand.x + 0.004) / flat_);
  // Under a cup it is round; a bag's foot is straight, so there it is a band that lets go at both ends.
  if (wallFoot.w > 0.5) q.x = max(0.0, abs(q.x) - 0.97 * half_) / (0.4 * (broad - 0.9) * half_);
  else q.x /= broad * half_;
  float r = length(q);
#ifdef WET
  return strength * (r < 0.72 ? mix(1.0, 0.55, r / 0.72) : 0.55 * max(0.0, (1.0 - r) / 0.28));
#else
  // On a dry floor nothing covers where it ends, so there it lets go softly all the way.
  return strength * (1.0 - smoothstep(0.1, 1.0, r));
#endif
}

void main() {
  vec4 it = product(at);
  if (it.a < 1.0) {
    // The dark where it touches the shelf, a fainter one away from the lamp, and in a wet floor its likeness.
    float close = dark(at, 0.0, 1.05, 0.013, 0.95);
    float far = dark(at, dusk.x > 0.0 ? -0.12 : 0.1, 1.5, 0.034, 0.62);
    float shadow = 1.0 - (1.0 - close) * (1.0 - far);
    it += vec4(0.0, 0.0, 0.0, shadow) * (1.0 - it.a);
#ifdef WET
    float foot = footAt(at.x);
    float below = (at.y - foot) / 0.1556;
    if (below > 0.0 && below < 1.0) {
      vec4 seen = vec4(0.0);
      for (int i = -2; i <= 2; i++)
        for (int j = -1; j <= 1; j++)
          seen += product(vec2(at.x + float(j) * 0.006, 2.0 * foot - at.y + float(i) * 0.005));
      float fade = below < 0.35 ? mix(0.26, 0.13, below / 0.35) : mix(0.13, 0.0, (below - 0.35) / 0.65);
      it += seen / 15.0 * fade * (1.0 - it.a);
    }
#endif
  }
  colour = it;
}`;
