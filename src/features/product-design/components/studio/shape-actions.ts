import {
  addElement,
  BARE,
  BASE_SHAPES,
  colourBehind,
  freeColour,
  inksOfElement,
  isWhiteStock,
  MAX_ELEMENTS_PER_SURFACE,
  newShapeElement,
  paintedBox,
  releaseInks,
  updateElement,
  type BaseShape,
  type EditorController,
  type Hex,
  type ShapeElement,
} from "../../engine";
import { ONE_INK_LABELS } from "../../ink-labels";
import { optionOf } from "../../print-option-schema";
import { isTooLarge, withDrawing } from "./add-drawing";
import { colourContext } from "./background-actions";
import { SCALE_RANGE } from "./element-actions";
import { bendOnSurface } from "./image-actions";
import { frameOf, largestScaleInSafe, openFrameBox, pullIntoSafe, wantedPoint } from "./safe-fit";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import type { StudioServices } from "./studio-context";
import type { ArtworkChoice } from "./use-artwork-library";

/** What of the open print frame's width a new shape takes, its ratio kept. */
const NEW_SHAPE_WIDTH_SHARE = 1 / 3;

type Services = Pick<
  StudioServices,
  "editor" | "surfaces" | "template" | "printConfig" | "announce"
>;

/**
 * Adds the picked library drawing to the open print frame: centred, or where the customer pointed (`wantedPoint`), a
 * third of it wide and smaller where its height
 * or a base under it needs it, bent along a cup's body, selected, as one undo step; the design keeps its own copy of the outlines.
 * `"full"`: the face holds the most it may (or cannot be edited); `"too-large"`: the design could not be stored with it.
 */
export function placeShape(
  services: Services,
  { item, colors }: ArtworkChoice,
): "ok" | "full" | "too-large" {
  const { editor, surfaces, announce } = services;
  const { activeSurface: code, readOnly, document } = editor.store.getState();
  const surface = surfaces.byCode[code];
  if (!surface || readOnly) return "full";
  if ((document.surfaces[code]?.elements.length ?? 0) >= MAX_ELEMENTS_PER_SURFACE) return "full";

  const point = wantedPoint(editor);
  const frame = openFrameBox(services, surface, point);
  const sized = newShapeElement({
    id: editor.newId(),
    drawingKey: item.key,
    drawing: item,
    colors,
    widthMm: NEW_SHAPE_WIDTH_SHARE * frame.width,
    placement: { u: frame.u, v: frame.v, rotationDeg: 0, scale: 1 },
    ...bendOnSurface(surface),
  });
  // Small enough for any base: ticking "Miếng lót" on a shape just added must not push it out of the print area.
  const shrink = BASE_SHAPES.reduce((most, shape) => {
    const based: ShapeElement = { ...sized, base: { shape, color: "#FFFFFF" } };
    const box = paintedBox(based, () => frameOf(sized));
    return largestScaleInSafe(based, box, surface, SCALE_RANGE.min, most, frame);
  }, 1);
  const fitted: ShapeElement = {
    ...sized,
    widthMm: sized.widthMm * shrink,
    heightMm: sized.heightMm * shrink,
  };
  const element: ShapeElement = point
    ? { ...fitted, placement: pullIntoSafe(fitted, frameOf(fitted), surface, point, frame) }
    : fitted;
  const next = addElement(withDrawing(document, item), code, element);
  if (isTooLarge(next)) return "too-large";
  editor.apply(() => next);
  editor.select(element.id);
  editor.setTool("select");
  announce(STUDIO_ANNOUNCEMENTS.shapeAdded);
  return "ok";
}

/** Changes shape `id` of the open face and lets go the inks only its old colours used, in one undo step. */
function changeShape(
  editor: EditorController,
  id: string,
  change: (shape: ShapeElement) => Partial<ShapeElement>,
) {
  const { activeSurface: code } = editor.store.getState();
  editor.apply((doc) => {
    const shape = doc.surfaces[code]?.elements.find((el) => el.id === id);
    if (shape?.type !== "shape" || shape.locked) return doc;
    return releaseInks(updateElement(doc, code, id, change(shape)), inksOfElement(shape));
  });
}

export const setShapeColour = (editor: EditorController, id: string, slot: number, color: Hex) =>
  changeShape(editor, id, ({ colors }) => ({
    colors: colors.map((old, i) => (i === slot ? color : old)),
  }));

/** Puts `base` under the shape, or takes it away (`undefined`). */
export const setShapeBase = (
  editor: EditorController,
  id: string,
  base: { shape: BaseShape; color: Hex } | undefined,
) => changeShape(editor, id, () => ({ base }));

/**
 * The colour a base would start with under `shape`, or why there can be none. In a design in one ink it is the ink, or
 * bare on it; the drawing then shows the other way round (`shownInInk`).
 */
export function baseChoice(
  services: Pick<StudioServices, "editor" | "template" | "printConfig">,
  shape: Pick<ShapeElement, "id" | "colors">,
): { color: Hex } | { reason: string } {
  const { document, activeSurface } = services.editor.store.getState();
  const ink = document.oneInk?.color;
  if (ink) {
    if (!isWhiteStock(services.template)) return { reason: ONE_INK_LABELS.noBase };
    return { color: colourBehind(document, activeSurface, shape.id) === ink ? BARE : ink };
  }
  const ctx = colourContext(services, "none");
  const color = freeColour(ctx, shape.colors);
  if (color) return { color };
  const { print } = ctx;
  const option = optionOf(
    services.printConfig.printOptions,
    print ? { methodCode: print.methodCode, layout: print.layout } : null,
  );
  return {
    reason: option
      ? `Hết chỗ cho một màu nữa: ${option.methodName.replace(/^In /, "in ")} tối đa ${option.maxColours} màu.`
      : "Hết chỗ cho một màu nữa.",
  };
}
