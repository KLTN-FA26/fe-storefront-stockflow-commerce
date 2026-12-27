import type {
  DesignElement,
  DesignLibrary,
  Hex,
  ImageElement,
  SurfaceContent,
  TextElement,
} from "../document/schema";
import { drawnAssetId } from "../document/one-ink";
import { elementMatrix, isWrapped, type ElementSizer } from "../geometry/element";
import { outlineRadii, polarWarp } from "../geometry/polar-warp";
import type { PathCmd } from "../geometry/types";
import type { PrintSurface } from "../surfaces/types";
import { arcGlyphs } from "./arc-text";
import type { FontRegistry, TextMeasurer } from "./fonts";
import type { ComposeTarget, DrawOp, ImageOp, TextOp } from "./ops";
import { shapeOp } from "./shape";
import { layoutText } from "./text-layout";
import { patternOp } from "./tile";
import type { FrameGuides } from "../surfaces/print-frames";

export type ComposeInput = {
  surface: PrintSurface;
  content: SurfaceContent;
  /** The document's library drawings (`{}` when it has none). */
  library: DesignLibrary;
  target: ComposeTarget;
  sizer: ElementSizer;
  fonts: FontRegistry;
  measure: TextMeasurer;
  /** SF-7: the chosen print option's frames on this surface, drawn on the editor only. */
  frames?: FrameGuides | null;
  /**
   * What the print choice prints on this surface (`printedClip`), applied to the views of the finished product
   * (`texture`, `preview`) only; null or absent: the print area.
   */
  printed?: PathCmd[] | null;
  /**
   * The print file's part of the print area where the print leaves a gap round the cup (`gapClip`), in place of the
   * area's own outline: one clip either way, as the file's layers go by the place of each op (`printLayerNames`).
   */
  gap?: PathCmd[] | null;
  /**
   * SF-05: the colour of the stock the `.glb` gives this print area, laid under the editor's content only (white
   * artwork on kraft is seen); the print file, the 3D texture and the previews never take it.
   */
  paper?: Hex | null;
  /**
   * The product's picture lies under the editor's canvas (`cupBehind`): `printed` is what the print choice prints
   * (the frames, or the whole print area), the background stops there and what reaches past it fades. The picture
   * shows the product's outline, so that line goes, and `areaLine` says whether the print area's stays.
   */
  behind?: { printed: PathCmd[]; areaLine: boolean } | null;
};

function imageOp(el: ImageElement, { surface, sizer }: ComposeInput): ImageOp {
  return {
    op: "image",
    matrix: elementMatrix(el, surface),
    box: sizer(el),
    assetId: drawnAssetId(el),
    opacity: el.opacity,
  };
}

function textOp(el: TextElement, { surface, fonts, measure }: ComposeInput): TextOp {
  return {
    op: "text",
    matrix: elementMatrix(el, surface),
    layout: layoutText(el, fonts, measure),
    color: el.color,
    ...(el.outline ? { outline: el.outline } : {}),
    opacity: el.opacity,
  };
}

/** The rigid text op, or where it wraps the cup its glyphs along the arc (`arcText.source` is the rigid op). */
function wrappedOrRigidText(el: TextElement, input: ComposeInput): DrawOp {
  const source = textOp(el, input);
  if (!isWrapped(el, input.surface)) return source;
  const { surface, fonts, measure } = input;
  return { op: "arcText", source, glyphs: arcGlyphs(el, source.layout, surface, fonts, measure) };
}

/** The rigid image op, or where it wraps the cup its exact polar warp over the same box. */
function wrappedOrRigidImage(el: ImageElement, input: ComposeInput): DrawOp {
  const source = imageOp(el, input);
  const warp = polarWarp(el, input.surface, source.box);
  if (warp === undefined) return source;
  const sheetRadiiMm = outlineRadii(input.surface.productOutline(), warp.apex);
  return { op: "warpedImage", id: el.id, source, warp, sheetRadiiMm };
}

function drawElement(el: DesignElement, input: ComposeInput): DrawOp {
  switch (el.type) {
    case "image":
      return wrappedOrRigidImage(el, input);
    case "text":
      return wrappedOrRigidText(el, input);
    case "shape":
      return shapeOp(el, input);
    case "drawing":
      return {
        op: "drawing",
        id: el.id,
        matrix: elementMatrix(el, input.surface),
        box: input.sizer(el),
        strokes: el.strokes,
        opacity: el.opacity,
      };
  }
}

function backgroundOps({ content, surface, library }: ComposeInput): DrawOp[] {
  const { background } = content;
  switch (background.kind) {
    case "none":
      return [];
    case "color":
      return [{ op: "fill", path: surface.productOutline(), color: background.color }];
    case "pattern":
      return [patternOp(background, surface, library)];
  }
}

/**
 * Turns one surface's content into draw ops in flat mm: clip, paint the background, then each
 * visible element in array (z) order (`warpedImage`, or `arcText`, where it wraps the cup), and
 * finally the editor's two lines outside the clip. The editor clips to the product's outline (what
 * reaches past the print area stays visible under the veil); the design file to the print area; the
 * views of the finished product (3D texture, previews) to what the print choice prints there too
 * (`printed`: a cup's frames on one or two sides, nothing on a face left out). Pure: no canvas, no DOM.
 */
export function compose(input: ComposeInput): DrawOp[] {
  // No stock tint (product owner, 2026-12-20): like the large print shops, the studio does not simulate how ink reads
  // on a stock; the material's note says it in words beside the colour disclaimer.
  const { surface, content, target } = input;
  const behind = target === "editor" ? (input.behind ?? null) : null;
  const area = target === "print" ? (input.gap ?? surface.outline()) : surface.outline();
  const clip = target === "editor" ? surface.productOutline() : area;

  const ops: DrawOp[] = [
    { op: "save" },
    { op: "clip", path: clip },
    ...(input.printed && (target === "texture" || target === "preview")
      ? [{ op: "clip" as const, path: input.printed }]
      : []),
    ...(input.paper && target === "editor"
      ? [{ op: "fill" as const, path: surface.productOutline(), color: input.paper }]
      : []),
    ...(behind
      ? [
          { op: "save" as const },
          { op: "clip" as const, path: behind.printed },
          ...backgroundOps(input),
          { op: "restore" as const },
        ]
      : backgroundOps(input)),
    ...content.elements.filter((el) => !el.hidden).map((el) => drawElement(el, input)),
  ];
  ops.push({ op: "restore" });
  if (target === "editor") {
    ops.push(
      behind
        ? {
            op: "guides",
            guides: behind.areaLine ? surface.guides().filter((g) => g.kind === "area") : [],
            shadeOutside: behind.printed,
            fade: true,
          }
        : { op: "guides", guides: surface.guides(), shadeOutside: surface.outline() },
    );
    if (input.frames) ops.push({ op: "frames", frames: input.frames, outline: surface.outline() });
  }
  return ops;
}
