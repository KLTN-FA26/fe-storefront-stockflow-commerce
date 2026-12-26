"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";

import { hitTest, ProductViewer } from "../../engine";
import { homeAround } from "./home-around";
import { Model3dStatusLine, useModel3dStatus } from "./model3d-status";
import { PreviewCardHeader, type PreviewCardControls } from "./preview-card";
import { useProductPicture } from "./product-picture";
import { useStudio } from "./studio-context";
import { useSurfaceRenderer } from "./use-surface-renderer";
import { ViewerTitle, ViewerToolbar } from "./viewer-toolbar";

/** A pointer that moved further than this between press and release was orbiting, not clicking. */
const CLICK_SLOP_PX = 5;

/**
 * Hosts the three.js `ProductViewer`: textures from `useSurfaceRenderer`, the camera turned to the
 * active surface, a click on the model selects the element under it, and the title bar with the
 * view toolbar (the corner card's own bar when it is the card: nothing lies over the model).
 * `onUnavailable` hands over to the flat preview (the model cannot be built, the context is lost,
 * a render fails).
 * "Toàn màn hình" shows `fullscreenTarget`, the whole preview panel, so the colour disclaimer
 * (source: `.claude/rules/mode-b-storefront.md`, Module 12) stays on screen with the model.
 */
export function Viewer3D({
  onUnavailable,
  fullscreenTarget,
  card,
}: {
  onUnavailable: () => void;
  fullscreenTarget: RefObject<HTMLElement | null>;
  /** Present while the view is the corner card. */
  card?: PreviewCardControls | null | undefined;
}) {
  const {
    editor,
    surfaces,
    template,
    sizer,
    printConfig,
    viewerRef: studioViewerRef,
  } = useStudio();
  const model3d = printConfig.model3d;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<ProductViewer | null>(null);
  const pressedAt = useRef<{ x: number; y: number } | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const { message: modelMessage, report: reportModel3d } = useModel3dStatus(editor, model3d);
  const picture = useProductPicture();
  const giveUp = useEffectEvent(() => {
    picture.onNoViewer();
    onUnavailable();
  });
  const onModel = useEffectEvent((viewer: ProductViewer, failed: boolean) =>
    failed ? picture.onModelFailed(viewer) : picture.onModel(viewer),
  );

  const textures = useSurfaceRenderer({
    surfaces,
    editor,
    onTexture: (code, canvas) => viewerRef.current?.setSurfaceTexture(code, canvas),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let viewer: ProductViewer | undefined;
    let offModel3d: (() => void) | undefined;
    try {
      viewer = new ProductViewer(canvas);
      // Before `setModel`: it says "loading" at once, inside the call.
      const shown = viewer;
      offModel3d = viewer.on("model3d", ({ status }) => {
        reportModel3d(status);
        if (status !== "loading") onModel(shown, status === "failed");
      });
      viewer.setModel(template, surfaces, model3d);
      if (!model3d) onModel(viewer, false);
    } catch {
      offModel3d?.();
      viewer?.dispose();
      giveUp();
      return;
    }
    const offLost = viewer.on("contextlost", () => giveUp());
    // A render that throws (out of GPU memory, a driver fault) would leave a blank model: give up too.
    const offError = viewer.on("error", () => giveUp());
    // Textures painted before this viewer existed (a remount) are handed over now.
    for (const [code, texture] of textures) viewer.setSurfaceTexture(code, texture);
    viewerRef.current = viewer;
    studioViewerRef.current = viewer; // the preview export screenshots it, the preflight panel turns it
    const services = { editor, printConfig, template, surfaces };
    viewer.setHomeAround(homeAround(services));
    const offSurface = editor.store.subscribe((state, prev) => {
      if (state.activeSurface !== prev.activeSurface) viewer.focusSurface(state.activeSurface);
      // Another print choice (one side ↔ two sides) moves the frames: the home view follows them.
      if (state.document.print !== prev.document.print) viewer.setHomeAround(homeAround(services));
    });
    return () => {
      offSurface();
      offModel3d?.();
      offLost();
      offError();
      viewerRef.current = null;
      if (studioViewerRef.current === viewer) studioViewerRef.current = null;
      viewer.dispose();
    };
  }, [editor, template, model3d, reportModel3d, surfaces, textures, studioViewerRef, printConfig]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === fullscreenTarget.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [fullscreenTarget]);

  const toggleFullscreen = () => {
    // A refused request (no permission, an iframe) leaves the view as it is: nothing to report.
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void fullscreenTarget.current?.requestFullscreen().catch(() => undefined);
  };

  const onPointerDown = (event: PointerEvent) => {
    pressedAt.current = { x: event.clientX, y: event.clientY };
  };
  const onClick = (event: MouseEvent) => {
    const start = pressedAt.current;
    pressedAt.current = null;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP_PX) {
      return;
    }
    const hit = viewerRef.current?.pick(event.clientX, event.clientY);
    const surface = hit ? surfaces.byCode[hit.surfaceCode] : undefined;
    if (!hit || !surface) return;
    const content = editor.store.getState().document.surfaces[hit.surfaceCode];
    const point = surface.toFlat(hit.u, hit.v);
    editor.setActiveSurface(hit.surfaceCode);
    editor.select(content ? hitTest(content, surface, sizer, point) : null);
  };

  const toolbar = (
    <ViewerToolbar
      autoRotate={autoRotate}
      onAutoRotate={(on) => {
        setAutoRotate(on);
        viewerRef.current?.setAutoRotate(on);
      }}
      onResetView={() => viewerRef.current?.resetView()}
      fullscreen={fullscreen}
      onFullscreen={toggleFullscreen}
      compact={!!card}
    />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {card ? (
        <PreviewCardHeader kind="3D" {...card}>
          {toolbar}
        </PreviewCardHeader>
      ) : (
        <ViewerTitle>{toolbar}</ViewerTitle>
      )}
      <div className="relative min-h-0 flex-1">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Mô hình 3D của sản phẩm: kéo để xoay, bấm vào hình để chọn"
          className="absolute inset-0 block size-full touch-none"
          onPointerDown={onPointerDown}
          onClick={onClick}
        />
        <Model3dStatusLine message={modelMessage} />
      </div>
    </div>
  );
}
