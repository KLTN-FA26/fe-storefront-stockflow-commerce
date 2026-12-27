import {
  addElements,
  groupElement,
  placeOffset,
  type PrintSurface,
  type RectMm,
  type SurfacePoint,
  type TextElement,
} from "../../engine";
import { optionOf } from "../../print-option-schema";
import { layTemplate, type TemplateText } from "../../samples/template-texts";
import type { TextTemplate } from "../../schemas-text-template";
import { isTooLarge } from "./add-drawing";
import { SCALE_RANGE } from "./element-actions";
import { bendOnSurface } from "./image-actions";
import {
  largestScaleInSafe,
  openFrameBox,
  pullIntoSafe,
  wantedPoint,
  type FitBox,
} from "./safe-fit";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import type { StudioServices } from "./studio-context";
import { MAX_TEXT_SIZE_PT, MIN_TEXT_SIZE_PT, TEXT_LIMITS } from "./text-actions";
import type { LibraryChoice } from "./use-library-offer";

/** What of the open print frame a new template takes: about half its width, and never most of its height. */
const NEW_SHARE = { width: 0.5, height: 0.8 } as const;
/** How much of the frame it may take where its smallest text needs it larger to be printed. */
const MOST_SHARE = 0.9;

type Services = Pick<
  StudioServices,
  "editor" | "surfaces" | "sizer" | "template" | "printConfig" | "announce"
>;

/** The smallest text and line the chosen print method prints; the studio's own limits where it does not say. */
function printLimits({ editor, printConfig }: Pick<Services, "editor" | "printConfig">) {
  const { print } = editor.store.getState().document;
  const option = optionOf(printConfig.printOptions, print);
  return {
    textPt: Math.max(MIN_TEXT_SIZE_PT, option?.minTextPt ?? 0),
    lineMm: Math.max(TEXT_LIMITS.outlineMm.min, option?.minLineMm ?? 0),
  };
}

/** How many times its own size a template is placed at in `frame`, before it is looked at on the surface itself. */
function startFactor(
  { parts }: TextTemplate,
  box: RectMm,
  frame: FitBox,
  { textPt, lineMm }: ReturnType<typeof printLimits>,
): number {
  const share = (width: number, height: number) =>
    Math.min((width * frame.width) / box.width, (height * frame.height) / box.height);
  const printable = Math.max(
    ...parts.map(({ sizePt, outline }) =>
      Math.max(textPt / sizePt, outline ? lineMm / outline.widthMm : 0),
    ),
  );
  return Math.min(
    Math.max(share(NEW_SHARE.width, NEW_SHARE.height), printable),
    share(MOST_SHARE, MOST_SHARE),
    MAX_TEXT_SIZE_PT / Math.max(...parts.map(({ sizePt }) => sizePt)),
  );
}

/** The texts as elements of the surface, the middle of their box on `centre`. */
function placedTexts(
  { texts, box }: { texts: readonly TemplateText[]; box: RectMm },
  centre: SurfacePoint,
  surface: PrintSurface,
  groupId: string,
): TextElement[] {
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  return texts.map(({ text, at }) => ({
    ...text,
    ...bendOnSurface(surface),
    ...(texts.length > 1 ? { groupId } : {}),
    placement: {
      ...text.placement,
      ...placeOffset(surface, centre, { x: at.x - middle.x, y: at.y - middle.y }),
    },
  }));
}

/**
 * Adds a text template to the open print frame (docs 12 §4.13): each of its parts a text of its own, in one group,
 * centred, or where the customer pointed (`wantedPoint`), about half the frame wide, larger where its smallest text
 * needs it and smaller where the frame is narrower than that; bent along a cup's body, selected as a group, as one
 * undo step. From then on the design owns the texts. `"full"`: the face has no room for every part (or cannot be
 * edited); `"too-large"`: the design could not be stored.
 */
export function placeTextTemplate(
  services: Services,
  { item, colors }: LibraryChoice<TextTemplate>,
): "ok" | "full" | "too-large" {
  const { editor, surfaces, sizer, announce } = services;
  const { activeSurface: code, readOnly, document } = editor.store.getState();
  const surface = surfaces.byCode[code];
  if (!surface || readOnly) return "full";

  const point = wantedPoint(editor);
  const frame = openFrameBox(services, surface, point);
  const groupId = editor.newId();
  const at = (factor: number, centre: SurfacePoint = frame) =>
    placedTexts(layTemplate(item, colors, factor, sizer, editor.newId), centre, surface, groupId);
  const own = layTemplate(item, colors, 1, sizer, () => "");
  if (own.texts.length === 0) return "full";
  const factor = startFactor(item, own.box, frame, printLimits(services));
  const box = groupElement(at(factor), surface, sizer);
  const shrink = largestScaleInSafe(box, sizer(box), surface, SCALE_RANGE.min, 1, frame);
  const centred = at(factor * shrink);
  const group = groupElement(centred, surface, sizer);
  const elements = point
    ? at(factor * shrink, pullIntoSafe(group, sizer(group), surface, point, frame))
    : centred;

  const next = addElements(document, code, elements);
  if (next === document) return "full";
  if (isTooLarge(next)) return "too-large";
  editor.apply(() => next);
  editor.select(elements[0]?.id ?? null, { group: true });
  editor.setTool("select");
  announce(STUDIO_ANNOUNCEMENTS.textAdded);
  return "ok";
}
