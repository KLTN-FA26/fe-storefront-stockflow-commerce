/** What the camera's legs (travel.ts, voyage.ts) share: one full-frame WebGL 2 pass over a set of photographs. */

const VERTEX = `#version 300 es
layout(location=0) in vec2 at;
out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

export type Picture = HTMLImageElement | HTMLCanvasElement;

export interface Lens {
  /** Puts a picture in the shader's sampler of that name. */
  show(name: string, picture: Picture): void;
  draw(values: Record<string, number>): void;
  dispose(): void;
}

export const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

/** Null when WebGL 2 is not to be had or the shader does not build: the caller's plain pictures then stand in. */
export function openLens(canvas: HTMLCanvasElement, fragment: string): Lens | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl || gl.isContextLost()) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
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
  const textures = new Map<string, WebGLTexture>();
  const units = new Map<string, number>();
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name)!;
  };
  return {
    show(name, source) {
      let unit = units.get(name);
      if (unit === undefined) {
        unit = units.size;
        units.set(name, unit);
        textures.set(name, gl.createTexture());
        gl.uniform1i(place(name), unit);
      }
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(name)!);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(values) {
      const width = Math.min(1920, canvas.clientWidth);
      if (width && canvas.width !== width) {
        canvas.width = width;
        canvas.height = Math.round((width * 9) / 16);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const [name, value] of Object.entries(values)) gl.uniform1f(place(name), value);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      for (const texture of textures.values()) gl.deleteTexture(texture);
    },
  };
}
