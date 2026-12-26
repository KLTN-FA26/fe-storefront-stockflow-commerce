import {
  Box3,
  DepthTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  type RawShaderMaterial,
  Scene,
  Texture,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

import { toPicture, usualLens, type Lens, type Limb } from "./hand";
import { createAround } from "./around";
import { HandEdge, pass, set } from "./hand-edge";
import { JOIN_PASS, SCREEN_PASS } from "./join";
import { createShared, setLight, setLimbs, type RoomLight } from "./paper";
import { softRoom } from "./soft-room";
import { Soften } from "./soften";

import type { Body } from "./grip";
import type { Grain } from "./grain";

const NEAR = 60;
const FAR = 4000;
/** How far a usual camera spreads a point, in pixels of its picture. */
const USUAL_SPREAD = 1.3;
const SAME = [1, 1, 1] as const;

/** What there is to draw this time. */
export type Drawn = {
  /** The hand's limbs for its cover and its shade, then those of the other hand; none when no hand is seen. */
  limbs: readonly Limb[];
  /** Whether the hands were found in this very picture, or there are none in it. */
  known: boolean;
  /** The solid the thing nearly is, for the shade it casts. */
  body: Body | undefined;
  /** How far the cords by which it hangs are gathered in the hand, 0 to 1; nothing for cords that stand by themselves. */
  gathered: number | undefined;
  /** So many millimetres nearer than it is the hand counts as before the thing. */
  tuck: number;
  /** Where the thing stands in the camera's space, and where it stood one picture ago. */
  at: { position: Vector3; turn: Quaternion };
  before: { position: Vector3; turn: Quaternion };
  /** The share of the time between two pictures that the shutter is open. */
  shutter: number;
  /** How present the thing is, 0 to 1. */
  show: number;
  light: RoomLight;
};

/** Draws the camera's picture with the thing in the hand. One canvas, one thing at a time. */
export class Stage {
  readonly shared = createShared();
  readonly anisotropy: number;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 1, NEAR, FAR);
  private readonly seen = new Texture();
  private readonly quad = new FullScreenQuad();
  private lens: Lens = { width: 0, height: 0, focal: 1 };
  private thing: Object3D | undefined;
  private solid = 1;
  private readonly bounds = new Box3();
  private targets: ReturnType<Stage["makeTargets"]> | undefined;
  private beat = 0;
  private readonly edge: HandEdge;
  private readonly soften: Soften;
  private gain: readonly number[] = SAME;
  private fresh = false;
  private lookedAt = 0;

  private readonly joinPass = pass(JOIN_PASS, {
    uSeen: { value: this.seen },
    uBones: { value: null },
    uSides: { value: null },
    uEven: { value: null },
    uEdge: { value: null },
    uGaps: { value: null },
    uRect: { value: null },
    uSoftEdge: { value: null },
    uThing: { value: null },
    uSize: { value: new Vector2() },
    uTint: { value: null },
    uShow: { value: 0 },
    uSoft: { value: null },
    uMove: { value: new Vector2() },
    uMoveBy: { value: new Vector4() },
    uMiddle: { value: new Vector2() },
    uThingRect: { value: new Vector4() },
    uGrain: { value: new Vector3(1, 1, 1) },
    uBeat: { value: 0 },
    uClose: { value: null },
  });
  private readonly screenPass = pass(SCREEN_PASS, {
    uPicture: { value: null },
    uSize: { value: new Vector2() },
    uCrop: { value: new Vector2(1, 1) },
  });

  /** @param onLost Told when the graphics card is taken away from the page; what is drawn after it comes back is whole again. */
  constructor(
    canvas: HTMLCanvasElement,
    private readonly onLost?: () => void,
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = false;
    this.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.seen.minFilter = LinearFilter;
    this.seen.magFilter = LinearFilter;
    this.seen.generateMipmaps = false;
    this.seen.flipY = false;
    this.edge = new HandEdge(this.run.bind(this), this.seen, NEAR, FAR, this.shared);
    this.soften = new Soften(this.run.bind(this), this.seen, this.edge.rect);
    this.spread = USUAL_SPREAD;
    this.joinPass.uniforms.uRect = this.edge.rect;
    this.joinPass.uniforms.uTint = this.edge.tint;
    this.joinPass.uniforms.uClose = this.edge.close;
    this.joinPass.uniforms.uSoft = this.edge.soft;
    this.furnish = this.furnish.bind(this);
    if (onLost) canvas.addEventListener("webglcontextlost", onLost);
    // the renderer sends pictures and shapes again by itself, but not what was drawn there
    canvas.addEventListener("webglcontextrestored", this.furnish);
    this.furnish();
  }

  /** Draws the room that the thing's gloss mirrors. */
  private furnish() {
    const maker = new PMREMGenerator(this.renderer);
    const room = softRoom();
    this.scene.environment?.dispose();
    this.scene.environment = maker.fromScene(room.scene, 0.035).texture;
    this.scene.environmentIntensity = 1;
    room.dispose();
    maker.dispose();
  }

  /** Has everything that a thing is drawn with compiled, while the page goes on: else the first picture would wait for it. */
  async prepare(thing: Object3D) {
    const { renderer, camera, scene } = this;
    const plane = new PlaneGeometry();
    const passes = new Scene();
    for (const one of [...this.edge.passes, ...this.soften.passes, this.joinPass, this.screenPass])
      passes.add(new Mesh(plane, one));
    // a material is compiled for the kind of target it will be drawn on
    if (!this.targets) this.fit(usualLens(1280, 720));
    renderer.setRenderTarget(this.targets!.thing);
    const compiled = [
      renderer.compileAsync(thing, camera, scene),
      renderer.compileAsync(passes, camera),
    ];
    renderer.setRenderTarget(null);
    await Promise.all(compiled);
    plane.dispose();
  }

  /** Draws everything once on a black picture that nobody sees, which gets the last of the first picture's work done. */
  async rehearse() {
    const { width, height } = this.lens;
    const black = await createImageBitmap(new ImageData(width, height));
    if (this.lookedAt) return black.close();
    this.look(black, this.lens);
    const place = { position: new Vector3(0, -60, -450), turn: new Quaternion() };
    const limb = {
      from: new Vector3(0, 0, -420),
      to: new Vector3(40, 0, -420),
      fromRadius: 9,
      toRadius: 9,
    };
    this.draw({
      limbs: [limb],
      known: false,
      body: { kind: "round", bottom: 30, top: 40, height: 120 },
      gathered: undefined,
      tuck: 0,
      at: place,
      before: place,
      shutter: 0,
      show: 1,
      light: {
        base: new Vector3(0.5, 0.5, 0.5),
        lean: 0.5,
        toward: new Vector3(0, 1, 0),
        skin: this.edge.tint.value,
        around: createAround(),
      },
    });
    this.edge.forgetRoom();
    black.close();
  }

  private makeTargets(width: number, height: number) {
    const thing = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
    thing.depthTexture = new DepthTexture(width, height, FloatType);
    thing.depthTexture.minFilter = NearestFilter;
    thing.depthTexture.magFilter = NearestFilter;
    const flat = { type: UnsignedByteType, depthBuffer: false } as const;
    return { thing, picture: new WebGLRenderTarget(width, height, flat) };
  }

  /**
   * The thing in the hand; the caller frees the one before.
   *
   * @param solid How much of the light it stops.
   */
  hold(thing: Object3D | undefined, solid = 1) {
    if (this.thing) this.scene.remove(this.thing);
    this.thing = thing;
    this.solid = solid;
    if (!thing) return;
    thing.position.set(0, 0, 0);
    thing.quaternion.identity();
    this.bounds.setFromObject(thing);
    this.scene.add(thing);
  }

  /** The size of the canvas on the screen, in its own pixels. */
  resize(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.crop();
  }

  private crop() {
    if (!this.lens.width) return;
    const canvas = this.renderer.domElement;
    const mine = canvas.width / Math.max(canvas.height, 1);
    const its = this.lens.width / this.lens.height;
    (this.screenPass.uniforms.uCrop!.value as Vector2).set(
      Math.min(1, mine / its),
      Math.min(1, its / mine),
    );
  }

  /**
   * The camera's next picture, as it comes; it may be freed as soon as this returns. `gain` is how much brighter the camera
   * has made its pictures since the last one.
   */
  look(frame: VideoFrame | ImageBitmap, lens: Lens, gain: readonly number[] = SAME) {
    if (lens.width !== this.lens.width || lens.height !== this.lens.height) this.fit(lens);
    this.lens = lens;
    this.camera.fov = (2 * Math.atan(lens.height / 2 / lens.focal) * 180) / Math.PI;
    this.camera.aspect = lens.width / lens.height;
    this.camera.updateProjectionMatrix();
    this.seen.image = frame;
    this.seen.needsUpdate = true;
    this.renderer.initTexture(this.seen);
    this.gain = gain;
    this.fresh = true;
  }

  private fit(lens: Lens) {
    this.freeTargets();
    this.seen.dispose();
    this.lens = lens;
    const { width, height } = lens;
    const t = (this.targets = this.makeTargets(width, height));
    this.edge.fit(lens, t.thing.depthTexture!);
    const size = new Vector2(width, height);
    this.soften.fit(width, height);
    set(this.joinPass, { ...this.edge.found, ...this.soften.found, uSize: size });
    set(this.screenPass, { uPicture: t.picture.texture, uSize: size });
    this.crop();
  }

  private run(material: RawShaderMaterial, target: WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  draw({ limbs, known, body, gathered, tuck, at, before, shutter, show, light }: Drawn) {
    const t = this.targets;
    if (!t) return;
    const thing = this.thing;
    const lit = Boolean(thing) && show > 0.001;
    this.beat = (this.beat + 1) % 64;
    set(this.joinPass, { uShow: lit ? show : 0, uBeat: this.beat });
    this.edge.tint.value.copy(light.skin);
    if (lit || limbs.length) {
      setLimbs(this.shared, limbs);
      setLight(this.shared, light);
      if (body) this.edge.stand(body, at, this.solid);
      if (thing) {
        this.move(at, before, shutter);
        this.frame(at);
        thing.position.copy(at.position);
        thing.quaternion.copy(at.turn);
        thing.visible = lit;
      }
      this.renderer.setRenderTarget(t.thing);
      this.renderer.setClearColor(0, 0);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
    }
    this.edge.find(limbs, tuck, gathered !== undefined);
    if (lit) {
      const { uThingRect, uMove } = this.joinPass.uniforms;
      const reach = 2 * (uMove!.value as Vector2).length();
      const { uEdge } = this.edge.found;
      this.soften.draw(t.thing.texture, uEdge, uThingRect!.value as Vector4, reach);
    }
    if (this.fresh) {
      const now = performance.now();
      this.edge.remember(known, this.gain, Math.min((now - this.lookedAt) / 1000, 1));
      this.lookedAt = now;
      this.fresh = false;
    }
    this.run(this.joinPass, t.picture);
    this.run(this.screenPass, null);
  }

  /** The part of the picture that the thing may be in. */
  private frame({ position, turn }: Drawn["at"]) {
    const { min, max } = this.bounds;
    const { width, height } = this.lens;
    const [low, high] = [new Vector2(1, 1), new Vector2(0, 0)];
    for (let i = 0; i < 8; i++) {
      const corner = new Vector3(
        i & 1 ? max.x : min.x,
        i & 2 ? max.y : min.y,
        i & 4 ? max.z : min.z,
      );
      const [x, y] = toPicture(corner.applyQuaternion(turn).add(position), this.lens);
      const at = new Vector2(x / width, 1 - y / height);
      low.min(at);
      high.max(at);
    }
    const { uThingRect, uMove } = this.joinPass.uniforms;
    // room for what the camera makes soft, and for the way it goes while the shutter is open
    const spare = 12 + 1.5 * (uMove!.value as Vector2).length();
    (uThingRect!.value as Vector4).set(
      low.x - spare / width,
      low.y - spare / height,
      high.x + spare / width,
      high.y + spare / height,
    );
  }

  /** How the thing runs over the picture while the shutter is open: at its middle, and beside it. */
  private move(at: Drawn["at"], before: Drawn["before"], shutter: number) {
    const middle = new Vector3(0, 60, 0).applyQuaternion(at.turn).add(at.position);
    const back = at.turn.clone().invert();
    const gone = (point: Vector3): [number, number, number, number] => {
      const [x, y] = toPicture(point, this.lens);
      const own = point.clone().sub(at.position).applyQuaternion(back);
      const [bx, by] = toPicture(own.applyQuaternion(before.turn).add(before.position), this.lens);
      return [x, this.lens.height - y, (x - bx) * shutter, (by - y) * shutter];
    };
    const [mx, my, vx, vy] = gone(middle);
    const [rx, , rvx, rvy] = gone(middle.clone().add(new Vector3(30, 0, 0)));
    const [, uy, uvx, uvy] = gone(middle.clone().add(new Vector3(0, 30, 0)));
    const { uniforms } = this.joinPass;
    (uniforms.uMiddle!.value as Vector2).set(mx, my);
    (uniforms.uMove!.value as Vector2).set(vx, vy);
    (uniforms.uMoveBy!.value as Vector4).set(
      (rvx - vx) / (rx - mx || 1),
      (rvy - vy) / (rx - mx || 1),
      (uvx - vx) / (uy - my || 1),
      (uvy - vy) / (uy - my || 1),
    );
  }

  /** The part of the camera's picture with the hand: left, bottom, right, top, as shares of it. */
  get hand(): Vector4 {
    return this.edge.rect.value;
  }

  /** How far the camera spreads a point where the hand is, pixels. */
  set spread(value: number) {
    this.soften.spread = value;
    this.edge.soft.value = value;
  }

  set grain({ sand, soft, colour }: Grain) {
    (this.joinPass.uniforms.uGrain!.value as Vector3).set(sand, soft, colour);
  }

  private freeTargets() {
    if (!this.targets) return;
    this.targets.thing.depthTexture?.dispose();
    for (const target of Object.values(this.targets)) target.dispose();
    this.targets = undefined;
  }

  dispose() {
    this.freeTargets();
    this.edge.dispose();
    this.soften.dispose();
    this.seen.dispose();
    this.scene.environment?.dispose();
    for (const one of [this.joinPass, this.screenPass]) one.dispose();
    this.quad.dispose();
    const canvas = this.renderer.domElement;
    if (this.onLost) canvas.removeEventListener("webglcontextlost", this.onLost);
    canvas.removeEventListener("webglcontextrestored", this.furnish);
    this.renderer.dispose();
    // a browser gives a page only a few drawings at a time; one whose canvas stays may be drawn on again
    setTimeout(() => {
      if (!canvas.isConnected) this.renderer.forceContextLoss();
    });
  }
}
