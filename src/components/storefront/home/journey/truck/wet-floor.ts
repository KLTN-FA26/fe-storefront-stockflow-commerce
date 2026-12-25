import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/**
 * The truck in the wet concrete: drawn upside down on a small sheet of its own, drawn out downwards as water does, and
 * let through where the photographed floor is wet, in ripples.
 */

/** What is drawn on that sheet only. */
export const MIRRORED = 1;
/** That sheet's size, in every window the same, so that the water draws the truck out as far in all of them. */
const SHEET = { width: 640, height: 360 };

const BLUR = `
uniform sampler2D from; uniform vec2 size, pace; uniform float wide;
void main() {
  vec4 sum = vec4(0.0); float all = 0.0;
  for (int i = -7; i <= 7; i++) {
    float w = exp(-float(i * i) / wide);
    sum += texture2D(from, gl_FragCoord.xy / size + float(i) * pace) * w;
    all += w;
  }
  gl_FragColor = sum / all;
}`;

const FLOOR = `
uniform float level, dotWide; uniform vec2 size, plateTakes; uniform sampler2D mirror, plate;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; }
  return s;
}
void main() {
  // The canvas covers the whole photograph, so a pixel of the one is the same place on the other.
  vec2 at = gl_FragCoord.xy / size;
  float ripple = (fbm(at * vec2(6.0, 70.0)) - 0.5) * 6.0;
  vec4 seen = texture2D(mirror, at + vec2(ripple * dotWide, 0.0));
  vec3 yard = texture2D(plate, vec2(at.x, 1.0 - at.y) * plateTakes).rgb;
  float wet = smoothstep(0.18, 0.45, sqrt(dot(yard, vec3(0.299, 0.587, 0.114))));
  float broken = smoothstep(0.32, 0.68, fbm(at * vec2(9.0, 26.0) + 3.7));
  gl_FragColor = vec4((seen.a > 1e-4 ? seen.rgb / seen.a : vec3(0.0)) * 0.85, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float a = seen.a * mix(0.4, 1.0, wet) * mix(0.35, 1.0, broken) * level;
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

/** The same material as the mirror has it: fading out downwards, the deeper it stands in the floor. */
export function sunk<M extends THREE.Material>(
  from: M,
  before?: (shader: THREE.WebGLProgramParametersWithUniforms) => void,
): M {
  const material = from.clone();
  Object.assign(material, { transparent: true, side: THREE.DoubleSide, premultipliedAlpha: true });
  material.customProgramCacheKey = () => `sunk ${from.type}`;
  material.onBeforeCompile = (shader) => {
    before?.(shader);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vHigh;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvHigh = (modelMatrix * vec4(transformed, 1.0)).y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vHigh;")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
{ float k = smoothstep(-3.4, 0.0, vHigh); gl_FragColor.a = k * k; gl_FragColor.rgb *= gl_FragColor.a; }`,
      );
  };
  return material;
}

/** `plate`: the photograph of the yard, its first row at the top, of which the canvas covers `takes`. */
export function wetFloor(plate: THREE.Texture, takes: readonly [number, number]) {
  const sheet = (depthBuffer: boolean) =>
    new THREE.WebGLRenderTarget(SHEET.width, SHEET.height, {
      type: THREE.HalfFloatType,
      depthBuffer,
    });
  const [upsideDown, drawnOut, soft] = [sheet(true), sheet(false), sheet(false)];
  const blur = new THREE.ShaderMaterial({
    fragmentShader: BLUR,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    uniforms: {
      from: { value: null },
      size: { value: new THREE.Vector2(SHEET.width, SHEET.height) },
      pace: { value: new THREE.Vector2() },
      wide: { value: 1 },
    },
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new FullScreenQuad(blur);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      mirror: { value: soft.texture },
      plate: { value: plate },
      plateTakes: { value: new THREE.Vector2(...takes) },
      size: { value: new THREE.Vector2(1, 1) },
      dotWide: { value: 1 / SHEET.width },
      level: { value: 1 },
    },
    vertexShader:
      "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: FLOOR,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = 10;

  const spread = (
    renderer: THREE.WebGLRenderer,
    [from, to]: readonly THREE.WebGLRenderTarget[],
    [x, y, wide]: readonly [number, number, number],
  ) => {
    const { uniforms } = blur;
    uniforms.from!.value = from!.texture;
    uniforms.pace!.value.set(x / SHEET.width, y / SHEET.height);
    uniforms.wide!.value = wide;
    renderer.setRenderTarget(to!);
    quad.render(renderer);
  };
  return {
    mesh,
    /** The sheet the mirrored truck is drawn on. */
    sheet: upsideDown,
    /** How much of it is seen. */
    level(value: number) {
      material.uniforms.level!.value = value;
      mesh.visible = value > 0;
    },
    /** The canvas's own size, in pixels. */
    resize(width: number, height: number) {
      material.uniforms.size!.value.set(width, height);
    },
    /** Draws what the floor mirrors. */
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      camera.layers.set(MIRRORED);
      renderer.setRenderTarget(upsideDown);
      renderer.render(scene, camera);
      camera.layers.set(0);
      spread(renderer, [upsideDown, drawnOut], [0, 2.2, 30]);
      spread(renderer, [drawnOut, soft], [1.5, 0, 3]);
      renderer.setRenderTarget(null);
    },
    dispose() {
      for (const target of [upsideDown, drawnOut, soft]) target.dispose();
      quad.dispose();
      blur.dispose();
    },
  };
}
