// A studio whose light is soft because it is added up: hundreds of exposures, each under one small lamp somewhere in a
// large softbox or in the room round it.
import * as THREE from "three";

import { ease, runOf } from "./numbers.js";

const canvas = document.createElement("canvas");
export const gl = new THREE.WebGLRenderer({ canvas, alpha: true, preserveDrawingBuffer: true });
gl.setClearColor(0, 0);
gl.shadowMap.enabled = true;
gl.shadowMap.type = THREE.PCFShadowMap;

const plain = { depthTest: false, depthWrite: false };
const vertexShader =
  "varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const adding = new THREE.ShaderMaterial({
  ...plain,
  uniforms: { one: { value: null }, share: { value: 1 } },
  vertexShader,
  fragmentShader:
    "uniform sampler2D one; uniform float share; varying vec2 at; void main(){ gl_FragColor = texture2D(one, at) * share; }",
  transparent: true,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneFactor,
});
const developing = new THREE.ShaderMaterial({
  ...plain,
  blending: THREE.NoBlending,
  uniforms: { sum: { value: null }, soft: { value: 1 } },
  vertexShader,
  // `soft`: the brightest places are drawn in (three's neutral tone mapping), as on the landing's truck.
  fragmentShader: `uniform sampler2D sum; uniform float soft; varying vec2 at;
    vec3 neutral(vec3 c){
      float low = min(c.r, min(c.g, c.b));
      c -= low < 0.08 ? low - 6.25 * low * low : 0.04;
      float peak = max(c.r, max(c.g, c.b));
      if (peak < 0.76) return c;
      float to = 1. - 0.0576 / (peak - 0.52);
      return mix(c * to / peak, vec3(to), 1. - 1. / (0.15 * (peak - to) + 1.));
    }
    vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec4 all = texture2D(sum, at);
      float seen = clamp(all.a, 0., 1.);
      vec3 c = seen > 0. ? all.rgb / seen : vec3(0.);
      gl_FragColor = vec4(srgb(clamp(mix(c, neutral(c), soft), 0., 1.)) * seen, seen);
    }`,
});
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), adding);
sheet.frustumCulled = false;
const flat = new THREE.Scene();
flat.add(sheet);

/** Exposes the scene `frames` times. `reach` is how far from the middle there is anything to throw a shade. */
export function expose(scene, look, { frames, power, softness, soft, reach, key }) {
  const { width, height } = look;
  const one = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const sum = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType });
  const lamp = new THREE.DirectionalLight(0xffffff, power);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow, { bias: -0.0004, normalBias: 0.006 * reach, radius: 2 });
  const [side, far] = [reach, reach * 8];
  Object.assign(lamp.shadow.camera, {
    left: -side,
    right: side,
    top: side,
    bottom: -side,
    near: 0.1,
    far,
  });
  scene.add(lamp, lamp.target);
  const main = new THREE.Vector3(...key).normalize();
  const across = new THREE.Vector3().crossVectors(main, new THREE.Vector3(0, 1, 0)).normalize();
  const upwards = new THREE.Vector3().crossVectors(across, main);
  const next = runOf(3);
  gl.setRenderTarget(sum);
  gl.clear();
  for (let i = 0; i < frames; i += 1) {
    const turn = () => next() * Math.PI * 2;
    if (i < frames * 0.55) {
      const [off, angle] = [Math.sqrt(next()) * softness, turn()];
      lamp.position.copy(main).addScaledVector(across, off * Math.cos(angle));
      lamp.position.addScaledVector(upwards, off * Math.sin(angle)).normalize();
      lamp.color.setRGB(1, 0.975, 0.94);
    } else {
      const [high, angle] = [0.05 + 0.95 * next(), turn()];
      const out = Math.sqrt(1 - high * high);
      lamp.position.set(out * Math.cos(angle), high, out * Math.sin(angle));
      lamp.color.setRGB(0.95, 0.975, 1);
    }
    lamp.position.multiplyScalar(reach * 4);
    gl.setRenderTarget(one);
    gl.clear();
    gl.render(scene, look.camera(next() - 0.5, next() - 0.5));
    sheet.material = adding;
    adding.uniforms.one.value = one.texture;
    adding.uniforms.share.value = 1 / frames;
    gl.setRenderTarget(sum);
    gl.autoClear = false;
    gl.render(flat, new THREE.Camera());
    gl.autoClear = true;
  }
  gl.setRenderTarget(null);
  gl.setSize(width, height, false);
  sheet.material = developing;
  developing.uniforms.sum.value = sum.texture;
  developing.uniforms.soft.value = soft;
  gl.clear();
  gl.render(flat, new THREE.Camera());
  one.dispose();
  sum.dispose();
}

/** A lens that stands aside and above but looks straight ahead: upright and level edges stay so in the picture. */
export function lookOf({ width, height, fov, far, up, aside, at: [atX, atY] }) {
  const lens = new THREE.PerspectiveCamera(fov, width / height, 0.5, 400);
  lens.position.set(aside, up, far);
  lens.updateMatrixWorld();
  const dots = height / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * far);
  const camera = (x = 0, y = 0) => {
    lens.setViewOffset(
      width,
      height,
      (atX - aside) * dots + x,
      (up - atY) * dots + y,
      width,
      height,
    );
    return lens;
  };
  return { width, height, camera };
}

/** Where a place in the scene is on the picture, in dots. */
export function dotOf(look, ...place) {
  const { x: across, y: high } = new THREE.Vector3(...place).project(look.camera());
  return [((across + 1) / 2) * look.width, ((1 - high) / 2) * look.height];
}

/** The part of the picture between two corners on the front of what is in it, `wide` dots wide. */
export function cutOf(look, [left, top, right, bottom], front, wide) {
  const dot = (x, y) => dotOf(look, x, y, front).map(Math.round);
  return boxOf([...dot(left, top), ...dot(right, bottom)], wide);
}

/** All there is on the picture and nothing round it: from and to where, in dots. */
export function boundsOf({ width, height }) {
  const all = new OffscreenCanvas(width, height);
  const ctx = all.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  const box = [width, height, 0, 0];
  for (let at = 3; at < data.length; at += 4) {
    if (data[at] < 9) continue;
    const [x, y] = [((at - 3) / 4) % width, Math.floor((at - 3) / 4 / width)];
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x + 1);
    box[3] = Math.max(box[3], y + 1);
  }
  return box;
}

/** A box of the picture, `wide` dots wide. */
export function boxOf([x, y, endX, endY], wide) {
  let from = new OffscreenCanvas(endX - x, endY - y);
  from.getContext("2d").drawImage(canvas, -x, -y);
  const drawn = (width, height) => {
    const to = new OffscreenCanvas(width, height);
    const ctx = to.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(from, 0, 0, width, height);
    return to;
  };
  while (from.width > wide * 2)
    from = drawn(Math.round(from.width / 2), Math.round(from.height / 2));
  return drawn(wide, Math.round((from.height * wide) / from.width));
}

/** Only what falls on the floor: the things still throw their shade and hide the floor behind them. */
export function shadeOnly(things, scene, size, opacity) {
  things.traverse((each) => {
    if (!each.isMesh) return;
    each.material = Object.assign(each.material.clone(), { colorWrite: false, transparent: false });
  });
  const material = new THREE.ShadowMaterial({ color: 0x000000, opacity });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
}

/** Where the thing touches the ground no light comes at all: its own outline, a little lower and hardly blurred. */
function contactOf(thing) {
  const { width, height } = thing;
  const under = new OffscreenCanvas(width, height);
  const ctx = under.getContext("2d", { willReadFrequently: true });
  ctx.filter = `brightness(0) blur(${width * 0.004}px)`;
  ctx.globalAlpha = 0.62;
  ctx.drawImage(thing, 0, width * 0.0025);
  return ctx.getImageData(0, 0, width, height).data;
}

/**
 * The thing over its shade, which is gone before the picture ends. `base` is how far down it the thing stands; the shade
 * comes in between the two heights of `from`: a thing that stands on a line and on no floor has it at its foot alone.
 */
export function joined(thing, shade, base, { sides, from = [0.35, 0.72] }) {
  const { width, height } = thing;
  const ctx = shade.getContext("2d");
  const all = ctx.getImageData(0, 0, width, height);
  const contact = contactOf(thing);
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4 + 3;
      const [across, down] = [x / width, y / height];
      const level = ease(...from, down) * (1 - ease(base + 0.02, 0.985, down));
      const gone = ease(0, sides, across) * ease(0, sides, 1 - across) * level;
      const near = (contact[at] / 255) * ease(base - 0.16, base - 0.02, down);
      const light = (1 - (all.data[at] / 255) * gone) * (1 - near);
      all.data.set([0, 0, 0, (1 - light) * 255], at - 3);
    }
  ctx.putImageData(all, 0, 0);
  ctx.drawImage(thing, 0, 0);
  return shade;
}
