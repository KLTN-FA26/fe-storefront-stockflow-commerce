import { Spherical, Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";

import {
  clampZoom,
  distanceAt,
  fitDistance,
  framingBetween,
  homeElevation,
  MAX_ZOOM_3D,
  MIN_ZOOM_3D,
  viewBetween,
  zoomAt,
  type Framing,
  type View,
} from "./framing";

/** How long the camera takes to turn to a face or to take a zoom step, in ms. */
const MOVE_MS = 320;
/** A camera within this share of a limit counts as at it. */
const AT_LIMIT = 1.001;
/**
 * A real model whose outline is within this share of the height of the parametric one leaves the
 * camera exactly where it is; a bigger difference re-frames distance and target.
 */
const SAME_OUTLINE_SHARE = 0.02;

type Move = {
  from: View;
  /** `null` once the customer's hand has the camera, while what is framed is still on its way. */
  to: View | null;
  /** The product takes another shape meanwhile (a box is opened): what is framed goes along. */
  framing?: { from: Framing; to: Framing };
  ms: number;
  startedAt: number | null;
};

export type ZoomRoom = { in: boolean; out: boolean };

const smooth = (share: number) => share * share * (3 - 2 * share);

/**
 * Where the camera stands about the product. The product is always framed as a whole: from the
 * home view, after the frame changed its shape, and for a picture of another shape. What the
 * customer chose, the angles and how close they are, is kept through all of these. The customer
 * turns and zooms through `controls`; this only sets the limits and makes the moves of the buttons.
 */
export class CameraRig {
  private framing: Framing = { centre: new Vector3(), radius: 1, halfHeight: 1 };
  /** The distance at which the whole product fits, seen from the home view in the frame as it is. */
  private fit = 1;
  private homeAzimuth = 0;
  /** How high the home view looks from, where the product's shape does not say it (`homeElevation`). */
  private homeHeight: number | null = null;
  private move: Move | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly controls: OrbitControls,
    /** False: every move is made at once (reduced motion, a picture taken off screen). */
    private readonly animated: () => boolean,
  ) {
    // The customer's hand on the product ends a move of ours, all but its following of the product's shape.
    controls.addEventListener("start", () => {
      this.move = this.move?.framing ? { ...this.move, to: null } : null;
    });
  }

  /** Frames a model from its home view, at once. */
  frame(framing: Framing): void {
    this.move = null;
    this.look(framing);
    this.place(this.homeView());
  }

  /** Frames the product in another shape it takes (a box with its lid up), on the way to `view`. */
  reshape(framing: Framing, view: Partial<View>, ms: number): void {
    const from = this.view();
    const to = { ...(this.move?.to ?? from), ...view };
    if (!this.animated()) {
      this.move = null;
      this.look(framing);
      this.place(to);
      return;
    }
    this.move = { from, to, framing: { from: this.framing, to: framing }, ms, startedAt: null };
  }

  /**
   * Frames a model that takes the place of another one (the real model of a code-built one): the
   * angles and the zoom stay, and so does the camera to the millimetre when the two have the same outline.
   * A move under way goes on then; to another outline it is made at once.
   */
  reframe(next: Framing, heightMm: number): void {
    const view = this.move?.to ?? this.view();
    const before = this.framing;
    this.measure(next);
    const limit = heightMm * SAME_OUTLINE_SHARE;
    const same =
      before.centre.distanceTo(next.centre) <= limit &&
      Math.abs(before.radius - next.radius) <= limit &&
      Math.abs(before.halfHeight - next.halfHeight) <= limit;
    if (same) return;
    this.move = null;
    this.controls.target.copy(next.centre);
    this.place(view);
  }

  /** Another shape of the frame: the same angles and the same zoom, in what fits now. */
  setAspect(aspect: number): void {
    const view = this.view();
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.measure(this.framing);
    this.place(view);
  }

  setHomeAzimuth(azimuth: number): void {
    this.homeAzimuth = azimuth;
  }

  /** Before the model it is for is framed; `null`: as the product's shape says. */
  setHomeElevation(elevation: number | null): void {
    this.homeHeight = elevation;
  }

  get home(): { azimuth: number; elevation: number } {
    return { azimuth: this.homeAzimuth, elevation: this.elevationOf(this.framing) };
  }

  /** How far round the product is seen from its home view, radians; while a move is under way, where that one goes. */
  get turned(): number {
    const by = (this.move?.to ?? this.view()).azimuth - this.homeAzimuth;
    return Math.atan2(Math.sin(by), Math.cos(by));
  }

  /** The home view: the whole product, from the front. */
  goHome(): void {
    this.go(this.homeView());
  }

  /** Turns to `azimuth` (and `elevation`), as close as the customer is now, but never cropping. */
  turnTo(azimuth: number, elevation: number): void {
    const zoom = this.view().zoom;
    // From another height the product may need more room than from the home view.
    const whole = zoomAt(
      this.framing,
      this.fit,
      fitDistance(this.framing, elevation, this.camera.aspect),
    );
    this.go({ azimuth, elevation, zoom: zoom > 1 ? zoom : Math.min(zoom, whole) });
  }

  zoomBy(factor: number): void {
    const view = this.move?.to ?? this.view();
    this.go({ ...view, zoom: clampZoom(view.zoom * factor) });
  }

  /** Whether the customer can come closer, and go further away. */
  get room(): ZoomRoom {
    const { zoom } = this.move?.to ?? this.view();
    return { in: zoom * AT_LIMIT < MAX_ZOOM_3D, out: zoom > MIN_ZOOM_3D * AT_LIMIT };
  }

  view(): View {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const { theta, phi, radius } = new Spherical().setFromVector3(offset);
    return {
      azimuth: theta,
      elevation: Math.PI / 2 - phi,
      zoom: zoomAt(this.framing, this.fit, radius),
    };
  }

  /** Makes the next step of a move under way; false when there is none. */
  step(time: number): boolean {
    const { move } = this;
    if (!move) return false;
    move.startedAt ??= time;
    const share = Math.min((time - move.startedAt) / move.ms, 1);
    if (share >= 1) this.move = null;
    const { framing, to } = move;
    const view = to ? viewBetween(move.from, to, smooth(share)) : this.view();
    if (framing) this.look(framingBetween(framing.from, framing.to, smooth(share)));
    this.place(view);
    return true;
  }

  /** Ends a move under way where it was going. */
  settle(): void {
    const { move } = this;
    this.move = null;
    if (!move) return;
    const view = move.to ?? this.view();
    if (move.framing) this.look(move.framing.to);
    this.place(view);
  }

  /** Remembers the camera, its limits and what it frames; the answer puts them back. */
  checkpoint(): () => void {
    const { camera, controls, framing, fit } = this;
    const [position, target] = [camera.position.clone(), controls.target.clone()];
    return () => {
      this.move = null;
      this.framing = framing;
      this.fit = fit;
      this.setLimits();
      controls.target.copy(target);
      camera.position.copy(position);
    };
  }

  private homeView(): View {
    return { ...this.home, zoom: 1 };
  }

  private go(to: View): void {
    // The product is still taking another shape: it goes on doing so on the way there.
    if (this.move?.framing) return this.reshape(this.move.framing.to, to, this.move.ms);
    if (!this.animated()) {
      this.move = null;
      this.place(to);
      return;
    }
    this.move = { from: this.view(), to, ms: MOVE_MS, startedAt: null };
  }

  private elevationOf(framing: Framing): number {
    return this.homeHeight ?? homeElevation(framing);
  }

  private look(framing: Framing): void {
    this.measure(framing);
    this.controls.target.copy(framing.centre);
  }

  private measure(framing: Framing): void {
    this.framing = framing;
    this.fit = fitDistance(framing, this.elevationOf(framing), this.camera.aspect);
    this.setLimits();
  }

  private setLimits(): void {
    const { camera, controls, framing, fit } = this;
    controls.minDistance = distanceAt(framing, fit, MAX_ZOOM_3D);
    controls.maxDistance = distanceAt(framing, fit, MIN_ZOOM_3D);
    camera.near = (controls.minDistance - framing.radius) / 2;
    camera.far = controls.maxDistance + 4 * (framing.radius + framing.halfHeight);
    camera.updateProjectionMatrix();
  }

  private place({ azimuth, elevation, zoom }: View): void {
    const { camera, controls } = this;
    const distance = distanceAt(this.framing, this.fit, zoom);
    const offset = new Vector3().setFromSphericalCoords(distance, Math.PI / 2 - elevation, azimuth);
    // The controls add what is left of a swing, and a step of their own turning, on every update. The first one
    // uses the swing up, the second leaves the camera where it was put.
    const { enableDamping, autoRotate } = controls;
    controls.enableDamping = false;
    controls.autoRotate = false;
    for (let update = 0; update < 2; update += 1) {
      camera.position.copy(controls.target).add(offset);
      controls.update();
    }
    controls.enableDamping = enableDamping;
    controls.autoRotate = autoRotate;
  }
}
