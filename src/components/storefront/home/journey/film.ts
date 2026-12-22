/**
 * The projector: the camera's way from the printed blanks to the warehouse and out over the roof (reel.ts), on one canvas the
 * size of the window.
 *
 * A photograph is only true from where it was taken, unless one knows how far away each thing in it stands. Here that is
 * known: the table of blanks has a small depth map, the aisle is a box - floor, two rows of racks, end
 * wall, roof - and the building outside is a paper model of its walls, roof and yard. Every ray of the lens is followed
 * to the surface it meets and takes its colour there, so when the camera moves, what is near moves more than what is far,
 * straight things stay straight, and it can go down the aisle or come down from the sky in one move.
 *
 * Between two rooms the lens passes the wall or the roof that parts them, as a camera on a crane passes a set.
 * Plain WebGL 2; one frame per `draw`, nothing runs by itself. The shaders are built by the browser on the side.
 */

const VERTEX = `#version 300 es
layout(location=0) in vec2 at;
out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

const TAPS = 9;

const HEAD = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 view;     // the window, in widths and heights of a photograph that covers it
uniform vec4 strip;    // way across or up (0, 1), how far along when the shutter opens and closes, the wall between
uniform vec4 here[4];  // the room left and the room gone to: two sets of figures each, as the shutter opens
uniform vec4 then[4];  // and as it closes
uniform int taps;
out vec4 colour;
const vec3 DARK = vec3(0.0052, 0.0047, 0.004);
vec3 film(vec3 c) { return pow(c, vec3(2.2)); }
float noise() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
vec3 look(sampler2D from, vec2 at) { return film(texture(from, at).rgb); }
/** Where in a photograph a point is seen once the lens has moved by \`shift\`: each thing by how near it stands. */
vec2 relief(sampler2D depth, vec2 at, float shift) {
  vec2 q = at;
  for (int i = 0; i < 6; i++) q.x = at.x - shift * textureLod(depth, clamp(q, 0.0, 1.0), 0.0).r;
  return q;
}
`;

const ROOMS = {
  /** a: the photograph's box in the window (left, top, width, height); b.x: the lens to one side, b.y: how close. */
  blanks: `
uniform sampler2D blanks, blanksDepth;
vec3 blanksAt(vec2 at, vec4 a, vec4 b) {
  vec2 aim = a.xy + vec2(0.58, 0.62) * a.zw;
  vec2 q = (aim + (at - aim) / b.y - a.xy) / a.zw;
  // The table goes on into the dark beyond the photograph's own edges.
  float lit = smoothstep(-0.03, 0.13, q.x) * smoothstep(0.0, 0.1, q.y + step(a.y, 0.001)) * smoothstep(1.0, 0.86, q.y);
  q = relief(blanksDepth, q + vec2(b.x * 0.75, 0.0), b.x);
  return mix(DARK, look(blanks, clamp(q, 0.0, 1.0)), lit);
}`,
  /** a: where the aisle's far end is in the window, how far down it the lens is, how far it has risen. */
  aisle: `
uniform sampler2D aisle;
vec3 aisleAt(vec2 at, vec4 a, vec4 b) {
  const vec2 END = vec2(0.4943, 0.5127);  // where the photograph has it
  vec2 r = (at - a.xy) * view * vec2(1.77778, 1.0);
  float t = 1.0 - a.z;
  t = min(t, (r.x < 0.0 ? -0.174 : 0.185) / (abs(r.x) < 1e-4 ? 1e-4 * (r.x < 0.0 ? -1.0 : 1.0) : r.x));
  t = min(t, r.y > 0.0 ? (0.1218 + a.w) / max(r.y, 1e-4) : (0.363 - a.w) / max(-r.y, 1e-4));
  vec3 p = vec3(r * t, a.z + t);
  p.y -= a.w;
  vec2 q = END + p.xy / p.z / vec2(1.77778, 1.0);
  return look(aisle, q);
}`,
  /** a: where the lens is, in metres, and how far it looks down; b.x: how much of the dock's own photograph shows. */
  outside: `
uniform sampler2D sky, dock;
uniform mat3 wall, roof, back, yard;
uniform float foot;                      // the photograph of the dock hangs this much lower than the window's middle
const float WALL = -16.8, EAVE = 3.98, PITCH = 0.13, HALF = 9.0, LEFT = -13.7, RIGHT = 13.2;
vec2 plan(mat3 m, vec2 at) { vec3 q = m * vec3(at, 1.0); return q.xy / q.z; }
// The gate is wider on the photograph from the air than on the one from the yard: its posts are laid on each other.
float gate(float x) {
  if (x < 5.41) return LEFT + (x - LEFT) * (4.74 - LEFT) / (5.41 - LEFT);
  if (x < 8.47) return 4.74 + (x - 5.41) * (9.27 - 4.74) / (8.47 - 5.41);
  return 9.27 + (x - 8.47) * (RIGHT - 9.27) / (RIGHT - 8.47);
}
vec2 dockUv(vec3 d) {
  const float c = 0.99983, s = -0.01834;
  float deep = -d.y * s - d.z * c, up = d.y * c - d.z * s;
  return vec2(0.5 + d.x / deep / 1.0871, 0.5 - up / deep / 0.6115);
}
vec3 outsideAt(vec2 at, vec4 a, vec4 b) {
  vec2 f = (at - 0.5) * view;
  f.y -= foot;
  float c = cos(a.w), s = sin(a.w);
  vec3 r = vec3(f.x * 1.0871, 0.0, 0.0) + vec3(0.0, -s, -c) - f.y * 0.6115 * vec3(0.0, c, -s);
  // Only the sky of the dock's photograph, never the wall under it: that wall stands in its own place below.
  vec2 high = dockUv(vec3(r.x, max(r.y, 0.012), min(r.z, -0.2)));
  // Seen from the air the horizon is far down the picture: the photograph's own sky is drawn together to reach it, and
  // softer the further it is drawn, or its last rows would hang down as threads.
  float low = max(high.y - 0.12, 0.0);
  float down = smoothstep(2.4, 1.5, a.y);
  float soft = min(high.y, 0.12) + 0.095 * (1.0 - exp(-low * 6.0));
  high.y = max(mix(soft, min(high.y, 0.28), down), 0.002);
  vec3 air = film(textureLod(dock, high, (1.0 - down) * clamp(low * 40.0, 0.0, 6.0)).rgb);
  vec3 best = air;
  float near = 1e5;
  // The ground.
  if (r.y < -1e-4) {
    float t = -a.y / r.y;
    vec3 p = a.xyz + r * t;
    near = t;
    vec2 q = plan(yard, vec2(gate(clamp(p.x, LEFT, RIGHT)) + p.x - clamp(p.x, LEFT, RIGHT), p.z));
    vec3 far = look(sky, q);
    float mist = smoothstep(26.0, 70.0, WALL - p.z);
    far = mix(far, air, mist);
    vec3 close = p.z > WALL ? look(dock, dockUv(vec3(p.x, -1.45, min(p.z, -2.4)))) : far;
    best = mix(far, close, b.x);
  }
  // The two sides of the roof, then the wall under it.
  float k = r.y + PITCH * r.z;
  float t = (EAVE + PITCH * (WALL - a.z) - a.y) / k;
  vec3 p = a.xyz + r * t;
  if (t > 0.0 && t < near && p.z < WALL && p.z > WALL - HALF && p.x > LEFT && p.x < RIGHT) {
    near = t; best = look(sky, plan(roof, p.xz));
  }
  k = r.y - PITCH * r.z;
  t = (EAVE + PITCH * (2.0 * HALF - WALL + a.z) - a.y) / k;
  p = a.xyz + r * t;
  if (t > 0.0 && t < near && p.z < WALL - HALF && p.z > WALL - 2.0 * HALF && p.x > LEFT && p.x < RIGHT) {
    near = t; best = look(sky, plan(back, p.xz));
  }
  t = (WALL - a.z) / r.z;
  p = a.xyz + r * t;
  if (t > 0.0 && t < near && p.y > 0.0 && p.y < EAVE && ((p.x > LEFT && p.x < RIGHT) || b.x > 0.5))
    best = mix(look(sky, plan(wall, vec2(gate(clamp(p.x, LEFT, RIGHT)), p.y))), look(dock, dockUv(p - vec3(0.0, 1.45, 0.0))), b.x);
  return best;
}`,
} as const;

type Room = keyof typeof ROOMS;

/** Which two rooms each move of the camera joins. */
const LEGS = {
  warehouse: ["blanks", "aisle"],
  dock: ["aisle", "outside"],
} as const satisfies Record<string, readonly [Room, Room]>;
export type Leg = keyof typeof LEGS;

const join = ([first, second]: readonly [Room, Room]) => `${HEAD}${ROOMS[first]}${ROOMS[second]}
void main() {
  vec3 c = vec3(0.0);
  float shake = taps == 1 ? 0.5 : noise();
  float whole = 1.0 + strip.w;
  for (int i = 0; i < ${TAPS}; i++) {
    if (i >= taps) break;
    float k = (float(i) + shake) / float(taps);
    float gone = mix(strip.y, strip.z, k);
    float axis = strip.x > 0.5 ? 1.0 - uv.y : uv.x;
    float along = axis + gone;
    if (along < 1.0) {
      vec2 at = strip.x > 0.5 ? vec2(uv.x, 1.0 - along) : vec2(along, uv.y);
      c += ${first}At(at, mix(here[0], then[0], k), mix(here[1], then[1], k));
    } else if (along >= whole) {
      float q = along - whole;
      vec2 at = strip.x > 0.5 ? vec2(uv.x, 1.0 - q) : vec2(q, uv.y);
      c += ${second}At(at, mix(here[2], then[2], k), mix(here[3], then[3], k));
    } else {
      // The wall's cut edges catch a little of either room's light.
      float d = along - 1.0, e = whole - along;
      c += DARK + vec3(0.05, 0.036, 0.022) * exp(-d * 60.0) + vec3(0.034, 0.028, 0.022) * exp(-e * 60.0);
    }
  }
  c /= float(taps);
  float dust = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5;
  colour = vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)) + dust / 255.0, 1.0);
}`;

const SAMPLERS: Record<Room, readonly string[]> = {
  blanks: ["blanks", "blanksDepth"],
  aisle: ["aisle"],
  outside: ["sky", "dock"],
};

/** The figures of one instant: how far along the strip of the two rooms, and either room's own two sets. */
export interface Instant {
  along: number;
  rooms: readonly (readonly number[])[];
}

export interface Frame {
  leg: Leg;
  /** The wall between the rooms, in windows. */
  gap: number;
  /** As the shutter opens and as it closes; the same twice for a camera that stands. */
  opens: Instant;
  closes: Instant;
  view: readonly [number, number];
  foot: number;
}

export interface Film {
  /** Puts a picture in the projector under that name. */
  put(name: string, picture: TexImageSource): void;
  has(...names: string[]): boolean;
  /** The pictures a leg is made of. */
  needs(leg: Leg): readonly string[];
  /** True once every shader stands. */
  ready(): boolean;
  /** False when the frame could not be drawn: a picture or a shader is still on its way. */
  draw(frame: Frame): boolean;
  dispose(): void;
}

const WIDEST = 1920;

/** The plane seen in perspective that carries four points to four others; its nine figures, by columns. */
export function carried(
  from: readonly (readonly [number, number])[],
  to: readonly (readonly [number, number])[],
): number[] {
  const rows: number[][] = [];
  from.forEach(([x, y], index) => {
    const [u, v] = to[index]!;
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let column = 0; column < 8; column += 1) {
    let best = column;
    for (let row = column + 1; row < 8; row += 1)
      if (Math.abs(rows[row]![column]!) > Math.abs(rows[best]![column]!)) best = row;
    const pivot = rows[best]!;
    rows[best] = rows[column]!;
    rows[column] = pivot;
    for (let row = 0; row < 8; row += 1) {
      if (row === column) continue;
      const share = rows[row]![column]! / pivot[column]!;
      for (let k = column; k < 9; k += 1) rows[row]![k]! -= share * pivot[k]!;
    }
  }
  const [a, b, c, d, e, f, g, h] = rows.map((row, index) => row[8]! / row[index]!) as [
    number, number, number, number, number, number, number, number,
  ]; // prettier-ignore
  return [a, d, g, b, e, h, c, f, 1];
}

/** The building seen from the air, read off its photograph (in pixels of 1400 x 788), and the same places in metres. */
const seen = (...points: readonly (readonly [number, number])[]) =>
  points.map(([x, y]) => [x / 1400, y / 788] as const);
const [L, R, WALL] = [-13.7, 13.2, -16.8];
const PLANS = {
  wall: carried(
    [[L, 3.98], [R, 3.98], [R, 0], [L, 0]],
    seen([70, 392], [1305, 392], [1288, 520], [102, 520]),
  ),
  roof: carried(
    [[L, WALL - 9], [R, WALL - 9], [R, WALL], [L, WALL]],
    seen([145, 180], [1245, 180], [1305, 392], [70, 392]),
  ),
  back: carried(
    [[L, WALL - 18], [R, WALL - 18], [R, WALL - 9], [L, WALL - 9]],
    seen([172, 124], [1228, 124], [1245, 180], [145, 180]),
  ),
  yard: carried(
    [[L, WALL], [R, WALL], [R, WALL + 5.9], [L, WALL + 5.9]],
    seen([102, 520], [1288, 520], [1330, 705], [60, 705]),
  ),
}; // prettier-ignore

/** Null when WebGL 2 is not to be had. */
export function openFilm(canvas: HTMLCanvasElement): Film | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl || gl.isContextLost()) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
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
  for (const [name, rooms] of Object.entries(LEGS) as [Leg, readonly [Room, Room]][]) {
    const program = gl.createProgram();
    const fragment = build(gl.FRAGMENT_SHADER, join(rooms));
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
  const needs = (leg: Leg) => LEGS[leg].flatMap((room) => SAMPLERS[room]);
  const sets = (instant: Instant) =>
    new Float32Array(Array.from({ length: 16 }, (_, at) => instant.rooms[at >> 2]?.[at & 3] ?? 0));
  return {
    ready,
    needs,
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
      if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(frame) {
      const names = needs(frame.leg);
      if (!ready() || gl.isContextLost() || !names.every((name) => pictures.has(name)))
        return false;
      const { program, places } = programs.get(frame.leg)!;
      const place = (name: string) => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
        return places.get(name)!;
      };
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        1.5,
        WIDEST / Math.max(1, canvas.clientWidth),
      );
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (!width || !height) return false;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      names.forEach((name, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, pictures.get(name)!);
        gl.uniform1i(place(name), unit);
      });
      const { opens, closes } = frame;
      gl.uniform2f(place("view"), ...frame.view);
      gl.uniform4f(
        place("strip"),
        frame.leg === "dock" ? 1 : 0,
        opens.along,
        closes.along,
        frame.gap,
      );
      gl.uniform4fv(place("here"), sets(opens));
      gl.uniform4fv(place("then"), sets(closes));
      gl.uniform1i(place("taps"), opens === closes ? 1 : TAPS);
      if (frame.leg === "dock") {
        gl.uniform1f(place("foot"), frame.foot);
        for (const [name, plan] of Object.entries(PLANS))
          gl.uniformMatrix3fv(place(name), false, plan);
      }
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
