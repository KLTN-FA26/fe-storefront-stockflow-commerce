import {
  type DepthTexture,
  GLSL3,
  HalfFloatType,
  type IUniform,
  Matrix3,
  Matrix4,
  NoBlending,
  RawShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from "three";

import { CUT_PASS, EDGE_PASS, EVEN_PASS, ROOM_PASS, SCORE_PASS } from "./edge";
import { fingertips, FINGERTIPS_QUAD, pointAt } from "./fingertips";
import { FRONT_PASS } from "./front";
import { GAPS_PASS, GAPS_QUAD } from "./gaps";
import { LIMB_COUNT, toPicture, type Lens, type Limb } from "./hand";
import { LEVEL_PASS } from "./level";
import { GATHER_PASS, LIMBS_PASS, QUAD, SPREAD_PASS } from "./passes";

import type { Body } from "./grip";
import type { Shared } from "./paper";
import type { Quaternion } from "three";

/** One full-screen pass over a target. */
export const pass = (
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
  vertexShader: string = QUAD,
) =>
  new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });

export type Run = (material: RawShaderMaterial, target: WebGLRenderTarget | null) => void;

const vectors = () => Array.from({ length: 2 * LIMB_COUNT }, () => new Vector4());
const empty = (): IUniform => ({ value: null });
/** Seconds within which what the room showed behind the hand is half forgotten. */
const MEMORY = 10;
/** Pixels round the hand that its edge may need. */
const MARGIN = 24;

type Place = { position: Vector3; turn: Quaternion };

/**
 * Finds the edge of the hand in each of the camera's pictures, and how much of its light the hand keeps beside the thing.
 * Only the part of the picture round the hand is worked on.
 */
export class HandEdge {
  /** The part with the hand: left, bottom, right, top, as shares of the picture. */
  readonly rect = { value: new Vector4() };
  /** The hand's own colour, its red being one. */
  readonly tint = { value: new Vector3(1, 0.64, 0.46) };
  /** So many pixels are a centimetre of the hand. */
  readonly close = { value: 25 };
  /** How far the camera spreads a point where the hand is, pixels. */
  readonly soft = { value: 1.3 };
  private readonly size = { value: new Vector2() };
  private lens: Lens | undefined;
  private targets: ReturnType<HandEdge["makeTargets"]> | undefined;
  private now = 0;
  private readonly limbs;
  private readonly gather;
  private readonly spread;
  private readonly score;
  private readonly even;
  private readonly cut;
  private readonly level;
  private readonly front;
  private readonly edge;
  private readonly gaps;
  private readonly room;

  constructor(
    private readonly run: Run,
    seen: Texture,
    near: number,
    far: number,
    shared: Shared,
  ) {
    const every = { uSeen: { value: seen }, uSize: this.size, uRect: this.rect };
    const four = () => ({ uA: empty(), uB: empty(), uC: empty(), uD: empty() });
    this.limbs = pass(LIMBS_PASS, {
      ...every,
      uCount: { value: 0 },
      uFrom: { value: vectors() },
      uTo: { value: vectors() },
      uDepth: empty(),
      uRange: { value: new Vector2(near, far) },
      uFocal: { value: 1 },
      uTuck: { value: 0 },
      uClose: this.close,
      uBody: { value: new Vector4() },
      uBodyTurn: { value: new Matrix3() },
      uBodyAt: { value: new Vector3() },
      uSolid: { value: 1 },
      uLean: shared.uLean,
      uToward: shared.uToward,
    });
    this.gather = pass(GATHER_PASS, {
      ...every,
      uTint: this.tint,
      uBones: empty(),
      uSides: empty(),
      uRoom: empty(),
    });
    this.spread = pass(SPREAD_PASS, { ...every, ...four(), uStep: { value: new Vector2() } });
    this.score = pass(SCORE_PASS, {
      ...every,
      uTint: this.tint,
      ...four(),
      uClose: this.close,
      uBones: empty(),
      uSides: empty(),
      uRoom: empty(),
    });
    this.even = pass(EVEN_PASS, {
      ...every,
      uClose: this.close,
      uBones: empty(),
      uSides: empty(),
      uScore: empty(),
    });
    this.cut = pass(CUT_PASS, { ...every, uBones: empty(), uSides: empty(), uEven: empty() });
    this.level = pass(LEVEL_PASS, {
      ...every,
      uClose: this.close,
      uBones: empty(),
      uSides: empty(),
      uCut: empty(),
    });
    this.front = pass(
      FRONT_PASS,
      {
        ...every,
        uSoft: this.soft,
        uBones: empty(),
        uCut: empty(),
        uDepth: empty(),
        ...fingertips(),
      },
      FINGERTIPS_QUAD,
    );
    this.edge = pass(EDGE_PASS, {
      ...every,
      uClose: this.close,
      uBones: empty(),
      uSides: empty(),
      uCut: empty(),
      uFront: empty(),
      uGaps: empty(),
      uB: empty(),
      uD: empty(),
    });
    this.gaps = pass(
      GAPS_PASS,
      {
        ...every,
        uTint: this.tint,
        uBones: empty(),
        uSides: empty(),
        uCut: empty(),
        uClose: this.close,
        uHand: empty(),
        uWall: empty(),
        uDepth: empty(),
      },
      GAPS_QUAD,
    );
    this.room = pass(ROOM_PASS, {
      ...every,
      uBones: empty(),
      uEdge: empty(),
      uBefore: empty(),
      uGain: { value: new Vector3(1, 1, 1) },
      uWatch: { value: 0 },
      uFade: { value: 1 },
    });
  }

  private makeTargets(width: number, height: number) {
    const flat = { type: HalfFloatType, depthBuffer: false };
    const [w, h] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    const one = (count = 1) => new WebGLRenderTarget(width, height, { ...flat, count });
    const half = () => new WebGLRenderTarget(w, h, { ...flat, count: 4 });
    return {
      bones: one(2),
      gather: half(),
      across: half(),
      spread: half(),
      score: one(),
      even: one(),
      cut: one(),
      level: one(),
      front: one(),
      edge: one(),
      gaps: one(),
      rooms: [one(), one()] as const,
    };
  }

  /** All that is run here, for having it compiled ahead. */
  get passes(): RawShaderMaterial[] {
    const { limbs, gather, spread, score, even, cut, level, front, edge, gaps, room } = this;
    return [limbs, gather, spread, score, even, cut, level, front, edge, gaps, room];
  }

  /** What the room showed so far is not to be believed. */
  forgetRoom() {
    this.forget = true;
  }

  /** What the joining pass needs. */
  get found() {
    const { bones, even, edge, gaps } = this.targets!;
    const [uBones, uSides] = bones.textures;
    return {
      uBones,
      uSides,
      uEven: even.texture,
      uEdge: edge.texture,
      uGaps: gaps.texture,
    };
  }

  /** Another size of the camera's picture. */
  fit(lens: Lens, depth: DepthTexture) {
    this.free();
    this.lens = lens;
    this.size.value.set(lens.width, lens.height);
    const t = (this.targets = this.makeTargets(lens.width, lens.height));
    const [bones, sides] = t.bones.textures;
    const [a, b, c, d] = t.spread.textures;
    set(this.limbs, { uDepth: depth });
    set(this.front, { uDepth: depth });
    set(this.gaps, { uDepth: depth });
    set(this.gather, { uBones: bones, uSides: sides });
    set(this.score, { uBones: bones, uSides: sides, uA: a, uB: b, uC: c, uD: d });
    set(this.even, { uBones: bones, uSides: sides, uScore: t.score.texture });
    set(this.cut, { uBones: bones, uSides: sides, uEven: t.even.texture });
    set(this.level, { uBones: bones, uSides: sides, uCut: t.cut.texture });
    set(this.front, { uBones: bones, uCut: t.level.texture });
    set(this.edge, {
      uBones: bones,
      uSides: sides,
      uCut: t.level.texture,
      uGaps: t.gaps.texture,
      uB: b,
      uD: d,
    });
    set(this.gaps, { uBones: bones, uSides: sides, uCut: t.level.texture, uHand: a, uWall: c });
    set(this.room, { uBones: bones, uEdge: t.edge.texture });
    this.forget = true;
  }
  private forget = true;

  /** The thing that takes light from the hand. */
  stand(body: Body, { position, turn }: Place, solid: number) {
    const { uBody, uBodyAt, uBodyTurn } = this.limbs.uniforms;
    const [a, b] =
      body.kind === "round" ? [body.bottom, body.top] : [body.width / 2, body.depth / 2];
    (uBody!.value as Vector4).set(a, b, body.height, body.kind === "round" ? 0 : 1);
    (uBodyAt!.value as Vector3).copy(position);
    set(this.limbs, { uSolid: solid });
    (uBodyTurn!.value as Matrix3).setFromMatrix4(
      new Matrix4().makeRotationFromQuaternion(turn.clone().invert()),
    );
  }

  /**
   * Looks for the edge round these limbs; the depth of the thing must have been drawn.
   *
   * @param tuck So many millimetres nearer than it is the hand counts as before the thing.
   * @param hangs Whether the thing hangs by its cords: no strip of the palm shows beside a finger before anything so thin.
   */
  find(limbs: readonly Limb[], tuck: number, hangs: boolean) {
    const t = this.targets;
    if (!t) return;
    set(this.limbs, { uTuck: tuck });
    this.place(limbs);
    if (!limbs.length) return;
    this.narrow(
      t.bones,
      t.gather,
      t.across,
      t.spread,
      t.score,
      t.even,
      t.cut,
      t.level,
      t.front,
      t.edge,
      t.gaps,
    );
    this.run(this.limbs, t.bones);
    set(this.gather, { uRoom: t.rooms[this.now]!.texture });
    this.run(this.gather, t.gather);
    this.blur(t.gather, t.across, 2 / t.gather.width, 0);
    this.blur(t.across, t.spread, 0, 2 / t.gather.height);
    set(this.score, { uRoom: t.rooms[this.now]!.texture });
    this.run(this.score, t.score);
    this.run(this.even, t.even);
    this.run(this.cut, t.cut);
    this.run(this.level, t.level);
    this.run(this.gaps, t.gaps);
    if (!hangs) this.run(this.front, t.front);
    set(this.edge, { uFront: hangs ? null : t.front.texture });
    this.run(this.edge, t.edge);
  }

  /**
   * Keeps what the room shows beside the hand for when the hand is there.
   *
   * @param known Whether the hands were found in this picture, or there are none in it.
   * @param gain How much brighter the camera has made its picture since the last one.
   */
  remember(known: boolean, gain: readonly number[], dt: number) {
    const t = this.targets;
    if (!t) return;
    const [before, after] = [t.rooms[this.now]!, t.rooms[1 - this.now]!];
    set(this.room, {
      uBefore: before.texture,
      uWatch: known ? 1 : 0,
      // a room that was never drawn holds nothing to be believed
      uFade: this.forget ? 0 : 0.5 ** (dt / MEMORY),
    });
    (this.room.uniforms.uGain!.value as Vector3).fromArray(gain as number[]);
    this.run(this.room, after);
    this.now = 1 - this.now;
    this.forget = false;
  }

  private blur(from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number) {
    const [a, b, c, d] = from.textures;
    set(this.spread, { uA: a, uB: b, uC: c, uD: d });
    (this.spread.uniforms.uStep!.value as Vector2).set(x, y);
    this.run(this.spread, to);
  }

  /** The limbs as they fall on the picture, and the part of it they lie in. */
  private place(limbs: readonly Limb[]) {
    const { uFocal, uFrom, uTo, uCount } = this.limbs.uniforms;
    const { width, height, focal } = this.lens!;
    uFocal!.value = focal;
    if (limbs[0]) this.close.value = (10 * focal) / -limbs[0].from.z;
    const [low, high] = [new Vector2(width, height), new Vector2(0, 0)];
    const put = (into: Vector4, point: Vector3, radius: number, further = 1) => {
      const [x, y] = toPicture(point, this.lens!);
      // as thick as it is seen, wherever it was put: that is what is looked for in the picture
      const r = (further * radius * focal) / -point.z;
      into.set(x, y, -point.z, r);
      const reach = 1.9 * r + MARGIN;
      low.min(new Vector2(x - reach, height - y - reach));
      high.max(new Vector2(x + reach, height - y + reach));
    };
    const [from, to] = [uFrom!.value as Vector4[], uTo!.value as Vector4[]];
    uCount!.value = Math.min(limbs.length, from.length);
    limbs.slice(0, from.length).forEach((limb, i) => {
      put(from[i]!, limb.from, limb.fromRadius, limb.further?.[0]);
      put(to[i]!, limb.to, limb.toRadius, limb.further?.[1]);
    });
    pointAt(this.front.uniforms as ReturnType<typeof fingertips>, limbs, this.lens!);
    // whole texels of the half-size targets
    const share = (v: number, all: number, way: (n: number) => number) =>
      Math.min(Math.max((way(v / 4) * 4) / all, 0), 1);
    this.rect.value.set(
      share(low.x, width, Math.floor),
      share(low.y, height, Math.floor),
      share(high.x, width, Math.ceil),
      share(high.y, height, Math.ceil),
    );
    if (!limbs.length) this.rect.value.set(0, 0, 0, 0);
  }

  private narrow(...targets: WebGLRenderTarget[]) {
    const { x, y, z, w } = this.rect.value;
    for (const target of targets) {
      const [left, low] = [Math.floor(x * target.width), Math.floor(y * target.height)];
      target.scissorTest = true;
      target.scissor.set(
        left,
        low,
        Math.max(Math.ceil(z * target.width) - left, 1),
        Math.max(Math.ceil(w * target.height) - low, 1),
      );
    }
  }

  private free() {
    if (!this.targets) return;
    const { rooms, ...others } = this.targets;
    for (const target of [...Object.values(others), ...rooms]) target.dispose();
    this.targets = undefined;
  }

  dispose() {
    this.free();
    for (const one of this.passes) one.dispose();
  }
}

/** Gives a pass these values. */
export function set(material: RawShaderMaterial, values: Record<string, unknown>) {
  for (const [name, value] of Object.entries(values)) material.uniforms[name]!.value = value;
}
