import { PRINT_ZONES } from "../data/landing-assets";
import { printBand } from "./cup-composite";

/**
 * The print band as a real sheet of paper: wrapped round the photographed cup, opened, laid flat as the template a
 * print file is drawn on, and carried on to the next picture.
 *
 * A tapered wall is part of a cone, so the band is a slice of a ring in every state it passes through; only how
 * sharply it is rolled changes. The sheet is therefore never stretched: every line that runs to the cone's tip stays
 * straight and keeps its length, and the only thing animated is the roll along the band (`open`), which goes flat
 * from the free ends towards the line the band still touches the cup by. The outline, the safe area and the shadow
 * follow from the same figures.
 *
 * On the cup the ink is multiplied by the photograph's own light, sampled from the cup's picture, so the printed
 * cup is a printed photograph; off the cup the sheet is lit by the desk lamp. Plain WebGL: one grid of vertices
 * drawn twice (its shadow, itself) and nothing runs unless `draw` is called.
 */

// ---- the band's figures, in the cup picture's own pixels (800 x 1000)
const PICTURE = { width: 800, height: 1000 } as const;
const zone = PRINT_ZONES.cup;
const AXIS = ((zone.centre + zone.footCentre) / 2) * PICTURE.width;
/** Where the cup's axis is across its picture. */
export const CUP_AXIS = AXIS / PICTURE.width;
/** The cup leans a hair on its photograph: how far its axis is off there at the band's top and foot. */
const ASIDE = ((zone.centre - zone.footCentre) / 2) * PICTURE.width;
const R_TOP = zone.halfTop * PICTURE.width;
const R_FOOT = zone.halfBottom * PICTURE.width;
const WALL = (zone.bottom - zone.top) * PICTURE.height;
const SLANT = Math.hypot(WALL, R_TOP - R_FOOT);
const SIN = (R_TOP - R_FOOT) / SLANT;
const COS = WALL / SLANT;
/** The angle the flat piece opens, its two radii, and the middle one. */
const ARC = 2 * Math.PI * SIN;
const OUTER = R_TOP / SIN;
const INNER = R_FOOT / SIN;
const MIDDLE = (OUTER + INNER) / 2;
/** How sharply the band is rolled on the cup (its geodesic curvature seen from the cone's tip). */
const ROLL = COS / SIN;
/** The cone's tip under the cup, up from the picture's top edge being positive. */
const TIP = -(zone.top * PICTURE.height + OUTER * COS);

/** The flat piece's bounding box and corners, measured from the middle of the piece. */
export const FLAT = {
  width: 2 * OUTER * Math.sin(ARC / 2),
  height: OUTER - INNER * Math.cos(ARC / 2),
  top: OUTER - MIDDLE,
  bottom: INNER * Math.cos(ARC / 2) - MIDDLE,
  shoulder: OUTER * Math.cos(ARC / 2) - MIDDLE,
} as const;

/** The photograph's lens: how far it stood and at what height, read off the bow of the cup's rim and foot. */
const LENS = 5970;
const EYE = -308;
/** The lens the free sheet is seen with, in widths of the sheet: closer, so its turning reads. */
const NEAR = 3.1;

// ---- the grid: the band itself plus a margin round it for the shadow's soft edge
const COLUMNS = 168;
const ROWS = 12;
const MARGIN = 150;
const MARGIN_COLUMNS = 6;
const TOTAL = COLUMNS + MARGIN_COLUMNS * 2;
const STRIDE = 10;

export interface BandPose {
  /** The cup's axis, the middle of its picture's height and that height, in stage pixels. */
  cupX: number;
  cupY: number;
  cupHeight: number;
  /** Which part of the band faces the lens, in turns: 0.25 is the first shop name. */
  turn: number;
  /** 0 on the cup, 1 flat. */
  open: number;
  /** 0 where the cup has it, 1 at `x`, `y`. */
  place: number;
  x: number;
  y: number;
  width: number;
  /** Turns of the free sheet, in radians: leaning back, swinging, in its own plane. */
  lean: number;
  swing: number;
  tilt: number;
  /** 0 to 1: how much of the safe area's line has been drawn; the light goes with its end. */
  check: number;
  /** Down the stage: the table the sheet comes to stand on. */
  floor: number;
  /** 0 to 1: the new colour's way round the band. */
  wipe: number;
  opacity: number;
}

export interface BandScene {
  resize(width: number, height: number, ratio: number): void;
  setArt(ink: string, text: string, keepOld: boolean): void;
  draw(pose: BandPose): void;
  dispose(): void;
}

const VERTEX = `#version 300 es
layout(location=0) in vec3 at;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 band; // along (units), down (units), opened, flat share across
uniform vec2 stage;
uniform vec2 eye;
uniform float lens;
uniform vec4 fall; // the shadow: the table's height on the stage, how far it falls aside and away, 1 when drawn
out vec3 vNormal;
out vec4 vBand;
out vec2 vStage;
void main() {
  float w = (lens - at.z) / lens;
  vec2 seen = eye + (at.xy - eye) / w;
  if (fall.w > 0.5) {
    // Laid on the table behind the sheet: each point falls from its height over it.
    float up = max(0.0, fall.x - seen.y);
    seen = vec2(seen.x + up * fall.y, fall.x - up * fall.z);
  }
  vNormal = normal;
  vBand = band;
  vStage = seen;
  gl_Position = vec4((seen.x / stage.x * 2.0 - 1.0) * w, (1.0 - seen.y / stage.y * 2.0) * w, -at.z / 6000.0 * w, w);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec4 vBand;
in vec2 vStage;
uniform int mode;
uniform sampler2D art;
uniform sampler2D before;
uniform sampler2D photo;
uniform vec4 cupBox;
uniform vec4 size; // band length at its middle, slant, outer over middle radius, inner over middle radius
uniform float check;
uniform float wipe;
uniform float turn;
uniform float opacity;
uniform float soft;
out vec4 colour;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Uncoated board: short fibres lying mostly along the band, and a slow unevenness under them.
float fibre(vec2 p) {
  return noise(p * vec2(0.16, 0.62)) * 0.5 + noise(p * vec2(0.5, 0.21) + 31.0) * 0.3 + noise(p * 0.035) * 0.4 - 0.6;
}
vec3 plate(vec3 c) { // what the stylesheet does to the cup's picture: the cut-out brought into the room's light
  c *= 0.94;
  vec3 s = vec3(dot(c, vec3(.393, .769, .189)), dot(c, vec3(.349, .686, .168)), dot(c, vec3(.272, .534, .131)));
  c = mix(c, s, 0.12);
  return mix(vec3(dot(c, vec3(.213, .715, .072))), c, 1.06);
}
void main() {
  float along = vBand.x, down = vBand.y, opened = vBand.z;
  float widen = mix(size.z, size.w, down / size.y);
  float off = smoothstep(0.0, 0.5, opened);
  // On the cup the two ends are glued: they meet with a hair to spare, and no edge shows until the band opens.
  float ends = min(along, size.x - along) * widen + (1.0 - off) * 1.6;
  float edge = min(ends, min(down, size.y - down));
  if (mode == 1) {
    float dark = smoothstep(-soft, soft * 0.9, edge);
    colour = vec4(0.0, 0.0, 0.0, dark * opacity);
    return;
  }
  float cover = clamp(edge / fwidth(edge) + 0.5, 0.0, 1.0);
  if (cover < 0.02) discard;
  vec2 uv = vec2(along / size.x, down / size.y);
  vec3 ink = texture(art, uv).rgb;
  // The new colour goes round from the left, its front still wet.
  float from = fract(uv.x - turn + 0.5) + (noise(vec2(down * 0.02, 3.0)) - 0.5) * 0.05;
  float front = wipe * 1.2 - 0.1;
  ink = mix(ink, texture(before, uv).rgb, smoothstep(front - 0.004, front + 0.004, from));
  float wet = (1.0 - wipe) * step(from, front) * smoothstep(0.16, 0.0, front - from);

  float grain = fibre(vec2(along, down));
  float covered = 1.0 - smoothstep(0.55, 0.95, min(ink.r, min(ink.g, ink.b)));

  vec3 n = normalize(vNormal);
  bool front_ = n.z > 0.0;
  if (!front_) { n = -n; ink = vec3(0.93, 0.915, 0.88); covered = 0.0; }

  // On the cup: the photograph's light.
  vec4 shot = texture(photo, (vStage - cupBox.xy) / cupBox.zw);
  vec3 onCup = plate(ink * shot.rgb) * (1.0 + grain * 0.07);
  // Off it: the lamp above on the right, the room from the left, the sheet's own shading.
  vec3 lamp = normalize(vec3(0.42, 0.62, 0.66));
  float key = max(dot(n, lamp), 0.0);
  float room = max(dot(n, normalize(vec3(-0.8, 0.15, 0.55))), 0.0);
  vec3 light = vec3(1.0, 0.975, 0.93) * key * 0.9 + vec3(0.72, 0.78, 0.84) * room * 0.2 + 0.1;
  if (!front_) light *= 0.62;
  float sheen = pow(max(dot(reflect(-lamp, n), vec3(0.0, 0.0, 1.0)), 0.0), 18.0) * covered;
  vec3 free = plate(ink * light * (1.0 + grain * 0.1)) + sheen * vec3(0.10, 0.095, 0.08);
  // The cut edge catches the light.
  free += (1.0 - smoothstep(0.0, 2.6, edge)) * 0.09;

  vec3 c = mix(onCup, free, off);
  c += wet * covered * 0.22;
  float a = cover * mix(shot.a, 1.0, off);

  if (check > 0.0) {
    // The safe area's line is drawn behind a light that goes along the band.
    float head = check * 1.16 - 0.08;
    float px = fwidth(edge);
    float line = 1.0 - smoothstep(0.7 * px, 1.7 * px, abs(edge - 26.0));
    float run = ends < min(down, size.y - down) + 0.5 ? down : along;
    line *= smoothstep(0.38, 0.42, abs(fract(run / 26.0) - 0.5) * 2.0);
    vec3 mark = covered > 0.5 ? vec3(0.98) : vec3(0.16);
    c = mix(c, mark, line * 0.72 * step(uv.x, head));
    float beam = exp(-pow((uv.x - head) / 0.011, 2.0)) + 0.34 * exp(-pow((uv.x - head + 0.035) / 0.045, 2.0));
    c += beam * vec3(0.26, 0.24, 0.2) * step(0.001, 1.0 - check) * smoothstep(0.0, 0.06, check) * smoothstep(1.0, 0.94, check);
  }
  a *= opacity;
  colour = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** Turns `v` by the free sheet's three turns: out of the cone's lean, level in its plane, then as the pose has it. */
function turner(pose: BandPose) {
  const { place } = pose;
  // The band still leans in with the wall where it touches the cup; and the middle of the piece is not where it
  // touches, so the piece also has to come level.
  const upright = -Math.asin(SIN) * place;
  const level = (0.5 - pose.turn) * ARC * place + pose.tilt;
  const [c1, s1] = [Math.cos(upright), Math.sin(upright)];
  const [c2, s2] = [Math.cos(level), Math.sin(level)];
  const [c3, s3] = [Math.cos(-pose.lean), Math.sin(-pose.lean)];
  const [c4, s4] = [Math.cos(pose.swing), Math.sin(pose.swing)];
  const plane = (x: number, y: number, z: number): [number, number, number] => {
    const x2 = x * c2 - y * s2;
    const y2 = x * s2 + y * c2;
    const y3 = y2 * c3 - z * s3;
    const z3 = y2 * s3 + z * c3;
    return [x2 * c4 + z3 * s4, y3, -x2 * s4 + z3 * c4];
  };
  return {
    plane,
    all: (x: number, y: number, z: number) => plane(x, y * c1 - z * s1, y * s1 + z * c1),
  };
}

function compile(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  if (process.env.NODE_ENV !== "production") console.warn(gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}

/** Sets the sheet up on `canvas`; null without WebGL 2, and then the cup keeps its printed band. */
export function mountBand(canvas: HTMLCanvasElement, cup: HTMLImageElement): BandScene | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl || gl.isContextLost()) return null;
  const program = compile(gl);
  if (!program) return null;
  gl.useProgram(program);

  const names = [
    "stage", "eye", "lens", "fall", "mode", "art", "before", "photo", "cupBox", "size", "check", "wipe", "turn",
    "opacity", "soft",
  ] as const; // prettier-ignore
  const at = Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof names)[number], WebGLUniformLocation | null>;

  // ---- the sheet's grid; the cup it stands round, seen only by the depth test
  const vertices = new Float32Array((TOTAL + 1) * (ROWS + 3) * STRIDE);
  const lines = ROWS + 3;
  const indices = new Uint16Array(TOTAL * (lines - 1) * 6);
  let n = 0;
  for (let i = 0; i < TOTAL; i += 1) {
    for (let j = 0; j < lines - 1; j += 1) {
      const a = i * lines + j;
      const b = a + lines;
      indices.set([a, b, a + 1, a + 1, b, b + 1], n);
      n += 6;
    }
  }
  const CUP_SIDES = 48;
  const block = new Float32Array((CUP_SIDES + 1) * 2 * STRIDE);
  const makeArray = (data: Float32Array, use: number) => {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, use);
    for (const [slot, count, offset] of [
      [0, 3, 0],
      [1, 3, 3],
      [2, 4, 6],
    ] as const) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, STRIDE * 4, offset * 4);
    }
    return { array, buffer };
  };
  const sheet = makeArray(vertices, gl.DYNAMIC_DRAW);
  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const solid = makeArray(block, gl.DYNAMIC_DRAW);

  // ---- textures: the artwork, the one before it, the photograph of the bare cup
  const makeTexture = (unit: number, mips: boolean) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    return texture;
  };
  const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
  const arts = [makeTexture(0, true), makeTexture(1, true)];
  const photo = makeTexture(2, true);
  // The photograph's own pixels, not its size on the page: half of it is plenty for light and shade.
  const small = document.createElement("canvas");
  small.width = PICTURE.width;
  small.height = PICTURE.height;
  small.getContext("2d")?.drawImage(cup, 0, 0, small.width, small.height);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
  gl.generateMipmap(gl.TEXTURE_2D);
  let current = 0;
  let drawn = "";

  const size = { width: 1, height: 1 };

  /** Fills the grid for a pose: every column is one straight line of the paper, from the cone's tip outwards. */
  const roll = (pose: BandPose) => {
    const k = pose.cupHeight / PICTURE.height;
    const { place, open } = pose;
    const grown = mix(1, pose.width / (FLAT.width * k), place) * k;
    const { all } = turner(pose);
    const touch = pose.turn * ARC;
    const far = Math.max(
      pose.turn - Math.floor(pose.turn),
      1 - (pose.turn - Math.floor(pose.turn)),
    );
    const opened = (theta: number) => {
      const away = Math.min(1, Math.abs(theta / ARC - pose.turn) / far);
      return smooth((open * 1.75 - (1 - away)) / 0.75);
    };
    // A sheet that has been rolled never lies dead flat: its ends keep a trace of it.
    const curl = (theta: number) => {
      const o = opened(theta);
      const end = Math.abs(theta / ARC - 0.5) * 2;
      return ROLL * mix(1, 0.035 * end * end, o);
    };
    const edge = MARGIN / MIDDLE;
    const angles: number[] = [];
    for (let i = 0; i <= TOTAL; i += 1) {
      const inBand = (i - MARGIN_COLUMNS) / COLUMNS;
      angles.push(
        inBand < 0
          ? (inBand * COLUMNS * edge) / MARGIN_COLUMNS
          : inBand > 1
            ? ARC + ((inBand - 1) * COLUMNS * edge) / MARGIN_COLUMNS
            : inBand * ARC,
      );
    }
    const rays: number[][] = [];
    /** Walks out from the line that touches the cup, carrying the direction to the tip and the way along. */
    const walk = (list: readonly number[], indexOf: (row: number) => number) => {
      let [gx, gy, gz] = [0, COS, SIN];
      let [tx, ty, tz] = [1, 0, 0];
      let theta = touch;
      list.forEach((next, row) => {
        const total = next - theta;
        const steps = Math.max(1, Math.ceil(Math.abs(total) / 0.008));
        const d = total / steps;
        for (let s = 0; s < steps; s += 1) {
          const bend = curl(Math.min(ARC, Math.max(0, theta + d / 2)));
          // The frame turns about n + bend * g, n being square to the paper (g x t).
          const nx = gy * tz - gz * ty;
          const ny = gz * tx - gx * tz;
          const nz = gx * ty - gy * tx;
          const long = Math.hypot(1, bend);
          const [ax, ay, az] = [
            (nx + bend * gx) / long,
            (ny + bend * gy) / long,
            (nz + bend * gz) / long,
          ];
          const c = Math.cos(d * long);
          const si = Math.sin(d * long);
          const spin = (x: number, y: number, z: number): [number, number, number] => {
            const dot = (ax * x + ay * y + az * z) * (1 - c);
            return [
              x * c + (ay * z - az * y) * si + ax * dot,
              y * c + (az * x - ax * z) * si + ay * dot,
              z * c + (ax * y - ay * x) * si + az * dot,
            ];
          };
          [gx, gy, gz] = spin(gx, gy, gz);
          [tx, ty, tz] = spin(tx, ty, tz);
          theta += d;
        }
        // The printed side looks away from the cup.
        rays[indexOf(row)] = [
          gx, gy, gz,
          -(gy * tz - gz * ty), -(gz * tx - gx * tz), -(gx * ty - gy * tx),
        ]; // prettier-ignore
      });
    };
    const split = angles.findIndex((angle) => angle >= touch);
    const first = split < 0 ? angles.length : split;
    walk(angles.slice(first), (row) => first + row);
    walk(angles.slice(0, first).reverse(), (row) => first - 1 - row);

    // The middle of the piece, where it is now and where the pose wants it.
    const centre = Math.min(TOTAL, MARGIN_COLUMNS + COLUMNS / 2);
    const heart = rays[centre]!.slice(0, 3).map((part) => part * MIDDLE) as [
      number,
      number,
      number,
    ];
    const cupTop = pose.cupY - pose.cupHeight / 2;
    const now = [pose.cupX + heart[0] * k, cupTop - (TIP + heart[1]) * k, heart[2] * k] as const;
    // Off the cup towards the lens first, open at the back as it is, and only then to its side.
    const lift = Math.sin(Math.PI * Math.min(1, place)) * 0.34 * pose.cupHeight;
    const aside = smooth((place - 0.12) / 0.88);
    const goal = [
      mix(now[0], pose.x, aside),
      mix(now[1], pose.y, aside) - lift * 0.12,
      mix(now[2], 0, place) + lift,
    ] as const;

    let o = 0;
    for (let i = 0; i <= TOTAL; i += 1) {
      const [gx, gy, gz, nx, ny, nz] = rays[i] as [number, number, number, number, number, number];
      const theta = angles[i]!;
      const share = opened(Math.min(ARC, Math.max(0, theta)));
      const [mx, my, mz] = all(nx, ny, nz);
      for (let j = 0; j < lines; j += 1) {
        const down =
          j === 0 ? -MARGIN : j === lines - 1 ? SLANT + MARGIN : ((j - 1) / ROWS) * SLANT;
        const reach = OUTER - down;
        const [x, y, z] = all(gx * reach - heart[0], gy * reach - heart[1], gz * reach - heart[2]);
        vertices[o] =
          goal[0] + x * grown + ASIDE * (1 - (2 * down) / SLANT) * k * (1 - Math.min(1, place * 4));
        vertices[o + 1] = goal[1] - y * grown;
        vertices[o + 2] = goal[2] + z * grown;
        vertices[o + 3] = mx;
        vertices[o + 4] = my;
        vertices[o + 5] = mz;
        vertices[o + 6] = theta * MIDDLE;
        vertices[o + 7] = down;
        vertices[o + 8] = Math.max(share, smooth(place * 3));
        vertices[o + 9] = 0;
        o += STRIDE;
      }
    }
    return k;
  };

  const eyeOf = (pose: BandPose, k: number) => {
    const cupTop = pose.cupY - pose.cupHeight / 2;
    return {
      x: mix(pose.cupX, pose.x, pose.place),
      y: mix(cupTop - EYE * k, pose.y, pose.place),
      // Both lenses scale with the cup, so a window's size changes nothing in the picture.
      lens: mix(LENS * k, NEAR * pose.width, pose.place),
    };
  };

  return {
    resize(width, height, ratio) {
      size.width = width;
      size.height = height;
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0, 0, w, h);
    },
    setArt(ink, text, keepOld) {
      const key = `${ink}|${text}`;
      if (!ink || key === drawn) return;
      if (keepOld && drawn) current = 1 - current;
      const first = !drawn;
      drawn = key;
      const art = printBand(ink, text);
      for (const index of first || !keepOld ? [0, 1] : [current]) {
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, arts[index]!);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
        gl.generateMipmap(gl.TEXTURE_2D);
        if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      }
    },
    draw(pose) {
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!drawn || pose.opacity <= 0) return;
      const k = pose.cupHeight / PICTURE.height;
      /** Rolls the grid for a pose and sets the lens for it. */
      const set = (next: BandPose) => {
        roll(next);
        const eye = eyeOf(next, k);
        gl.bindVertexArray(sheet.array);
        gl.bindBuffer(gl.ARRAY_BUFFER, sheet.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
        gl.uniform2f(at.eye, eye.x, eye.y);
        gl.uniform1f(at.lens, eye.lens);
      };
      const paper = () => {
        gl.uniform1i(at.mode, 0);
        gl.uniform1f(at.opacity, pose.opacity);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      };

      gl.uniform2f(at.stage, size.width, size.height);
      gl.uniform4f(at.fall, 0, 0, 0, 0);
      gl.uniform1i(at.art, current);
      gl.uniform1i(at.before, 1 - current);
      gl.uniform1i(at.photo, 2);
      gl.uniform4f(
        at.cupBox,
        pose.cupX - AXIS * k,
        pose.cupY - pose.cupHeight / 2,
        PICTURE.width * k,
        pose.cupHeight,
      );
      gl.uniform4f(at.size, ARC * MIDDLE, SLANT, OUTER / MIDDLE, INNER / MIDDLE);
      gl.uniform1f(at.wipe, pose.wipe);
      gl.uniform1f(at.turn, pose.turn);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // The cup hides what is behind it, until the sheet has left it.
      if (pose.place < 1) {
        const eye = eyeOf({ ...pose, place: 0 }, k);
        gl.uniform2f(at.eye, eye.x, eye.y);
        gl.uniform1f(at.lens, eye.lens);
        const cupTop = pose.cupY - pose.cupHeight / 2;
        let o = 0;
        for (let i = 0; i <= CUP_SIDES; i += 1) {
          const angle = (i / CUP_SIDES) * Math.PI * 2;
          for (const down of [115, 915]) {
            const wall = R_TOP + ((R_FOOT - R_TOP) * (down - zone.top * 1000)) / WALL;
            const radius = wall * 0.982;
            block[o] = pose.cupX + Math.sin(angle) * radius * k;
            block[o + 1] = cupTop + down * k;
            block[o + 2] = Math.cos(angle) * radius * k;
            o += STRIDE;
          }
        }
        gl.bindVertexArray(solid.array);
        gl.bindBuffer(gl.ARRAY_BUFFER, solid.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, block);
        gl.colorMask(false, false, false, false);
        gl.uniform1i(at.mode, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (CUP_SIDES + 1) * 2);
        gl.colorMask(true, true, true, true);
      }

      gl.uniform1f(at.check, 0);
      if (pose.open <= 0 && pose.place <= 0) {
        set(pose);
        paper();
        return;
      }
      // The cup keeps its print: what comes off is the template it was printed from. The turns are the free sheet's; with
      // them the print would sink into the cup and come out of it again in splinters.
      set({ ...pose, open: 0, place: 0, lean: 0, swing: 0, tilt: 0 });
      paper();
      // From here on the sheet is in front of the cup or beside it.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      set(pose);
      // Still rolled and in the air it has none: folded over itself, its outline is no shadow's.
      const near =
        smooth((pose.place - 0.55) / 0.45) * smooth((pose.open - 0.8) / 0.2) * pose.opacity;
      if (near > 0) {
        // One shadow on the table behind it, dense where it stands, gone a little way off.
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(at.mode, 1);
        for (const [aside, away, blur, dark] of [
          [0.1, 0.17, 90, 0.5],
          [0.02, 0.035, 30, 0.55],
        ] as const) {
          gl.uniform4f(at.fall, pose.floor, aside, away, 1);
          gl.uniform1f(at.soft, blur);
          gl.uniform1f(at.opacity, dark * near);
          gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        }
        gl.uniform4f(at.fall, 0, 0, 0, 0);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.uniform1f(at.check, pose.check);
      paper();
    },
    dispose() {
      gl.deleteProgram(program);
      for (const texture of [...arts, photo]) gl.deleteTexture(texture);
      for (const buffer of [sheet.buffer, solid.buffer, elements]) gl.deleteBuffer(buffer);
      gl.deleteVertexArray(sheet.array);
      gl.deleteVertexArray(solid.array);
    },
  };
}
