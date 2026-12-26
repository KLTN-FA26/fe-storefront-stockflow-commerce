import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canvasWith, missing, type Recipe } from "../engine/programs";

type Program = { linked: boolean; reads: Map<string, number> };
type Shader = { kind: number };

/** As much of a graphics card as is needed: it knows what was compiled, what is in use and what it was told. */
class Card {
  readonly VERTEX_SHADER = 1;
  readonly FRAGMENT_SHADER = 2;
  readonly SHADER_TYPE = 3;
  readonly LINK_STATUS = 4;
  readonly ACTIVE_UNIFORMS = 5;
  readonly SAMPLER_2D = 6;
  readonly SAMPLER_2D_ARRAY = 7;
  readonly MAX_DRAW_BUFFERS = 8;
  readonly COLOR_ATTACHMENT0 = 100;
  readonly made: Program[] = [];
  used: Program | null = null;
  frame: object | null = null;
  drawn = 0;
  wide = 8;
  extensions = new Set(["KHR_parallel_shader_compile", "EXT_color_buffer_float"]);
  getExtension = (name: string) =>
    this.extensions.has(name) ? { COMPLETION_STATUS_KHR: 9 } : null;
  getParameter = () => this.wide;
  createShader = (kind: number): Shader => ({ kind });
  getShaderParameter = ({ kind }: Shader) => kind;
  createProgram = () => {
    const program: Program = { linked: false, reads: new Map() };
    this.made.push(program);
    return program;
  };
  linkProgram = (program: Program) => void (program.linked = true);
  getProgramParameter = ({ linked }: Program, what: number) =>
    what === this.ACTIVE_UNIFORMS ? 2 : linked;
  getActiveUniform = (_: Program, i: number) =>
    [
      { name: "flat", type: this.SAMPLER_2D },
      { name: "deep", type: this.SAMPLER_2D_ARRAY },
    ][i];
  getUniformLocation = (program: Program, name: string) => ({ program, name });
  uniform1i = ({ program, name }: { program: Program; name: string }, value: number) =>
    void program.reads.set(name, value);
  useProgram = (program: Program | null) => void (this.used = program);
  bindFramebuffer = (_: number, frame: object | null) => void (this.frame = frame);
  drawArrays = () => void this.drawn++;
  isContextLost = () => false;
}
const nothing = () => {
  const names =
    "shaderSource compileShader attachShader deleteShader bindAttribLocation bindTexture texStorage2D framebufferTexture2D drawBuffers fenceSync flush clientWaitSync deleteSync deleteFramebuffer deleteTexture getError deleteProgram isProgram validateProgram getProgramInfoLog getActiveAttrib getUniform getAttribLocation getFragDataLocation getUniformIndices getActiveUniforms getUniformBlockIndex getActiveUniformBlockParameter getActiveUniformBlockName uniformBlockBinding";
  return Object.fromEntries(names.split(" ").map((name) => [name, () => undefined]));
};
const some = () => ({ createFramebuffer: () => ({}), createTexture: () => ({}) });

const A: Recipe = { vertex: "corners", fragment: "layout(location = 0) out vec4 a;" };
const B: Recipe = { vertex: "corners", fragment: "out vec4 b;", places: [[0, "position"]] };

/** Asks for a program as the library does, and answers the one that is really used then. */
function ask(card: Card, { vertex, fragment, places }: Recipe) {
  const gl = card as unknown as WebGL2RenderingContext;
  const program = gl.createProgram();
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.attachShader(program, shader);
  }
  places?.forEach(([at, name]) => gl.bindAttribLocation(program, at, name));
  gl.linkProgram(program);
  gl.useProgram(program);
  return card.used!;
}

describe("the programs of the tracker's library", () => {
  let card: Card;
  beforeEach(() => {
    card = Object.assign(new Card(), nothing(), some());
    missing.length = 0;
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => card;
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("are ready before it asks for them, each for one that asks", async () => {
    expect(await canvasWith([A, A, B])).toBeDefined();
    const ready = [...card.made];
    expect(card.drawn).toBe(3);
    const given = [ask(card, A), ask(card, B), ask(card, A)];
    expect(new Set(given)).toEqual(new Set(ready));
    expect(new Set(given).size).toBe(3);
    expect(missing).toEqual([]);
  });

  it("are left as if nobody had used them", async () => {
    await canvasWith([A, B]);
    expect(card.used).toBeNull();
    expect(card.frame).toBeNull();
    for (const { reads } of card.made) expect([...reads.values()]).toEqual([0, 0]);
  });

  it("are compiled when they are asked for where they are not on the list, or not often enough", async () => {
    await canvasWith([A]);
    const [ready] = card.made;
    expect(ask(card, B)).not.toBe(ready);
    expect(ask(card, A)).toBe(ready);
    const again = ask(card, A);
    expect(again).not.toBe(ready);
    expect(again.linked).toBe(true);
    expect(missing).toEqual([B, A]);
  });

  it("are left to the library where that cannot go on beside other work, or is for another card", async () => {
    card.extensions.delete("KHR_parallel_shader_compile");
    expect(await canvasWith([A])).toBeUndefined();
    card.extensions.add("KHR_parallel_shader_compile");
    card.wide = 4;
    expect(await canvasWith([A])).toBeUndefined();
    expect(card.made).toHaveLength(0);
  });

  it("are those of the version that is installed", () => {
    const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), "utf8"));
    const { library, programs } = read("public/hand-preview/programs.json");
    // another version asks for others: README.md beside the list says how it is written anew
    expect(library).toBe(read("node_modules/@mediapipe/tasks-vision/package.json").version);
    expect(programs.length).toBeGreaterThan(50);
  });
});
