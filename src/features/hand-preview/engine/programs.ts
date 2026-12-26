/**
 * The first time the tracker's library looks at a picture on the graphics card, it has some sixty little programs compiled
 * one after the other. That takes seconds, in which the browser cannot show anything: the whole page stands still.
 *
 * Here they are compiled before it asks, in the context that it will use, from a list of what it asked for on another day:
 * all at once, which goes on beside everything else, and then each is used once, with a breath in between, for the rest of
 * the work is only done then. What the library asks for that is not on the list is compiled as ever.
 */

/** A program, as the library asks for it. */
export type Recipe = {
  vertex: string;
  fragment: string;
  /** Where its vertices' numbers come in, if that is told. */
  places?: [at: number, name: string][];
};

/** The library opens its canvas like this; what is asked for first is what counts. */
const LIKE_IT = {
  alpha: true,
  depth: true,
  stencil: false,
  antialias: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: "high-performance",
  failIfMajorPerformanceCaveat: false,
} as const;
/** The library writes its programs for as many pictures at once as a card can draw. The list is for this many, as is usual. */
const AT_ONCE = 8;

/** What was asked for and is not on the list. */
export const missing: Recipe[] = [];

type Gl = WebGL2RenderingContext;
type Made = { recipe: Recipe; program: WebGLProgram };
const pause = (time: number) => new Promise((done) => setTimeout(done, time));

/** A canvas for the library on which its programs are ready, or nothing where that is of no use. */
export async function canvasWith(recipes: readonly Recipe[]) {
  const canvas = new OffscreenCanvas(1, 1);
  const gl = canvas.getContext("webgl2", LIKE_IT);
  const beside = gl?.getExtension("KHR_parallel_shader_compile");
  if (!gl || !beside || gl.getParameter(gl.MAX_DRAW_BUFFERS) !== AT_ONCE) return undefined;
  if (!gl.getExtension("EXT_color_buffer_float")) return undefined;
  const all = recipes.map((recipe) => ({ recipe, program: begin(gl, recipe) }));
  for (const { program } of all)
    while (!gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR)) await pause(4);
  const made = all.filter(({ program }) => gl.getProgramParameter(program, gl.LINK_STATUS));
  await drawOnce(gl, made);
  if (gl.isContextLost()) return undefined;
  handOut(gl, made);
  return canvas;
}

function begin(gl: Gl, { vertex, fragment, places }: Recipe): WebGLProgram {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  places?.forEach(([at, name]) => gl.bindAttribLocation(program, at, name));
  gl.linkProgram(program);
  return program;
}

/** Each draws once into nothing: for how many pictures at once is only settled, and compiled, when it does. */
async function drawOnce(gl: Gl, made: readonly Made[]) {
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  const pictures = Array.from({ length: AT_ONCE }, () => {
    const picture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1, 1);
    return picture;
  });
  gl.bindTexture(gl.TEXTURE_2D, null);
  for (const { program, recipe } of made) {
    const many = Math.max(recipe.fragment.match(/^layout\(location = \d\) out /gm)?.length ?? 1, 1);
    const spots = pictures.map((_, i) => gl.COLOR_ATTACHMENT0 + i);
    spots.forEach((spot, i) =>
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        spot,
        gl.TEXTURE_2D,
        i < many ? pictures[i]! : null,
        0,
      ),
    );
    gl.drawBuffers(spots.slice(0, many));
    gl.useProgram(program);
    // two kinds of pictures may not be read from the same place
    const reads = readsOf(gl, program);
    reads.forEach((read, i) => gl.uniform1i(read, i));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    reads.forEach((read) => gl.uniform1i(read, 0));
    await done(gl);
  }
  gl.useProgram(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);
  pictures.forEach((picture) => gl.deleteTexture(picture));
  // the library must not find an error that is not its own
  gl.getError();
}

/** Where a program is told which pictures it reads. */
function readsOf(gl: Gl, program: WebGLProgram): WebGLUniformLocation[] {
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  return Array.from({ length: count }, (_, i) => gl.getActiveUniform(program, i)!)
    .filter(({ type }) => type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY)
    .map(({ name }) => gl.getUniformLocation(program, name)!);
}

/** Settles when the card has done all it was asked for; until then the browser can show something else. */
async function done(gl: Gl) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (mark && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) await pause(2);
  gl.deleteSync(mark);
}

type Call = (...given: unknown[]) => unknown;
/** What asks for something of a program. */
const OF_A_PROGRAM = [
  "useProgram",
  "deleteProgram",
  "isProgram",
  "validateProgram",
  "getProgramParameter",
  "getProgramInfoLog",
  "getActiveUniform",
  "getActiveAttrib",
  "getUniform",
  "getUniformLocation",
  "getAttribLocation",
  "getFragDataLocation",
  "getUniformIndices",
  "getActiveUniforms",
  "getUniformBlockIndex",
  "getActiveUniformBlockParameter",
  "getActiveUniformBlockName",
  "uniformBlockBinding",
] as const;

/** From now on a program that is asked for and is ready stands in for the one that would have to be compiled. */
function handOut(gl: Gl, made: readonly Made[]) {
  const keyOf = ({ vertex, fragment, places = [] }: Recipe) =>
    [vertex, fragment, ...places.flat()].join("\n");
  // each only once: what a program was told is its own, even where two are the same
  const ready = new Map<string, WebGLProgram[]>();
  for (const { recipe, program } of made)
    ready.set(keyOf(recipe), [...(ready.get(keyOf(recipe)) ?? []), program]);

  const texts = new WeakMap<object, string>();
  const asked = new WeakMap<object, Recipe>();
  const standIn = new WeakMap<object, WebGLProgram>();
  const calls = gl as unknown as Record<string, Call>;
  const change = (name: keyof Gl, act: (own: Call, given: unknown[]) => unknown) => {
    const own = calls[name]!.bind(gl);
    calls[name] = (...given) => act(own, given);
  };
  const recipeOf = (program: unknown) => {
    const known = asked.get(program as object) ?? { vertex: "", fragment: "" };
    asked.set(program as object, known);
    return known;
  };
  change("shaderSource", (own, [shader, text]) => {
    texts.set(shader as object, text as string);
    own(shader, text);
  });
  change("attachShader", (own, [program, shader]) => {
    const vertex =
      gl.getShaderParameter(shader as WebGLShader, gl.SHADER_TYPE) === gl.VERTEX_SHADER;
    recipeOf(program)[vertex ? "vertex" : "fragment"] = texts.get(shader as object) ?? "";
    own(program, shader);
  });
  change("bindAttribLocation", (own, [program, at, name]) => {
    (recipeOf(program).places ??= []).push([at as number, name as string]);
    own(program, at, name);
  });
  change("linkProgram", (own, [program]) => {
    const recipe = recipeOf(program);
    const one = ready.get(keyOf(recipe))?.pop();
    if (one) return standIn.set(program as object, one);
    missing.push(recipe);
    own(program);
  });
  const forIt = (program: unknown) => (program && standIn.get(program)) ?? program;
  for (const name of OF_A_PROGRAM)
    change(name, (own, [program, ...rest]) => own(forIt(program), ...rest));
}
