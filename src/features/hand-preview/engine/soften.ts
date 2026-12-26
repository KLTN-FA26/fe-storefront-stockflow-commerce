import { HalfFloatType, type Texture, Vector2, Vector4, WebGLRenderTarget } from "three";

import { pass, set, type Run } from "./hand-edge";
import { COMMON } from "./passes";

/**
 * What the graphics card draws has edges as sharp as a knife's. A camera spreads every point over its neighbours, and by how
 * much is read off the hand (see focus.ts); the thing and the edge of the fingers before it are spread just as far.
 */

/** Pairs of places read beside the middle one: each lies between two pixels and so stands for both. */
const PAIRS = 3;

const SOFT_PASS = /* glsl */ `
${COMMON}
uniform sampler2D uThing;
uniform sampler2D uEdge;
uniform vec2 uStep; // one pixel across or down
uniform vec2 uPairs[${PAIRS + 1}]; // how far off, and how much it counts
uniform float uFirst; // 1 while the edge comes as it was found, which it was only round the hand
layout(location = 0) out vec4 thing;
layout(location = 1) out vec4 edge;
vec4 edgeAt(vec2 uv) { return uFirst < 0.5 ? pick(uEdge, uv) : foundAt(uEdge, uv, vec4(0.0, 0.0, 1.0, 0.0)); }
void main() {
  thing = uPairs[0].y * pick(uThing, vUv);
  edge = uPairs[0].y * edgeAt(vUv);
  for (int i = 1; i <= ${PAIRS}; i++) {
    vec2 off = uPairs[i].x * uStep;
    thing += uPairs[i].y * (pick(uThing, vUv + off) + pick(uThing, vUv - off));
    edge += uPairs[i].y * (edgeAt(vUv + off) + edgeAt(vUv - off));
  }
}
`;

/** What the card's own four samples a pixel spread a point by already, squared. */
const OWN = 1 / 12;
/** Pixels round the thing that its soft edge and its way while the shutter is open may need. */
const MARGIN = 16;

export class Soften {
  private readonly soft;
  private readonly pairs = Array.from({ length: PAIRS + 1 }, () => new Vector2());
  private readonly size = { value: new Vector2(1, 1) };
  private targets: readonly [WebGLRenderTarget, WebGLRenderTarget] | undefined;

  constructor(
    private readonly run: Run,
    seen: Texture,
    /** The part of the picture that the edge was looked for in. */
    rect: { value: Vector4 },
  ) {
    this.soft = pass(SOFT_PASS, {
      uSeen: { value: seen },
      uSize: this.size,
      uRect: rect,
      uThing: { value: null },
      uEdge: { value: null },
      uStep: { value: new Vector2() },
      uPairs: { value: this.pairs },
      uFirst: { value: 1 },
    });
  }

  get passes() {
    return [this.soft];
  }

  /** By how many pixels a point is spread. */
  set spread(value: number) {
    const wide = Math.max(value ** 2 - OWN, 0.05);
    const at = Array.from({ length: 2 * PAIRS + 1 }, (_, i) => Math.exp(-(i ** 2) / (2 * wide)));
    const all = at.reduce((sum, one, i) => sum + (i ? 2 : 1) * one, 0);
    this.pairs[0]!.set(0, at[0]! / all);
    for (let i = 1; i <= PAIRS; i++) {
      const [near, far] = [at[2 * i - 1]!, at[2 * i]!];
      this.pairs[i]!.set(2 * i - 1 + far / Math.max(near + far, 1e-9), (near + far) / all);
    }
  }

  fit(width: number, height: number) {
    this.free();
    this.size.value.set(width, height);
    const one = () =>
      new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false, count: 2 });
    this.targets = [one(), one()];
  }

  /** What the joining pass needs. */
  get found() {
    const [uThing, uSoftEdge] = this.targets![1].textures;
    return { uThing, uSoftEdge };
  }

  /** @param part Where the thing is: left, bottom, right, top, as shares of the picture. @param reach How far it moved, pixels. */
  draw(thing: Texture, edge: Texture, part: Vector4, reach: number) {
    if (!this.targets) return;
    const { x: width, y: height } = this.size.value;
    const spare = MARGIN + reach;
    const [left, low] = [part.x * width - spare, part.y * height - spare].map((v) =>
      Math.floor(Math.max(v, 0)),
    ) as [number, number];
    for (const target of this.targets) {
      target.scissorTest = true;
      target.scissor.set(
        left,
        low,
        Math.max(Math.ceil(Math.min(part.z * width + spare, width)) - left, 1),
        Math.max(Math.ceil(Math.min(part.w * height + spare, height)) - low, 1),
      );
    }
    const [across, down] = this.targets;
    const step = this.soft.uniforms.uStep!.value as Vector2;
    step.set(1 / width, 0);
    set(this.soft, { uThing: thing, uEdge: edge, uFirst: 1 });
    this.run(this.soft, across);
    step.set(0, 1 / height);
    set(this.soft, { uThing: across.textures[0], uEdge: across.textures[1], uFirst: 0 });
    this.run(this.soft, down);
  }

  private free() {
    this.targets?.forEach((one) => one.dispose());
    this.targets = undefined;
  }

  dispose() {
    this.free();
    this.soft.dispose();
  }
}
