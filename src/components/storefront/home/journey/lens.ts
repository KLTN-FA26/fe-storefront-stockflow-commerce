import { sizeCanvas } from "./canvas-size";
import { cardRests } from "./card";
import { buildProgram } from "./gl-program";
import { layStrips } from "./strips";

/** What draws one full-frame WebGL 2 pass over a set of photographs (travel.ts). */

const VERTEX = `#version 300 es
layout(location=0) in vec2 at;
out vec2 uv;
void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

export interface Lens {
  /** Puts a picture in the shader's sampler of that name, a strip at a time. */
  lay(name: string, picture: ImageBitmap, next: () => Promise<void>): Promise<void>;
  draw(values: Record<string, number>): void;
  /** Draws once where nobody looks: for its first frame the card takes longer than a frame lasts. */
  rehearse(values: Record<string, number>): void;
  dispose(): void;
}

/** Null when WebGL 2 is not to be had or the shader does not build: the caller's plain pictures then stand in. */
export async function openLens(canvas: HTMLCanvasElement, fragment: string): Promise<Lens | null> {
  await cardRests();
  sizeCanvas(canvas);
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl || gl.isContextLost()) return null;
  const program = await buildProgram(gl, VERTEX, fragment);
  if (!program) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textures = new Map<string, { texture: WebGLTexture; unit: number }>();
  const places = new Map<string, WebGLUniformLocation | null>();
  let gone = false;
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name)!;
  };
  const hold = (name: string) => {
    let own = textures.get(name);
    const made = !own;
    if (!own) {
      own = { texture: gl.createTexture(), unit: textures.size };
      textures.set(name, own);
      gl.uniform1i(place(name), own.unit);
    }
    gl.activeTexture(gl.TEXTURE0 + own.unit);
    gl.bindTexture(gl.TEXTURE_2D, own.texture);
    if (!made) return;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  };
  const draw = (values: Record<string, number>) => {
    sizeCanvas(canvas);
    gl.viewport(0, 0, canvas.width, canvas.height);
    for (const [name, value] of Object.entries(values)) gl.uniform1f(place(name), value);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    async lay(name, picture, next) {
      await layStrips(gl, picture, { hold: () => hold(name), next, gone: () => gone });
      picture.close();
    },
    draw,
    rehearse(values) {
      draw(values);
      // A canvas nobody sees is not shown, and only showing one would send off what was drawn.
      gl.flush();
    },
    dispose() {
      gone = true;
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      for (const { texture } of textures.values()) gl.deleteTexture(texture);
    },
  };
}
