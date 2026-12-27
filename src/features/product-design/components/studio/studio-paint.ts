import {
  compose,
  madeHere,
  relativeLuminance,
  renderSurface,
  type ChromeColors,
  type ComposeTarget,
  type DesignDocument,
  type Hex,
  type RectMm,
  type PrintAreaCode,
  type RenderEnv,
  type SurfaceContent,
} from "../../engine";
import { oneInkPictures } from "./one-ink-pictures";
import type { StudioServices } from "./studio-context";
import {
  frameGuides,
  gapClip,
  printedClip,
  printFrames,
  type PrintFrames,
} from "../../engine/surfaces/print-frames";
import type { PrintSurface } from "../../engine/surfaces/types";
import type { ComposeInput } from "../../engine/render/compose";
import { optionOf } from "../../print-option-schema";

type PaintServices = Pick<
  StudioServices,
  | "editor"
  | "template"
  | "surfaces"
  | "sizer"
  | "fonts"
  | "measure"
  | "images"
  | "layerCache"
  | "livePreview"
> & {
  /** SF-7: the print options, for the frames of the document's print choice (absent: no frames drawn). */
  printConfig?: Pick<StudioServices["printConfig"], "printOptions">;
};

const NO_CONTENT: SurfaceContent = { background: { kind: "none" }, elements: [] };

/**
 * Theme token behind each overlay colour, and the opacity of the veil outside the trim (it fades
 * the bleed into the stage instead of hiding it). A canvas cannot read CSS custom properties.
 */
const CHROME_TOKENS: Record<keyof ChromeColors, { token: string; alpha?: number }> = {
  product: { token: "--ink-tertiary" },
  area: { token: "--danger" },
  shade: { token: "--bg-subtle", alpha: 0.72 },
  placeholder: { token: "--bg-muted" },
};

/** `#rgb` / `#rrggbb` with an opacity, as `rgba()`; any other colour string is returned as is. */
function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (hex === undefined) return color;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** The overlay colours from the current theme; empty strings where nothing is styled (a test DOM). */
export function readChromeColors(): ChromeColors {
  const style = typeof document === "undefined" ? null : getComputedStyle(document.documentElement);
  const read = ({ token, alpha }: { token: string; alpha?: number }) => {
    const value = style?.getPropertyValue(token).trim() ?? "";
    return alpha === undefined || value === "" ? value : withAlpha(value, alpha);
  };
  return {
    product: read(CHROME_TOKENS.product),
    area: read(CHROME_TOKENS.area),
    shade: read(CHROME_TOKENS.shade),
    placeholder: read(CHROME_TOKENS.placeholder),
  };
}

/**
 * Ink for a page of paper (the design brief, the blank template): the darker of the theme's primary and inverse ink
 * tokens, as in the dark theme the primary ink is the light one. Empty where nothing is styled; a canvas then keeps
 * black.
 */
export function paperInk(): string {
  const style = getComputedStyle(document.documentElement);
  const inks = ["--ink-primary", "--ink-inverse"]
    .map((token) => style.getPropertyValue(token).trim())
    .filter((value): value is Hex => /^#[0-9a-f]{6}$/i.test(value));
  return inks.toSorted((a, b) => relativeLuminance(a) - relativeLuminance(b))[0] ?? "";
}

function newCanvas(widthPx: number, heightPx: number) {
  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("The browser gave no 2D context for an offscreen layer");
  return { canvas, ctx };
}

/** An offscreen canvas layer for the executor (`RenderEnv.createLayer`). */
export function createLayer(
  widthPx: number,
  heightPx: number,
): ReturnType<RenderEnv["createLayer"]> {
  const { canvas, ctx } = newCanvas(widthPx, heightPx);
  return { source: canvas, ctx };
}

/** The one composite canvas the studio's paints share (`RenderEnv.scratchLayer`). */
let scratch: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;

/**
 * `RenderEnv.scratchLayer` for the paints that run every frame (editor, textures): one canvas that
 * grows to the largest composite asked for, so a translucent wrapped text does not allocate a
 * canvas per paint. It keeps the `RenderEnv.scratchLayer` contract: each time it is handed back
 * cleared over the part asked for, with an identity transform, full alpha and `source-over` (a
 * resize resets all of it). A paint is synchronous, so two composites never use it at once; the
 * executor draws one out before asking for the next.
 */
export function scratchLayer(
  widthPx: number,
  heightPx: number,
): ReturnType<RenderEnv["createLayer"]> {
  if (scratch === null) {
    scratch = newCanvas(widthPx, heightPx);
    return { source: scratch.canvas, ctx: scratch.ctx };
  }
  const { canvas, ctx } = scratch;
  if (canvas.width < widthPx || canvas.height < heightPx) {
    // Resizing clears the bitmap and resets the context.
    canvas.width = Math.max(canvas.width, widthPx);
    canvas.height = Math.max(canvas.height, heightPx);
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, widthPx, heightPx);
  }
  return { source: canvas, ctx };
}

/**
 * Lets the shared composite go when the studio closes (N2): it lives at module level and holds the
 * largest composite the studio drew, so without this its bitmap outlives the studio.
 */
export function releaseScratchLayer(): void {
  if (scratch === null) return;
  scratch.canvas.width = 0;
  scratch.canvas.height = 0;
  scratch = null;
}

/** Fills what the artwork left transparent with `color` (painted behind it, over the whole canvas). */
function paintUnderlay(canvas: HTMLCanvasElement, color: string) {
  const ctx = canvas.getContext("2d");
  if (ctx === null) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

/** How `paintSurface` paints, besides the surface and its resolution. */
export type PaintOptions = {
  /** Painted behind the artwork over the whole canvas (an opaque stock's texture). */
  underlay?: string | null;
  /** Mid-gesture: the most pixels each wrapped image's remap may have (`RenderEnv.warpBudgetPx`). */
  warpBudgetPx?: number | undefined;
  /**
   * `false` mid-zoom: nothing rasterised at this resolution is kept, as the next frame needs another
   * (`RenderEnv.transientResolution`; a wrapped image's source still is, by its size in px).
   */
  keepLayers?: boolean;
  /** SF-05: the stock's colour from the `.glb`, under the editor's content (`ComposeInput.paper`). */
  paper?: Hex | null;
  /** The part of the surface painted (the editor's view of one frame, `frameView`); absent: the whole surface. */
  view?: RectMm | null;
  /** The cup's picture lies under the editor's canvas (`ComposeInput.behind`). */
  behind?: ComposeInput["behind"];
};

/**
 * SF-7: the frames of the document's print choice on `surface` (BE `PrintFrames`), while the template still offers
 * that choice; none on a v1 document. The editor draws them as guides; the views of the finished product (3D texture,
 * previews) are clipped to what they print (`printedClip`); the print file only leaves the gap round a cup bare
 * (`gapClip`) and is checked for the rest. `print` is the choice of another document than the editor's.
 */
export function choiceFrames(
  services: Pick<PaintServices, "editor" | "printConfig" | "template">,
  surface: PrintSurface,
  print: DesignDocument["print"] | null = services.editor.store.getState().document.print,
): PrintFrames | null {
  const option = optionOf(
    services.printConfig?.printOptions ?? [],
    print ? { methodCode: print.methodCode, layout: print.layout } : null,
  );
  if (!option) return null;
  return printFrames(option, surface, services.template.model.kind);
}

/**
 * Composes one surface of the editor's current document (or the live preview's, while a stroke is
 * being drawn) for `target` and paints it onto `canvas` at `pxPerMm` (proxy images; not decoded
 * yet = placeholder), as `options` say. No-op without a 2D context.
 */
export function paintSurface(
  canvas: HTMLCanvasElement,
  services: PaintServices,
  code: PrintAreaCode,
  target: ComposeTarget,
  pxPerMm: number,
  {
    underlay = null,
    warpBudgetPx,
    keepLayers = true,
    paper = null,
    view = null,
    behind = null,
  }: PaintOptions = {},
): void {
  const surface = services.surfaces.byCode[code];
  if (surface === undefined || !(pxPerMm > 0)) return;
  const frames = choiceFrames(services, surface);
  const shown = services.livePreview.document ?? services.editor.store.getState().document;
  const ops = compose({
    frames: target === "editor" && frames ? frameGuides(surface, frames) : null,
    printed: target !== "editor" && frames ? printedClip(surface, frames) : null,
    gap: frames ? gapClip(surface, frames) : null,
    paper,
    behind,
    surface,
    content: shown.surfaces[code] ?? NO_CONTENT,
    library: shown.library ?? {},
    target,
    sizer: services.sizer,
    fonts: services.fonts,
    measure: services.measure,
  });
  const env: RenderEnv = {
    pxPerMm,
    chrome: readChromeColors(),
    image: (id) =>
      madeHere(id) ? oneInkPictures(services.images).get(id) : services.images.get(id, "proxy"),
    createLayer,
    scratchLayer,
    layerCache: services.layerCache,
    ...(keepLayers ? {} : { transientResolution: true }),
    ...(warpBudgetPx === undefined ? {} : { warpBudgetPx }),
  };
  renderSurface(canvas, ops, env, view ?? surface.flatBounds);
  if (underlay !== null) paintUnderlay(canvas, underlay);
}
