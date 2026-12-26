import {
  addElement,
  clampPlacement,
  inksOfElement,
  MAX_ELEMENTS_PER_SURFACE,
  mmToPx,
  originalAssetId,
  placedDpi,
  releaseInks,
  updateElement,
  type EditorController,
  type ImageElement,
  type PrintAreaCode,
  type PrintSurface,
} from "../../engine";
import { LOGO_LAYER } from "../../samples/pieces";
import type { DesignAsset } from "../../types";
import { SCALE_RANGE } from "./element-actions";
import {
  frameOf,
  largestScaleInSafe,
  openFrameBox,
  pullIntoSafe,
  safeBox,
  wantedPoint,
  type SafeBox,
} from "./safe-fit";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import type { StudioServices } from "./studio-context";

/** What of the safe width a new image takes: room left around a logo to move and resize it. */
const NEW_IMAGE_SAFE_WIDTH_SHARE = 0.6;
/** One of few pixels is placed smaller, but not under this share of that: the check then says what is wrong with it. */
const LEAST_OF_NEW_SIZE = 0.25;
/** A hair over what the check asks for. */
const SHARP_ENOUGH = 1.01;
/** Print resolution an SVG logo is rasterised for, and the least width it is drawn at. */
const SVG_PRINT_DPI = 300;
export const SVG_MIN_RASTER_WIDTH_PX = 2000;

/**
 * A new text or image on the cup bends along its body ("Uốn theo thân ly"): drawn straight on the
 * fan-shaped dieline it would come out curved once the dieline is rolled into a cup. A flat face
 * keeps it rigid. The customer can still switch the bend off to turn the element freely. Drawn as a
 * RECT_MEDIAN rect the wall is straight and so is the element: the BE measures it on that rect too.
 */
export const bendOnSurface = (surface: PrintSurface): { wrap?: true } =>
  surface.kind === "sector" ? { wrap: true } : {};

/** The width an SVG logo is drawn at for the surface: 300 DPI over 60 % of its safe width, ≥ 2000 px. */
export function svgRasterWidthPx(surface: PrintSurface): number {
  const printMm = NEW_IMAGE_SAFE_WIDTH_SHARE * safeBox(surface).width;
  return Math.max(SVG_MIN_RASTER_WIDTH_PX, Math.ceil(mmToPx(printMm, SVG_PRINT_DPI)));
}

/** What an image element keeps of the stored file it shows. */
export type PlacedFile = Pick<DesignAsset, "assetId" | "originalName" | "widthPx" | "heightPx">;

/** A new image's frame: 60 % of the safe width, its ratio kept, no taller than the safe height. */
function newImageSize(asset: DesignAsset, safe: SafeBox) {
  const ratio = asset.heightPx / asset.widthPx;
  const widthMm = Math.min(NEW_IMAGE_SAFE_WIDTH_SHARE * safe.width, safe.height / ratio);
  return { widthMm, heightMm: widthMm * ratio };
}

const resized = (el: ImageElement, by: number): ImageElement =>
  by === 1 ? el : { ...el, widthMm: el.widthMm * by, heightMm: el.heightMm * by };

/** What of its size `el` keeps to print as sharp as the check asks: a logo just added must not fail it at once. */
function sharpShare(el: ImageElement, surface: PrintSurface, minDpi: number): number {
  const share = placedDpi(el, surface) / (SHARP_ENOUGH * minDpi);
  return Math.min(1, Math.max(LEAST_OF_NEW_SIZE, share));
}

type Services = Pick<StudioServices, "editor" | "surfaces" | "template" | "announce"> &
  Partial<Pick<StudioServices, "printConfig">>;

/**
 * Adds the stored image to the active surface, centred on the open print frame (`openFrameBox`) and selected, as
 * one undo step, and hands the pointer back to the select tool (only it moves and resizes). `false` when nothing
 * was added: the design is read-only or the surface already holds the most it may. With `at` (a point of the
 * surface, `u` and `v`), or where the customer pointed (`wantedPoint`), it is centred there instead, pulled in as
 * far as its whole outline needs to stay inside the print area.
 */
export function placeImage(
  services: Services,
  asset: DesignAsset,
  dropped?: { u: number; v: number },
): boolean {
  const { editor, surfaces, template, announce } = services;
  const at = wantedPoint(editor, dropped);
  const { activeSurface: code, readOnly, document } = editor.store.getState();
  const surface = surfaces.byCode[code];
  if (!surface || readOnly) return false;
  if ((document.surfaces[code]?.elements.length ?? 0) >= MAX_ELEMENTS_PER_SURFACE) return false;

  const safe = openFrameBox(services, surface, at);
  const sized: ImageElement = {
    id: editor.newId(),
    type: "image",
    name: asset.originalName,
    hidden: false,
    locked: false,
    opacity: 1,
    placement: clampPlacement({ u: safe.u, v: safe.v, rotationDeg: 0, scale: 1 }, surface),
    assetId: asset.assetId,
    naturalWidthPx: asset.widthPx,
    naturalHeightPx: asset.heightPx,
    ...newImageSize(asset, safe),
    flipX: false,
    flipY: false,
    ...bendOnSurface(surface),
  };
  // Then shrunk, ratio and all, until its whole outline is inside the print area: a tall frame on
  // the cup would poke its top corners past the outer arc. The placement scale stays 1, so the DPI
  // reading is the frame's own.
  const inside = resized(
    sized,
    largestScaleInSafe(sized, frameOf(sized), surface, SCALE_RANGE.min, 1, safe),
  );
  const fitted = resized(inside, sharpShare(inside, surface, template.minDpi));
  const element: ImageElement = at
    ? {
        ...fitted,
        placement: pullIntoSafe(
          fitted,
          frameOf(fitted),
          surface,
          clampPlacement({ ...fitted.placement, ...at }, surface),
          safe,
        ),
      }
    : fitted;
  editor.apply((doc) => addElement(doc, code, element));
  editor.select(element.id);
  editor.setTool("select");
  announce(STUDIO_ANNOUNCEMENTS.imageAdded);
  return true;
}

/**
 * What changes when `asset` replaces the element's image: the file and its pixel size, and a size
 * with the new ratio that fills as much of the old frame as it can, so the image stays where it is. The old image's
 * tone and inks go with it: the new one is read afresh (`useImageInks`). In one ink it stays in one ink, its picture to
 * be made from the new file.
 */
export function replacementPatch(element: ImageElement, asset: PlacedFile): Partial<ImageElement> {
  const ratio = asset.heightPx / asset.widthPx;
  const widthMm = Math.min(element.widthMm, element.heightMm / ratio);
  const file = {
    assetId: asset.assetId,
    naturalWidthPx: asset.widthPx,
    naturalHeightPx: asset.heightPx,
  };
  return {
    // The logo of a sample stays the logo, whatever the new file is called.
    name: element.name === LOGO_LAYER ? LOGO_LAYER : asset.originalName,
    ...file,
    widthMm,
    heightMm: widthMm * ratio,
    tone: undefined,
    inks: undefined,
    ...(element.oneInk ? { oneInk: { ...element.oneInk, source: file, made: undefined } } : {}),
  };
}

/**
 * Puts `asset` in the place of the image `was` on the surface `code`, as one undo step; its old inks go with it. The
 * upload took a while, so the image is looked up again: `false`, and nothing done, when it is gone, locked, or another
 * one by now, or the design is read-only. `keep` overrides what the new file would change.
 */
export function replaceImage(
  editor: EditorController,
  code: PrintAreaCode,
  was: Pick<ImageElement, "id" | "assetId" | "oneInk">,
  asset: DesignAsset,
  keep?: (element: ImageElement) => Partial<ImageElement>,
): boolean {
  const { document, readOnly } = editor.store.getState();
  const element = document.surfaces[code]?.elements.find((el) => el.id === was.id);
  if (readOnly || element?.type !== "image") return false;
  if (element.locked || originalAssetId(element) !== originalAssetId(was)) return false;
  const patch = { ...replacementPatch(element, asset), ...keep?.(element) };
  editor.apply((doc) =>
    releaseInks(updateElement(doc, code, element.id, patch), inksOfElement(element)),
  );
  return true;
}
