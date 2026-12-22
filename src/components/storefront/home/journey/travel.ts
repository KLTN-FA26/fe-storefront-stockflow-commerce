/**
 * The first leg of the camera's way: along one long table top, out of the cafe, past the wall between the rooms and
 * into the design office. Both photographs show a table edge at the same height, so the two tables are one.
 *
 * The pictures are not slid. The camera moves by one distance, and every line of the frame moves by what that distance
 * is worth at its depth: the rooms behind the table least, the table's far edge a little more, the boards under the
 * lens most. Each frame is gathered over the time a shutter is open, so what goes by fast is drawn out along the way
 * it goes, and nothing is when the camera stands.
 *
 * Plain WebGL on a canvas inside the cafe's picture; one frame per `draw`, nothing runs by itself.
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
uniform float lower;   // how much lower the second picture has the table's edge
uniform float way;     // how far the camera has gone, 0 to 1
uniform float shutter; // how much of the way goes by while the shutter is open
out vec4 colour;
const float EDGE = 0.614;
const float HORIZON = 0.36;
const float ROOM = 1.2;  // the way between the two pictures, in their own widths, at the rooms' depth
const float TABLE = 1.34; // the same at the table's far edge
const int TAPS = 28;

vec3 film(vec3 c) { return pow(c, vec3(2.2)); }
float mirror(float x) { return 1.0 - abs(mod(x, 2.0) - 1.0); }

vec3 frame(float gone, float blur) {
  float level = log2(max(1.0, blur * 1920.0 / float(TAPS) * 1.6));
  // The rooms, and the wall between them, its near edge just catching the light.
  float x = uv.x + gone * ROOM;
  vec3 room;
  if (x < 1.0) room = film(textureLod(from, vec2(x, uv.y), level).rgb);
  else if (x > ROOM) room = film(textureLod(to, vec2(x - ROOM, uv.y + lower), level).rgb);
  else {
    float across = (x - 1.0) / (ROOM - 1.0);
    room = vec3(0.0072, 0.0066, 0.0058) + vec3(0.05, 0.034, 0.02) * exp(-across * 16.0) * (1.0 - uv.y);
  }
  // The table: a plane going away to the horizon, so a line of it moves by its distance from there.
  float deep = max(uv.y - HORIZON, 0.02) / (EDGE - HORIZON);
  float all = TABLE * deep;
  float t = uv.x + gone * all;
  vec3 one = film(textureLod(from, vec2(mirror(t), uv.y), level).rgb);
  vec3 two = film(textureLod(to, vec2(mirror(t - all), uv.y + lower), level).rgb);
  float half_ = (all + 1.0) * 0.5;
  vec3 table = mix(one, two, smoothstep(half_ - 0.34, half_ + 0.34, t));
  return mix(room, table, smoothstep(EDGE - 0.0012, EDGE + 0.0012, uv.y));
}

void main() {
  vec3 c = vec3(0.0);
  if (shutter < 0.0004) c = frame(way, 0.0);
  else {
    float deep = max(1.0, (uv.y - HORIZON) / (EDGE - HORIZON));
    for (int i = 0; i < TAPS; i++) {
      float open = (float(i) + 0.5) / float(TAPS) - 0.5;
      c += frame(clamp(way + open * shutter, 0.0, 1.0), shutter * ROOM * deep);
    }
    c /= float(TAPS);
  }
  float dust = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453) - 0.5;
  colour = vec4(pow(c, vec3(1.0 / 2.2)) + dust / 255.0, 1.0);
}`;

/** The second photograph's table edge stands this much lower than the first one's, in shares of the height. */
export const EDGE_OFFSET = 0.011;

export interface Travel {
  /** `way`: 0 to 1 from the first place to the second; `shutter`: how much of it one frame takes in. */
  draw(pose: { way: number; shutter: number }): void;
  dispose(): void;
}

const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

/** Null when WebGL 2 or one of the pictures is not to be had: the second picture then dissolves in. */
export async function mountTravel(
  canvas: HTMLCanvasElement,
  from: string,
  to: string,
  /** Asked once the pictures are here: a journey taken down meanwhile must not touch the canvas of the next one. */
  gone: () => boolean,
): Promise<Travel | null> {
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
  const [way, shutter] = [at("way"), at("shutter")];
  gl.uniform1i(at("from"), 0);
  gl.uniform1i(at("to"), 1);
  gl.uniform1f(at("lower"), EDGE_OFFSET);
  return {
    draw(pose) {
      const width = Math.min(1920, canvas.clientWidth);
      if (width && canvas.width !== width) {
        canvas.width = width;
        canvas.height = Math.round((width * 9) / 16);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(way, pose.way);
      gl.uniform1f(shutter, pose.shutter);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      for (const texture of textures) gl.deleteTexture(texture);
    },
  };
}
