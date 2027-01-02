"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

import { ProductViewer, type LidState, type ZoomRoom } from "../../engine";
import { frameAround, homeAround } from "./home-around";
import { Model3dStatusLine, useModel3dStatus } from "./model3d-status";
import { useProductPicture } from "./product-picture";
import { useEditorState, useStudio } from "./studio-context";
import { useFullscreen } from "./use-fullscreen";
import { useSurfaceRenderer } from "./use-surface-renderer";
import { ViewerControls, ViewerHint } from "./viewer-bar";
import { useLiveProduct, type InHand, type LiveProduct } from "./use-live-product";
import { ViewerCanvas } from "./viewer-canvas";

const motionWelcome = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** What the strip says of a view that has only just been built. */
const ALL_ROOM: ZoomRoom = { in: true, out: true };
const NO_LID: LidState = { present: false, open: false };

/**
 * Hosts the three.js `ProductViewer`: textures from `useSurfaceRenderer`, the camera turned to the active surface,
 * the model as something to work on (`ViewerCanvas`), and under it the strip with the view's controls (nothing lies
 * over the product). `onUnavailable` hands over to the flat preview (the model cannot be built, the context is
 * lost, a render fails). "Toàn màn hình" shows `fullscreenTarget`, the whole preview panel, so the colour
 * disclaimer (source: `.claude/rules/mode-b-storefront.md`, Module 12) stays on screen with the model.
 * "Cầm thử trên tay" shows the product with its artwork in the customer's hand (`InHand`), over the page.
 */
export function Viewer3D({
  onUnavailable,
  fullscreenTarget,
  onUnfold,
  onHide,
  InHand,
}: {
  onUnavailable: () => void;
  fullscreenTarget: RefObject<HTMLElement | null>;
  /** Present for a product of several faces: lays them flat. */
  onUnfold?: (() => void) | undefined;
  /** Present while the customer may hide the view. */
  onHide?: (() => void) | undefined;
  InHand?: InHand | undefined;
}) {
  const { editor, surfaces, template, printConfig, viewerRef: studioViewerRef } = useStudio();
  const readOnly = useEditorState((s) => s.readOnly);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<ProductViewer | null>(null);
  const [viewer, setViewer] = useState<ProductViewer | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [fullscreen, toggleFullscreen] = useFullscreen(fullscreenTarget);
  const [room, setRoom] = useState(ALL_ROOM);
  const [lid, setLid] = useState(NO_LID);
  const { model3d, ...modelStatus } = useModel3dStatus(editor, printConfig.model3d);
  const { report: reportModel3d } = modelStatus;
  const picture = useProductPicture();
  const giveUp = useEffectEvent(() => {
    picture.onNoViewer();
    onUnavailable();
  });
  const onModel = useEffectEvent((next: ProductViewer, failed: boolean) =>
    failed ? picture.onModelFailed(next) : picture.onModel(next),
  );
  /** The viewer the pointer and the marks work with: another one, or none once this one is gone. */
  const present = useEffectEvent((next: ProductViewer | null) => {
    viewerRef.current = next;
    setViewer(next);
    if (!next) return;
    setRoom(ALL_ROOM);
    setLid(NO_LID);
    next.setAutoRotate(autoRotate);
  });
  /**
   * The home view looks at the first print frame: another print choice (one side ↔ two sides) moves it. The side the
   * drawing shows ("Mặt trước" / "Mặt sau" of a cup, one surface with two frames) is the one turned to.
   */
  const faceFrames = useEffectEvent((next: ProductViewer) => {
    const services = { editor, printConfig, template, surfaces };
    next.setHomeAround(homeAround(services));
    next.setSideAround(frameAround(services, editor.store.getState().frameSide));
  });

  const { painted, lend } = useLiveProduct();
  const textures = useSurfaceRenderer({
    surfaces,
    editor,
    onTexture: (code, canvas) => {
      viewerRef.current?.setSurfaceTexture(code, canvas);
      painted(canvas);
    },
  });
  const [inHand, setInHand] = useState<LiveProduct | null>(null);
  /** The hand covers the page: a full-screen view would lie over it, and this one need not turn behind it. */
  const hold = (product: LiveProduct | null) => {
    if (product && fullscreen) toggleFullscreen();
    viewerRef.current?.setAutoRotate(autoRotate && !product);
    setInHand(product);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let made: ProductViewer | undefined;
    let offModel3d: (() => void) | undefined;
    try {
      made = new ProductViewer(canvas, { animate: motionWelcome() });
      // Before `setModel`: it says "loading" at once, inside the call.
      const shown = made;
      offModel3d = made.on("model3d", ({ status }) => {
        reportModel3d(status);
        if (status !== "loading") onModel(shown, status === "failed");
      });
      made.setModel(template, surfaces, model3d);
    } catch {
      offModel3d?.();
      made?.dispose();
      giveUp();
      return;
    }
    const viewer = made;
    const offLost = viewer.on("contextlost", () => giveUp());
    // A render that throws (out of GPU memory, a driver fault) would leave a blank model: give up too.
    const offError = viewer.on("error", () => giveUp());
    const offZoom = viewer.on("zoom", setRoom);
    // The lid comes with the `.glb`, which is never in before this.
    const offLid = viewer.on("lid", setLid);
    // Textures painted before this viewer existed (a remount) are handed over now.
    for (const [code, texture] of textures) viewer.setSurfaceTexture(code, texture);
    present(viewer);
    studioViewerRef.current = viewer; // the preview export screenshots it, the preflight panel turns it
    faceFrames(viewer);
    // Once the view stands where it opens: the picture draws a frame, and a move after that would be seen.
    if (!model3d) onModel(viewer, false);
    const offSurface = editor.store.subscribe((state, prev) => {
      if (state.activeSurface !== prev.activeSurface) viewer.focusSurface(state.activeSurface);
      if (state.document.print !== prev.document.print || state.frameSide !== prev.frameSide)
        faceFrames(viewer);
    });
    return () => {
      offSurface();
      offModel3d?.();
      offLost();
      offError();
      offZoom();
      offLid();
      present(null);
      if (studioViewerRef.current === viewer) studioViewerRef.current = null;
      viewer.dispose();
    };
  }, [editor, template, model3d, reportModel3d, surfaces, textures, studioViewerRef]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewerCanvas canvasRef={canvasRef} viewer={viewer} placing={!fullscreen}>
        <Model3dStatusLine message={modelStatus.message} />
      </ViewerCanvas>
      <ViewerHint>
        {readOnly || fullscreen ? "Kéo để xoay" : "Kéo để xoay, bấm để thêm chữ, ảnh"}
      </ViewerHint>
      <ViewerControls
        room={room}
        onZoom={(factor) => viewerRef.current?.zoomBy(factor)}
        onHome={() => viewerRef.current?.resetView()}
        lid={lid}
        onLid={(open) => viewerRef.current?.setLid(open)}
        onUnfold={onUnfold}
        onHold={InHand && (() => hold(lend(textures, viewerRef.current?.turned ?? 0)))}
        autoRotate={autoRotate}
        onAutoRotate={(on) => {
          setAutoRotate(on);
          viewerRef.current?.setAutoRotate(on);
        }}
        fullscreen={fullscreen}
        onFullscreen={toggleFullscreen}
        onHide={onHide}
      />
      {InHand && inHand ? <InHand product={inHand} onClose={() => hold(null)} /> : null}
    </div>
  );
}
