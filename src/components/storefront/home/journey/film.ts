/**
 * The projector: every leg of the camera between the places of the journey (reel.ts), and the places themselves, drawn
 * on one canvas.
 *
 * A photograph is only true from where it was taken, so the camera never goes into one further than it can show: a
 * picture turns, passes or comes nearer as one rigid piece - no edge in it ever bends or leans - and a thing is not
 * brought nearer than its picture is sharp; before that the next photograph, taken closer or from another side, has
 * taken over. Depth comes from things that really stand apart: the cup, the sill and the window before the plant.
 * Every frame is gathered over the time a shutter is open, as a camera does, and nothing is drawn out at rest.
 *
 * Plain WebGL 2. The shaders are built by the browser on the side and the pictures decoded off the page's thread, so
 * getting ready costs the scroll nothing. One frame per `draw`; nothing runs by itself.
 */

const VERTEX = `#version 300 es
layout(location=0) in vec2 at;
out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

const TAPS = 20;
const HEAD = `#version 300 es
precision highp float;
#define TAPS ${TAPS}
in vec2 uv;
uniform sampler2D a;     // the place left
uniform sampler2D b;     // the place gone to
uniform float p;         // how far along, 0 to 1
uniform float open;      // how much of that goes by while the shutter is open
uniform float sa;        // how close the lens is on either picture while it stands there
uniform float sb;
uniform float settle;    // how much closer the second is met before it settles
uniform vec4 way;
uniform vec4 more;
out vec4 colour;
const vec3 DARK = vec3(0.0062, 0.0056, 0.0048);

vec3 film(vec3 c) { return pow(c, vec3(2.2)); }
float noise() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
vec2 spot;               // the point of the frame being looked at, and how far out of focus it is
float haze = 0.0;
float lod(float travelled) {
  return log2(max(1.0, max(travelled * 2240.0 / float(TAPS) * 1.4, haze * 2240.0 * 0.42)));
}
/** The lens pulls its focus as one picture takes over from the other: 1 at at, 0 well before and after. */
float pull(float t, float at) { float d = (t - at) / 0.13; return exp(-d * d); }
vec3 one(vec2 at, float level) { return film(textureLod(a, 0.5 + (at - 0.5) / sa, level).rgb); }
vec3 two(vec2 at, float level) { return film(textureLod(b, 0.5 + (at - 0.5) / sb, level).rgb); }
void show(vec3 c) {
  float dust = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5;
  colour = vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)) + dust / 255.0, 1.0);
}
`;

/** The frame at one moment `t` of the leg, gathered over the open shutter. */
const GATHER = `
void main() {
  int taps = open < 0.0004 ? 1 : TAPS;
  // Every point starts its row of taps elsewhere, so they never show as copies of an edge.
  float shake = taps == 1 ? 0.5 : noise();
  vec3 c = vec3(0.0);
  for (int i = 0; i < TAPS; i++) {
    if (i >= taps) break;
    haze = 0.0075 * blurred(p);
    float turn = 2.39996 * float(i) + 6.28318 * shake;
    spot = uv + haze * sqrt((float(i) + 0.5) / float(TAPS)) * vec2(cos(turn), sin(turn) * 1.7778);
    c += frame(clamp(p + ((float(i) + shake) / float(taps) - 0.5) * open, 0.0, 1.0));
  }
  show(c / float(taps));
}`;

const SHADERS = {
  /** Standing still. `more`: the label under the scanner - how far down its print has come, and its box. */
  stand: `
void main() {
  vec2 at = 0.5 + (uv - 0.5) / sa;
  vec3 c = one(uv, 0.0);
  if (more.x > 0.0) {
    float line = mix(more.y, more.z, more.x);
    c = mix(c, film(textureLod(b, at, 0.0).rgb), step(at.y, line));
    float lit = smoothstep(0.0, 0.02, more.x) * smoothstep(1.0, 0.97, more.x);
    float across = smoothstep(way.x - 0.01, way.x, at.x) * smoothstep(way.y + 0.01, way.y, at.x);
    float d = abs(at.y - line);
    c += lit * across * vec3(1.0, 0.05, 0.03) * (exp(-d * 1500.0) * 1.6 + exp(-d * 90.0) * 0.12);
  }
  show(c);
}`,

  /**
   * The lens goes over to the next place: turning, rising or passing the end of a wall. way.xy: towards which side;
   * way.z: the dark thing passed on the way, in frames; way.w: 1 where its near edge catches the light.
   */
  pass:
    `
float blurred(float t) { return 0.0; }
vec3 frame(float t) {
  bool flat_ = way.x != 0.0;
  float axis = flat_ ? (way.x > 0.0 ? spot.x : 1.0 - spot.x) : (way.y > 0.0 ? spot.y : 1.0 - spot.y);
  float whole = 1.0 + way.z;
  float gone = axis + t * whole;
  float level = lod(open * whole * (flat_ ? 1.0 : 0.5625));
  vec3 c = DARK + way.w * vec3(0.03, 0.021, 0.012) * exp(-max(0.0, gone - 1.0) * 26.0);
  float soft = 0.012;
  // The soft edges lie in the gap, not in the pictures: standing still, a picture fills the frame to its last line.
  float first = 1.0 - smoothstep(1.0, 1.0 + soft, gone);
  float second = smoothstep(whole - soft, whole, gone);
  if (first > 0.0) {
    float q = flat_ ? (way.x > 0.0 ? gone : 1.0 - gone) : (way.y > 0.0 ? gone : 1.0 - gone);
    c = mix(c, one(flat_ ? vec2(q, spot.y) : vec2(spot.x, q), level), first);
  }
  if (second > 0.0) {
    float q = gone - whole;
    q = (flat_ ? way.x : way.y) > 0.0 ? q : 1.0 - q;
    vec2 at = flat_ ? vec2(q, spot.y) : vec2(spot.x, q);
    at = 0.5 + (at - 0.5) / mix(settle, 1.0, t);
    c = mix(c, two(at, level), second);
  }
  return c;
}` + GATHER,

  /** Up to one thing: way.xy in the first picture, way.zw the same thing in the second, more.x times larger. */
  push:
    `
// The second picture takes over when it is about to fill the frame, not before: there is never one inside the other.
float taken() { return 1.0 - log(1.2) / log(more.x * sb / sa); }
float blurred(float t) { return pull(t, taken()); }
vec3 frame(float t) {
  // One point of the frame stands still while everything runs out from it, evenly: each moment as much again.
  float whole = more.x * sb / sa;
  float s = pow(whole, t);
  vec2 here = 0.5 + (way.xy - 0.5) * sa;
  vec2 there = 0.5 + (way.zw - 0.5) * sb;
  vec2 still = (there - here * whole) / (1.0 - whole);
  vec2 d = (spot - still) / s;
  float speed = open * log(whole) * length(d);
  float shown = smoothstep(taken() - 0.07, taken() + 0.07, t);
  vec3 c = shown < 1.0 ? one(still + d, lod(speed)) : vec3(0.0);
  if (shown > 0.0) c = mix(c, two(still + d * whole, lod(speed * whole)), shown);
  return c;
}` + GATHER,

  /**
   * Over the cup on the desk and out through the window. The office is laid out in depth - the cup, the desk going
   * away to the sill, the wall with the window in it, the plant behind - and the camera goes straight at the press.
   */
  through:
    `
uniform sampler2D behind; // the office without the cup; its alpha is the cup's own shape
float blurred(float t) { return pull(t, 0.5); }
vec3 frame(float t) {
  const vec2 AIM = vec2(0.307, 0.335);  // the press, as it stands in the window
  const vec2 THERE = vec2(0.5, 0.49);   // and where it stands in its own picture
  const float WALL = 0.43;
  const float CUP = 0.2;
  const float SILL = 0.632;
  float whole = 2.1 * sb / sa;
  float s = pow(whole, t);
  float f = 1.0 - 1.0 / s;              // the way gone, the plant being 1 away
  vec2 there = 0.5 + (THERE - 0.5) * sb;
  vec2 here = 0.5 + (AIM - 0.5) * sa;
  // The lens drifts over to where the press stands in the next picture.
  vec2 aim = here + (there - here) * smoothstep(0.0, 1.0, t);
  vec2 d = (spot - aim) / sa;
  float gone = open * log(whole);
  if (f < CUP - 0.01) {
    float near = CUP / (CUP - f);
    vec2 q = AIM + d / near;
    float level = lod(gone * length(d) * (1.0 - f) / (CUP - f));
    float cup = textureLod(behind, q, min(level, 3.0)).a;
    if (cup > 0.5 && q.x > 0.18 && q.x < 0.37 && q.y > 0.52) return film(textureLod(a, q, level).rgb);
  }
  if (f < WALL) {
    float level = lod(gone * length(d) * (1.0 - f) / (WALL - f));
    // The desk: a level plane, from under the lens to the sill.
    if (d.y > 0.0) {
      float z = WALL * (SILL - AIM.y) / d.y;
      if (z + f < WALL) return film(textureLod(behind, AIM + d * z / (z + f), level).rgb);
    }
    vec2 q = AIM + d * (WALL - f) / WALL;
    bool glass = q.x > 0.219 && q.y < SILL + max(0.0, q.x - 0.36) * 0.118;
    if (!glass) return film(textureLod(behind, q, level).rgb);
  }
  vec2 far = AIM + d * (1.0 - f);
  vec3 c = film(textureLod(behind, far, lod(gone * length(d) * (1.0 - f))).rgb);
  vec2 next = 0.5 + ((THERE - 0.5) * sb + (far - AIM) * whole * sa) / sb;
  // Beside the press the machines further on are still there, until it fills the frame.
  float shown = smoothstep(0.4, 0.58, t) * max(smoothstep(0.0, 0.3, 1.0 - next.x), smoothstep(0.55, 0.75, t));
  if (shown > 0.0) c = mix(c, film(textureLod(b, next, lod(gone * length(far - AIM) * whole)).rgb), shown);
  return c;
}` + GATHER,
} as const;

export type Leg = keyof typeof SHADERS;

export interface Frame {
  leg: Leg;
  from: string;
  to?: string;
  /** 0 to 1, already eased, and how much of it goes by in this frame. */
  p?: number;
  open?: number;
  sa?: number;
  sb?: number;
  settle?: number;
  way?: readonly number[];
  more?: readonly number[];
}

export interface Film {
  /** Puts a picture in the projector under that name. */
  put(name: string, picture: TexImageSource): void;
  has(...names: string[]): boolean;
  /** True once every shader stands. */
  ready(): boolean;
  /** False when the frame could not be drawn: a picture or a shader is still on its way. */
  draw(frame: Frame): boolean;
  dispose(): void;
}

const WIDEST = 1920;

/** Null when WebGL 2 is not to be had. */
export function openFilm(canvas: HTMLCanvasElement): Film | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl || gl.isContextLost()) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const build = (kind: number, source: string) => {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const vertex = build(gl.VERTEX_SHADER, VERTEX);
  const programs = new Map<
    Leg,
    { program: WebGLProgram; places: Map<string, WebGLUniformLocation | null> }
  >();
  for (const [name, body] of Object.entries(SHADERS) as [Leg, string][]) {
    const program = gl.createProgram();
    const fragment = build(gl.FRAGMENT_SHADER, HEAD + body);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(fragment);
    programs.set(name, { program, places: new Map() });
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const pictures = new Map<string, WebGLTexture>();
  let stands = false;
  const ready = () => {
    if (stands) return true;
    for (const [name, { program }] of programs) {
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
        return false;
      if (process.env.NODE_ENV !== "production" && !gl.getProgramParameter(program, gl.LINK_STATUS))
        console.warn(name, gl.getProgramInfoLog(program));
    }
    return (stands = true);
  };
  const four = (values: readonly number[] = []) =>
    [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0, values[3] ?? 0] as const;
  return {
    ready,
    has: (...names) => names.every((name) => pictures.has(name)),
    put(name, picture) {
      let texture = pictures.get(name);
      if (!texture) {
        texture = gl.createTexture();
        pictures.set(name, texture);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(frame) {
      const names = [
        frame.from,
        frame.to ?? frame.from,
        ...(frame.leg === "through" ? [`${frame.from}-behind`] : []),
      ];
      if (!ready() || gl.isContextLost() || !names.every((name) => pictures.has(name)))
        return false;
      const { program, places } = programs.get(frame.leg)!;
      const place = (name: string) => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
        return places.get(name)!;
      };
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      const width = Math.min(WIDEST, Math.round(canvas.clientWidth * ratio));
      if (width && canvas.width !== width) {
        canvas.width = width;
        canvas.height = Math.round((width * 9) / 16);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      ["a", "b", "behind"].forEach((sampler, unit) => {
        const texture = names[unit];
        if (!texture) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, pictures.get(texture)!);
        gl.uniform1i(place(sampler), unit);
      });
      gl.uniform1f(place("p"), frame.p ?? 0);
      gl.uniform1f(place("open"), frame.open ?? 0);
      gl.uniform1f(place("sa"), frame.sa ?? 1);
      gl.uniform1f(place("sb"), frame.sb ?? 1);
      gl.uniform1f(place("settle"), frame.settle ?? 1);
      gl.uniform4f(place("way"), ...four(frame.way));
      gl.uniform4f(place("more"), ...four(frame.more));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    },
    dispose() {
      for (const { program } of programs.values()) gl.deleteProgram(program);
      for (const texture of pictures.values()) gl.deleteTexture(texture);
      gl.deleteShader(vertex);
      gl.deleteBuffer(buffer);
    },
  };
}

/** A picture's file, decoded away from the page's own thread. */
export async function fetchPicture(src: string): Promise<ImageBitmap> {
  const answer = await fetch(src);
  if (!answer.ok) throw new Error(`${src}: ${answer.status}`);
  return createImageBitmap(await answer.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
}
