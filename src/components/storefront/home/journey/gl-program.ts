/**
 * Builds a shader program while the page goes on: asked for its state before it stands, the browser would hold the page
 * until it does. Null when it does not build, or the graphics memory is taken away meanwhile.
 */
export async function buildProgram(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
): Promise<WebGLProgram | null> {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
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
  while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    if (gl.isContextLost()) return null;
    await new Promise((resolve) => window.setTimeout(resolve, 30));
  }
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  if (process.env.NODE_ENV !== "production") console.warn(gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}
