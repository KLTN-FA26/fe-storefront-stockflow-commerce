/**
 * The cut from the cafe to the design desk, made in the lens: the cafe goes out of focus until its lamps are discs of
 * light, the lamp over the counter flares, and when focus comes back it is the lamp over the desk. Both photographs
 * have a lamp and the edge of a table top in the same place, so the two are laid on each other and nothing has to be
 * wiped or slid; what is bright goes last, as it does on film.
 *
 * Drawn in plain WebGL on a canvas inside the cafe's picture, one frame per `draw`; nothing runs by itself.
 */

const VERTEX = `#version 300 es
layout(location=0) in vec2 at;
out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D from;
uniform sampler2D to;
uniform vec2 shift;     // the second picture's table edge brought onto the first one's
uniform vec2 radius;    // how far each picture is out of focus, in shares of the width
uniform float cut;      // 0 the first picture, 1 the second
uniform float flare;
uniform vec2 lamp;
out vec4 colour;
const float RATIO = 16.0 / 9.0;
const int TAPS = 56;

vec3 film(vec3 c) { return pow(c, vec3(2.2)); }

// A round iris: every point spreads into a disc of even brightness, and lights outweigh what is around them.
vec3 lens(sampler2D picture, vec2 p, float r) {
  if (r < 0.0004) return film(texture(picture, p).rgb);
  float level = log2(max(1.0, r * 1920.0 / 4.0));
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float a = float(i) * 2.39996;
    vec2 q = p + vec2(cos(a), sin(a) * RATIO) * r * sqrt((float(i) + 0.5) / float(TAPS));
    vec3 c = film(textureLod(picture, clamp(q, 0.001, 0.999), level).rgb);
    // A photograph clips its lamps; out of focus they are as bright as they were in the room.
    c *= 1.0 + 2.6 * smoothstep(0.22, 0.75, max(c.r, max(c.g, c.b))) * smoothstep(0.0, 0.012, r);
    float weight = 1.0 + 9.0 * pow(max(c.r, max(c.g, c.b)), 1.6);
    sum += c * weight;
    all += weight;
  }
  return sum / all;
}

void main() {
  vec3 a = lens(from, uv, radius.x);
  vec3 b = lens(to, uv + shift, radius.y);
  float bright = clamp(dot(a, vec3(0.3, 0.59, 0.11)) * 1.8, 0.0, 1.0);
  float over = smoothstep(0.0, 1.0, clamp(cut * 1.45 - bright * 0.45, 0.0, 1.0));
  vec3 c = mix(a, b, over);
  // The lamp: a warm bloom round it, and the faint streak a wide lens draws from it.
  vec2 d = (uv - lamp) * vec2(1.0, 1.0 / RATIO);
  float far = length(d);
  float bloom = exp(-far * 16.0) * 0.85 + exp(-far * 4.6) * 0.17;
  float streak = exp(-abs(d.y) * 240.0) * exp(-abs(d.x) * 5.0) * 0.12;
  c += flare * (bloom * vec3(1.0, 0.72, 0.42) + streak * vec3(1.0, 0.8, 0.58));
  c = pow(c / (1.0 + max(c - 0.8, 0.0) * 0.6), vec3(1.0 / 2.2));
  float dust = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5;
  colour = vec4(c + dust / 255.0, 1.0);
}`;

export interface FocusPose {
  /** 0 to 1 through the cut. */
  cut: number;
  /** How far the first and the second picture are out of focus, 0 to 1. */
  first: number;
  second: number;
  flare: number;
}

/** The second photograph's table edge stands this much lower than the first one's, in shares of the height. */
export const EDGE_OFFSET = 0.011;
/** The lamp both photographs have, in shares of the picture. */
const LAMP = { x: 0.858, y: 0.13 } as const;
const WIDEST = 0.024;

export interface RackFocus {
  draw(pose: FocusPose): void;
  dispose(): void;
}

const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

/** Null when WebGL 2 or one of the pictures is not to be had: the pictures then dissolve in the stylesheet's way. */
export async function mountRackFocus(
  canvas: HTMLCanvasElement,
  from: string,
  to: string,
  /** Asked once the pictures are here: a journey taken down meanwhile must not touch the canvas of the next one. */
  gone: () => boolean,
): Promise<RackFocus | null> {
  const images = await Promise.all([picture(from), picture(to)]).catch(() => null);
  if (gone()) return null;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!images || !gl || gl.isContextLost()) return null;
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textures = images.map((image, unit) => {
    const small = document.createElement("canvas");
    small.width = 1920;
    small.height = 1080;
    const ctx = small.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, small.width, small.height);
    }
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  });
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [radius, cut, flare] = [at("radius"), at("cut"), at("flare")];
  gl.uniform1i(at("from"), 0);
  gl.uniform1i(at("to"), 1);
  gl.uniform2f(at("shift"), 0, EDGE_OFFSET);
  gl.uniform2f(at("lamp"), LAMP.x, LAMP.y);
  return {
    draw(pose) {
      const width = Math.min(1920, canvas.clientWidth);
      const height = Math.round((width * 9) / 16);
      if (width && canvas.width !== width) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(radius, pose.first ** 1.5 * WIDEST, pose.second ** 1.5 * WIDEST);
      gl.uniform1f(cut, pose.cut);
      gl.uniform1f(flare, pose.flare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      for (const texture of textures) gl.deleteTexture(texture);
    },
  };
}
