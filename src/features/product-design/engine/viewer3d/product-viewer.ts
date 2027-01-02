import {
  Box3,
  CanvasTexture,
  Mesh,
  NeutralToneMapping,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type Group,
  type Material,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { loadGlb, type Model3dRef } from "../model3d";
import type { SurfaceSet } from "../surfaces";
import type { CustomizationTemplate, PrintAreaCode } from "../template/schema";
import { CameraRig, type ZoomRoom } from "./camera-rig";
import { ContactShadow } from "./contact-shadow";
import { FOV_DEG, framingOf, type Framing, type View } from "./framing";
import { LID_MS, LidHinge } from "./lid-hinge";
import { MarkLayers } from "./mark-layers";
import type { ProductMaterials } from "./materials";
import { Model3dSwap, type LoadModel3d, type Model3dState } from "./model3d-swap";
import { uvToSurfacePoint } from "./pick";
import { pictureCamera, type ProductPicture } from "./product-picture";
import { buildModelScene, type ModelScene, type PrintMesh } from "./scene-parts";
import { FACE_VIEW, OPEN_BOX_VIEW, stanceOf, type Stance } from "./stance";
import { environmentYaw, lightScene, type Lighting } from "./staging";

export type ViewerOptions = {
  /** Test seam: builds the renderer for the canvas (default: antialiased, transparent `WebGLRenderer`). */
  createRenderer?: (canvas: HTMLCanvasElement) => WebGLRenderer;
  /** Light the scene with a `RoomEnvironment` (default true); false uses plain lights. */
  environment?: boolean;
  /** Turn and zoom in a short move instead of a jump (default false; a customer may ask for less motion). */
  animate?: boolean;
  /** Test seam: loads a model's `.glb` (default `loadGlb`). */
  loadModel3d?: LoadModel3d;
};

/** The lid of the box on show: whether it has one that opens, and whether that is up. */
export type LidState = { present: boolean; open: boolean };
export type { Model3dState, ZoomRoom };

type ViewerEvent = "contextlost" | "error" | "model3d" | "zoom" | "scale" | "lid";
type Listener = (event?: unknown) => void;
type ModelListener = (state: Model3dState) => void;
type ZoomListener = (room: ZoomRoom) => void;
type ScaleListener = (pxPerMm: number) => void;
type LidListener = (state: LidState) => void;

/** How much farther than the first hit a print layer may be and still be picked (scene units, mm). */
const PICK_LAYER_TOLERANCE = 0.5;

/** A print area's texture and the size last uploaded for it (a resized canvas needs fresh GPU storage). */
type AreaTexture = { texture: CanvasTexture; width: number; height: number };

/** The size on screen counts as another one once it changed by this share. */
const SCALE_STEP = 0.08;
const MAX_PIXEL_RATIO = 2;
const AUTO_ROTATE_SPEED = 2;
/** Longest step fed to the controls, so a frame after idle time does not jump. */
const MAX_FRAME_SECONDS = 1 / 30;
/** The second lost context gives up on recovering and tells the caller to fall back. */
const CONTEXT_LOSSES_BEFORE_EVENT = 2;

/** Calls every listener; one that throws is logged and never stops the others or the viewer. */
function notify<T>(listeners: Set<(payload: T) => void>, payload: T) {
  for (const listener of [...listeners]) {
    try {
      listener(payload);
    } catch (error) {
      console.error("A viewer listener threw", error);
    }
  }
}

/** What a swap must put back if it fails halfway: the model that was on show and the camera. */
type Detached = {
  model: Group | null;
  materials: ProductMaterials | null;
  printMeshes: PrintMesh[];
  modelMeshes: Mesh[];
  lid: ModelScene["lid"];
  shapes: Shapes | null;
};

/** The product as the camera frames it: as it stands, and with its lid up. */
type Shapes = { shut: Framing; open: Framing };

const createDefaultRenderer = (canvas: HTMLCanvasElement) =>
  new WebGLRenderer({ canvas, antialias: true, alpha: true });

/** The azimuth that faces `fraction` of the way round a cup's band, from its seam. */
function azimuthAround(fraction: number): number {
  // The band's axis angle α = 2π·fraction sits at (−sin α, ·, −cos α) (`cup-mesh.ts`): azimuth α + π.
  return (2 * Math.PI * fraction + Math.PI) % (2 * Math.PI);
}

/**
 * The live 3D preview: a plain three.js scene of the parametric cup, bag or box with the print
 * areas' canvases as textures. Frames are rendered on demand (texture, camera or size changes), never
 * in a free-running loop, and not at all while the page is hidden or the canvas is off screen.
 */
export class ProductViewer {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV_DEG, 1, 1, 10_000);
  private readonly controls: OrbitControls;
  private readonly rig: CameraRig;
  private readonly raycaster = new Raycaster();
  private readonly listeners: Record<"contextlost" | "error", Set<Listener>> = {
    contextlost: new Set(),
    error: new Set(),
  };
  private readonly modelListeners = new Set<ModelListener>();
  private readonly zoomListeners = new Set<ZoomListener>();
  private readonly scaleListeners = new Set<ScaleListener>();
  private readonly lidListeners = new Set<LidListener>();
  /** What the zoom listeners were told last. */
  private zoomRoom: ZoomRoom = { in: true, out: true };
  /** The size on screen the listeners were told last. */
  private toldPxPerMm = 0;
  private readonly swap: Model3dSwap;
  private readonly textures = new Map<PrintAreaCode, AreaTexture>();
  private readonly marks = new MarkLayers();
  private readonly printMaterials = new Map<PrintAreaCode, Material>();
  private readonly pixelRatio: number;
  private printMeshes: PrintMesh[] = [];
  /** Every mesh of the model, for picking: whatever is nearest under the cursor decides. */
  private modelMeshes: Mesh[] = [];
  private model: Group | null = null;
  private stance: Stance = stanceOf("parametric-cup");
  private readonly hinge = new LidHinge();
  private shapes: Shapes | null = null;
  /** Whether a frame of the model on show was drawn: before that a move would start from nowhere. */
  private drawn = false;
  private materials: ProductMaterials | null = null;
  /** The customer asked the product to turn by itself, and holds a thing on it still (`hold`). */
  private spinning = false;
  private held = false;
  /** The side of a cup that is worked on, an azimuth: what its one surface, the body, stands for (`setSideAround`). */
  private bodyAzimuth = 0;
  private readonly useEnvironment: boolean;
  /** Whether a move is made step by step now, or at once. */
  private readonly animated: () => boolean;
  private lighting: Lighting;
  private readonly contactShadow = new ContactShadow();
  private resizeObserver: ResizeObserver | undefined;
  private intersectionObserver: IntersectionObserver | undefined;
  private frameId: number | null = null;
  private lastFrameTime = 0;
  private onScreen = true;
  private contextLosses = 0;
  private disposed = false;
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement, opts: ViewerOptions = {}) {
    this.canvas = canvas;
    this.renderer = (opts.createRenderer ?? createDefaultRenderer)(canvas);
    this.swap = new Model3dSwap({
      load: opts.loadModel3d ?? loadGlb,
      emit: (state) => notify(this.modelListeners, state),
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Neutral (Khronos PBR Neutral, Q10) keeps base colours at their sRGB values below the
    // highlights, so a printed brand colour reads as chosen; ACES shifts hue and saturation.
    this.renderer.toneMapping = NeutralToneMapping;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.useEnvironment = opts.environment ?? true;
    this.lighting = lightScene(this.renderer, this.scene, this.camera, this.useEnvironment);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
    this.animated = () => (opts.animate ?? false) && this.drawn && !this.paused;
    this.rig = new CameraRig(this.camera, this.controls, this.animated);
    this.controls.addEventListener("change", this.onControlsChange);
    this.syncEnvironment();

    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    // Without these observers the viewer simply never pauses and never resizes by itself.
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
    }
    if (typeof IntersectionObserver !== "undefined") {
      this.intersectionObserver = new IntersectionObserver((entries) => {
        const latest = entries.at(-1);
        if (!latest) return;
        this.onScreen = latest.isIntersecting;
        if (this.onScreen) this.invalidate();
      });
      this.intersectionObserver.observe(canvas);
    }
    this.resize();
  }

  /**
   * Replaces the model. Textures set earlier (or later) are applied to it by print area. The model
   * built from the template's figures is shown at once; with `model3d` its `.glb` loads in the
   * background and replaces it when ready (`model3d` events, `whenModelReady`). A failed load keeps
   * the parametric model.
   */
  setModel(
    template: CustomizationTemplate,
    surfaces: SurfaceSet,
    model3d?: Model3dRef | null,
  ): void {
    const { model } = template;
    if (model.kind === "gltf") throw new Error("GLB models are not enabled");
    // Builds first: a template that cannot be built throws before the current model is touched.
    const scene = buildModelScene(model, surfaces);

    this.swap.cancel();
    this.stance = stanceOf(model.kind);
    this.controls.minPolarAngle = this.stance.polar.min;
    this.controls.maxPolarAngle = this.stance.polar.max;
    this.rig.setHomeElevation(this.stance.home);
    this.attachScene(scene, model.heightMm, false);
    if (model3d && !this.disposed) {
      this.swap.start({
        ref: model3d,
        model,
        surfaces,
        attach: (loaded) => this.attachScene(loaded, model.heightMm, true),
      });
    }
  }

  /** Resolves when the current model's `.glb` is in or has failed; at once without one. Never rejects. */
  whenModelReady(): Promise<void> {
    return this.swap.whenReady();
  }

  /** Uploads (or refreshes, in place) a print area's canvas as its texture; cheap enough to call every frame of a drag. */
  setSurfaceTexture(code: PrintAreaCode, source: HTMLCanvasElement): void {
    if (this.disposed) return;
    const { width, height } = source;
    const existing = this.textures.get(code);
    if (existing) {
      const { texture } = existing;
      texture.image = source;
      // A different size needs new GPU storage; the same size only needs the pixels re-sent.
      if (existing.width !== width || existing.height !== height) texture.dispose();
      existing.width = width;
      existing.height = height;
      texture.needsUpdate = true;
    } else {
      const texture = new CanvasTexture(source);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = this.renderer.capabilities?.getMaxAnisotropy() ?? 1;
      this.textures.set(code, { texture, width, height });
    }
    this.applyTexture(code);
    this.invalidate();
  }

  /**
   * Turns the camera to face the surface, as close as it is, and to a wall as high as it is, unless it looks from the
   * top or below. The lid of a box is looked at shut: turned up, its print faces away. Nothing while the product is
   * held: what is under the customer's pointer stays there.
   */
  focusSurface(code: PrintAreaCode): void {
    if (this.held) return;
    const { steep, wall } = this.stance;
    const now = this.rig.view().elevation;
    const level = Math.abs(now) > steep ? (wall ?? this.rig.home.elevation) : now;
    const { azimuth, elevation = level } = FACE_VIEW[code];
    if (code === "TOP" && this.hinge.open) return this.turnLid(false, { azimuth, elevation });
    this.turnTo(code === "BODY" ? this.bodyAzimuth : azimuth, elevation);
  }

  /** Opens the box, the camera going where the inside shows, or shuts it. Nothing for a product without a lid. */
  setLid(open: boolean): void {
    if (this.hinge.lid && open !== this.hinge.open) this.turnLid(open, open ? OPEN_BOX_VIEW : {});
  }

  private turnLid(open: boolean, view: Partial<View>): void {
    if (!this.shapes) return;
    const animated = this.animated();
    this.hinge.turn(open, animated);
    this.rig.reshape(open ? this.shapes.open : this.shapes.shut, view, LID_MS);
    this.reportLid();
    this.reportZoom();
    this.invalidate();
  }

  /**
   * Makes the home view face `fraction` of the way round a cup's band from its seam (½: the front,
   * opposite the seam; SF-06: a two-sided print faces its first frame, at ¼). With a model on show
   * the camera turns there and "Nhìn thẳng" comes back to it.
   */
  setHomeAround(fraction: number): void {
    const azimuth = azimuthAround(fraction);
    if (Math.abs(azimuth - this.rig.home.azimuth) < 1e-9) return;
    this.rig.setHomeAzimuth(azimuth);
    this.bodyAzimuth = azimuth;
    this.turnTo(azimuth, this.rig.view().elevation);
  }

  /**
   * Says which side of a cup's band is worked on, as `setHomeAround` counts: the camera turns there as `focusSurface`
   * does, and `focusSurface("BODY")` means that side from then on. The home view stays where it is.
   */
  setSideAround(fraction: number): void {
    const azimuth = azimuthAround(fraction);
    if (Math.abs(azimuth - this.bodyAzimuth) < 1e-9) return;
    this.bodyAzimuth = azimuth;
    this.focusSurface("BODY");
  }

  /** How far round from its home view the customer sees the product, radians, going to its right. */
  get turned(): number {
    return this.rig.turned;
  }

  private turnTo(azimuth: number, elevation: number): void {
    if (!this.model) return;
    this.rig.turnTo(azimuth, elevation);
    this.invalidate();
  }

  /** Brings the product closer (above 1) or further away; from the smallest view to the largest there are limits. */
  zoomBy(factor: number): void {
    if (!this.model) return;
    this.rig.zoomBy(factor);
    this.reportZoom();
    this.invalidate();
  }

  setAutoRotate(on: boolean): void {
    this.spinning = on;
    this.controls.autoRotate = on && !this.held;
    this.invalidate();
  }

  /** While the customer has something on the product in hand the product itself keeps still. */
  hold(on: boolean): void {
    this.held = on;
    this.controls.enabled = !on;
    this.controls.autoRotate = this.spinning && !on;
    this.invalidate();
  }

  /** CSS px one millimetre of the product takes on screen, measured at its middle: as the `scale` event last said. */
  get scale(): number {
    return this.toldPxPerMm;
  }

  /**
   * Lines over one print area for the customer who works on it, painted like its texture (`setSurfaceTexture`); `null`
   * takes them away. A picture of the design (`screenshot`) never shows them.
   */
  setMarks(code: PrintAreaCode, source: HTMLCanvasElement | null): void {
    if (this.disposed) return;
    this.marks.set(code, source);
    this.invalidate();
  }

  /** Back to the home view: the whole product as it stands, a box shut, from the front. */
  resetView(): void {
    if (!this.model) return;
    this.setLid(false);
    this.rig.goHome();
    this.reportZoom();
    this.invalidate();
  }

  /**
   * The print surface point under the cursor, or null unless the nearest thing under it is a print
   * mesh: a hem or the inside of a panel in front of the artwork is not a hit on it.
   */
  pick(
    clientX: number,
    clientY: number,
  ): { surfaceCode: PrintAreaCode; u: number; v: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || this.printMeshes.length === 0) return null;
    const pointer = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.modelMeshes, false);
    const [first] = hits;
    // A print layer lies on the very surface it covers (kltn-docs 01 §4.10, 2026-12-02): the surface under it is hit at
    // the same distance, in no set order, so the layer counts as nearest when it is within a hair of the first hit.
    const hit =
      first &&
      hits.find(
        (h) =>
          h.distance - first.distance <= PICK_LAYER_TOLERANCE &&
          this.printMeshes.some(({ mesh }) => mesh === h.object),
      );
    const target = this.printMeshes.find(({ mesh }) => mesh === hit?.object);
    if (!hit?.uv || !target) return null;
    const { u, v } = uvToSurfacePoint(target.surface, [hit.uv.x, hit.uv.y]);
    return { surfaceCode: target.code, u, v };
  }

  /**
   * The current view as a PNG of the given pixel size, framed for that shape; the on-screen size is
   * restored afterwards. A move under way is finished first: the picture is of where it was going.
   */
  screenshot({ width, height }: { width: number; height: number }): Promise<Blob> {
    return new Promise((resolve, reject) => {
      try {
        this.hinge.settle();
        this.rig.settle();
        this.renderer.setPixelRatio(1);
        this.applySize(width, height);
        this.marks.without(() => this.renderer.render(this.scene, this.camera));
        // toBlob snapshots the canvas as it is now, so the size can be restored straight away.
        this.canvas.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error("The 3D preview could not be encoded")),
          "image/png",
        );
      } catch (error) {
        reject(error);
      } finally {
        this.renderer.setPixelRatio(this.pixelRatio);
        this.resize(true);
        this.renderNow();
      }
    });
  }

  /**
   * A picture of the bare product from the front (`pictureCamera`), `heightPx` tall on a transparent ground: no
   * artwork, no ground shadow. Works while the canvas is hidden; the view on screen and its size are left as they were.
   */
  productPicture(heightPx: number): Promise<ProductPicture> {
    return new Promise((resolve, reject) => {
      const { model, scene, renderer } = this;
      if (!model) {
        reject(new Error("There is no product to take a picture of"));
        return;
      }
      const { camera, extent } = pictureCamera(this.modelBox(model));
      const aspect = (2 * extent.halfWidthMm) / (extent.topMm - extent.bottomMm);
      // Everything of the group but the model's own meshes (the ground shadow), and the artwork's layers.
      const bare = new Set<Mesh>(this.modelMeshes);
      for (const { mesh } of this.printMeshes) bare.delete(mesh);
      const hidden: Mesh[] = [];
      model.traverse((object) => {
        if (object instanceof Mesh && object.visible && !bare.has(object)) hidden.push(object);
      });
      try {
        for (const mesh of hidden) mesh.visible = false;
        scene.environmentRotation.y = 0;
        renderer.setPixelRatio(1);
        renderer.setSize(Math.round(heightPx * aspect), heightPx, false);
        renderer.render(scene, camera);
        this.canvas.toBlob(
          (blob) =>
            blob
              ? resolve({ blob, extent })
              : reject(new Error("The picture of the product could not be encoded")),
          "image/png",
        );
      } catch (error) {
        reject(error);
      } finally {
        for (const mesh of hidden) mesh.visible = true;
        this.syncEnvironment();
        renderer.setPixelRatio(this.pixelRatio);
        if (this.width > 0) {
          renderer.setSize(this.width, this.height, false);
          this.renderNow();
        }
      }
    });
  }

  /** The box round the product itself: its own meshes, without the ground shadow. */
  private modelBox(model: Group): Box3 {
    model.updateMatrixWorld(true);
    const box = new Box3();
    for (const mesh of this.modelMeshes) box.expandByObject(mesh);
    return box;
  }

  /**
   * Subscribes to `contextlost` (the second lost WebGL context), `error` (a failed render),
   * `model3d` (the `.glb` is `loading`, `ready` or `failed` with a code), `zoom` (whether there is
   * room to come closer and to go further away, each time that changes), `scale` (once the product is
   * plainly larger or smaller on screen) or `lid` (another model is on show, or its lid goes up or
   * down); returns the unsubscribe.
   */
  on(event: "model3d", callback: ModelListener): () => void;
  on(event: "zoom", callback: ZoomListener): () => void;
  on(event: "scale", callback: ScaleListener): () => void;
  on(event: "lid", callback: LidListener): () => void;
  on(event: "contextlost" | "error", callback: Listener): () => void;
  on(
    event: ViewerEvent,
    callback: Listener | ModelListener | ZoomListener | ScaleListener | LidListener,
  ): () => void {
    const subscribe = <T>(listeners: Set<T>, listener: T) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    };
    if (event === "model3d") return subscribe(this.modelListeners, callback as ModelListener);
    if (event === "zoom") return subscribe(this.zoomListeners, callback as ZoomListener);
    if (event === "scale") return subscribe(this.scaleListeners, callback as ScaleListener);
    if (event === "lid") return subscribe(this.lidListeners, callback as LidListener);
    return subscribe(this.listeners[event], callback as Listener);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.controls.dispose();
    // The controls leave a pointer of their own on a canvas that another viewer may take over.
    this.canvas.style.cursor = "";

    this.clearModel();
    for (const { texture } of this.textures.values()) texture.dispose();
    this.textures.clear();
    this.marks.dispose();
    this.contactShadow.dispose();
    this.lighting.dispose();
    for (const listeners of Object.values(this.listeners)) listeners.clear();
    this.modelListeners.clear();
    this.zoomListeners.clear();
    this.scaleListeners.clear();
    this.lidListeners.clear();
    this.renderer.dispose();
  }

  private get paused(): boolean {
    return document.hidden || !this.onScreen;
  }

  /** The camera moved: the light turns with it, and a frame follows. */
  private onControlsChange = () => {
    this.syncEnvironment();
    this.reportZoom();
    this.invalidate();
  };

  private reportLid() {
    notify(this.lidListeners, { present: this.hinge.lid !== null, open: this.hinge.open });
  }

  private reportZoom() {
    const distance = this.camera.position.distanceTo(this.controls.target);
    const pxPerMm = this.height / (2 * Math.tan((FOV_DEG * Math.PI) / 360) * distance);
    if (Math.abs(pxPerMm - this.toldPxPerMm) > SCALE_STEP * this.toldPxPerMm) {
      this.toldPxPerMm = pxPerMm;
      notify(this.scaleListeners, pxPerMm);
    }
    const room = this.rig.room;
    if (room.in === this.zoomRoom.in && room.out === this.zoomRoom.out) return;
    this.zoomRoom = room;
    notify(this.zoomListeners, room);
  }

  /** Turns the environment to the camera's azimuth, so the light keeps its side relative to the viewer. */
  private syncEnvironment() {
    this.scene.environmentRotation.y = environmentYaw(this.camera.position, this.controls.target);
  }

  /** Asks for one frame; any number of calls before it runs share it. */
  private invalidate = () => {
    if (this.disposed || this.frameId !== null) return;
    this.frameId = requestAnimationFrame(this.tick);
  };

  /** While damping or auto-rotate moves the camera, the controls' change events keep the frames coming. */
  private tick = (time: number) => {
    this.frameId = null;
    if (this.disposed || this.paused) return;
    const seconds = Math.min(Math.max((time - this.lastFrameTime) / 1000, 0), MAX_FRAME_SECONDS);
    this.lastFrameTime = time;
    if (this.hinge.step(time)) this.invalidate();
    if (this.rig.step(time)) this.invalidate();
    else this.controls.update(seconds);
    this.renderNow();
  };

  private renderNow() {
    if (this.disposed) return;
    try {
      this.renderer.render(this.scene, this.camera);
      this.drawn = this.model !== null;
    } catch (error) {
      this.emit("error", error);
    }
  }

  private emit(event: "contextlost" | "error", payload?: unknown) {
    notify(this.listeners[event], payload);
  }

  private onContextLost = () => {
    this.contextLosses += 1;
    if (this.contextLosses === CONTEXT_LOSSES_BEFORE_EVENT) this.emit("contextlost");
  };

  /**
   * three re-initialises its GPU state and canvas textures re-upload from their images, but the
   * PMREM environment is a render target and is not regenerated: without lights the product would
   * stay black. So the lighting is rebuilt.
   */
  private onContextRestored = () => {
    this.lighting.dispose();
    this.lighting = lightScene(this.renderer, this.scene, this.camera, this.useEnvironment);
    this.syncEnvironment();
    this.invalidate();
  };

  private onVisibilityChange = () => {
    if (!document.hidden) this.invalidate();
  };

  /** Fits the renderer and camera to the canvas's laid-out size (`force` re-applies an unchanged size). */
  private resize(force = false) {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width <= 0 || height <= 0) return;
    if (!force && width === this.width && height === this.height) return;
    this.applySize(width, height);
    this.reportZoom();
    this.invalidate();
  }

  private applySize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.rig.setAspect(width / height);
  }

  private applyTexture(code: PrintAreaCode) {
    const entry = this.textures.get(code);
    const targets = this.printMeshes.filter((target) => target.code === code);
    if (!entry || !this.materials || targets.length === 0) return;
    let material = this.printMaterials.get(code);
    if (!material) {
      material = this.materials.print(entry.texture);
      this.printMaterials.set(code, material);
    }
    for (const { mesh } of targets) {
      mesh.material = material;
      mesh.visible = true;
    }
  }

  /** Puts a built scene in place: textures, frame, shadow, light and a frame (`keepView`: a swap that keeps the user's angles). */
  private attachScene(scene: ModelScene, heightMm: number, keepView: boolean) {
    const { group, meshes, materials, printMeshes, lid } = scene;
    const putCameraBack = this.rig.checkpoint();
    // The old model is only set aside: it is freed once the new one is fully in place, and put
    // back if anything throws, so the viewer is never left without a model.
    const previous = this.detachModel();
    try {
      this.materials = materials;
      this.printMeshes = printMeshes;
      this.modelMeshes = meshes;
      this.model = group;
      this.hinge.take(lid);
      this.scene.add(group);
      for (const code of this.textures.keys()) this.applyTexture(code);
      this.marks.attach(printMeshes);

      const shut = framingOf(group);
      const shapes = {
        shut,
        open: lid ? this.hinge.whileOpen(() => framingOf(group)) : shut,
      };
      this.shapes = shapes;
      if (keepView && previous.model) this.rig.reframe(shapes.shut, heightMm);
      else this.rig.frame(shapes.shut);
      // A camera already at the home pose fires no change event, so the yaw is set here as well.
      this.syncEnvironment();
      this.reportZoom();
      const shadow = this.contactShadow.under(group);
      if (shadow) group.add(shadow);
    } catch (error) {
      this.scene.remove(group);
      this.printMaterials.clear();
      this.reinstate(previous);
      putCameraBack();
      this.syncEnvironment();
      throw error;
    }
    this.freeModel(previous);
    this.reportLid();
    this.invalidate();
  }

  private reinstate(previous: Detached) {
    this.model = previous.model;
    this.materials = previous.materials;
    this.printMeshes = previous.printMeshes;
    this.modelMeshes = previous.modelMeshes;
    this.hinge.take(previous.lid);
    this.shapes = previous.shapes;
    if (previous.model) this.scene.add(previous.model);
    for (const code of this.textures.keys()) this.applyTexture(code);
    this.marks.attach(previous.printMeshes);
  }

  /** Takes the model out and frees it; aborts a `.glb` still loading (it would arrive at a model that is gone). */
  private clearModel() {
    this.swap.cancel();
    this.removeModel();
  }

  private removeModel() {
    this.freeModel(this.detachModel());
  }

  /** Takes the model out of the scene and the viewer's state without freeing it. */
  private detachModel(): Detached {
    const detached: Detached = {
      model: this.model,
      materials: this.materials,
      printMeshes: this.printMeshes,
      modelMeshes: this.modelMeshes,
      lid: this.hinge.lid,
      shapes: this.shapes,
    };
    if (this.model) this.scene.remove(this.model);
    this.model = null;
    this.materials = null;
    this.printMaterials.clear();
    this.printMeshes = [];
    this.modelMeshes = [];
    // Shut as the file has it, should it be put back.
    this.hinge.turn(false, false);
    this.hinge.take(null);
    this.shapes = null;
    return detached;
  }

  private freeModel({ model, materials }: Detached) {
    // A print layer shares its geometry with the surface under it: free each geometry once.
    const geometries = new Set<Mesh["geometry"]>();
    model?.traverse((object) => {
      if (object instanceof Mesh) geometries.add(object.geometry);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials?.dispose();
  }
}
