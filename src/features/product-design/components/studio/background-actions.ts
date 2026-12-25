import {
  hasContinuousImage,
  inksOfBackground,
  isWhiteStock,
  normalizeInks,
  PATTERN_TILE_MM,
  releaseInks,
  setBackground,
  setBackgroundAll,
  usedColours,
  type Background,
  type ColourContext,
  type DesignDocument,
  type EditorController,
  type EditorState,
  type Hex,
  type PrintAreaCode,
} from "../../engine";
import { optionOf } from "../../print-option-schema";
import { isTooLarge, withDrawing } from "./add-drawing";
import type { StudioServices } from "./studio-context";
import type { ArtworkChoice } from "./use-artwork-library";

export type BackgroundKind = Background["kind"];

export const NO_BACKGROUND: Background = { kind: "none" };

/** What a new colour starts with: a neutral grey, print data. */
const DEFAULT_COLOUR: Hex = "#9CA3AF";

export const isBackgroundKind = (value: string): value is BackgroundKind =>
  value === "none" || value === "color" || value === "pattern";

/**
 * The background of `kind` that takes over from `current`: `current` itself when it already is of that kind. A pattern
 * is not among them: it comes from the library, by its drawing.
 */
export function backgroundOfKind(
  kind: Exclude<BackgroundKind, "pattern">,
  current: Background,
): Background {
  if (current.kind === kind) return current;
  return kind === "none" ? NO_BACKGROUND : { kind, color: DEFAULT_COLOUR };
}

/**
 * `change` applied to the backgrounds of `codes`, and the inks only the old ones used let go with them: a saved design
 * lists every colour, so trying ten backgrounds would otherwise count ten.
 */
function changeBackgrounds(
  doc: DesignDocument,
  codes: readonly PrintAreaCode[],
  change: (doc: DesignDocument) => DesignDocument,
): DesignDocument {
  const next = change(doc);
  if (next === doc) return doc;
  const old = codes.flatMap((code) => {
    const surface = doc.surfaces[code];
    return surface ? inksOfBackground(surface.background) : [];
  });
  return releaseInks(next, old);
}

const facesOf = (doc: DesignDocument) => Object.keys(doc.surfaces) as PrintAreaCode[];

const withBackground = (doc: DesignDocument, code: PrintAreaCode, background: Background) =>
  changeBackgrounds(doc, [code], (before) => setBackground(before, code, background));

const withBackgroundOnAll = (doc: DesignDocument, background: Background) =>
  changeBackgrounds(doc, facesOf(doc), (before) => setBackgroundAll(before, background));

/** Sets surface `code`'s background; edits sharing a `session` (one scrub of a slider) are one undo step. */
export function applyBackground(
  editor: EditorController,
  code: PrintAreaCode,
  background: Background,
  session?: string,
) {
  editor.apply(
    (doc) => withBackground(doc, code, background),
    session === undefined ? undefined : { gestureId: session },
  );
}

/**
 * The picked library drawing as the open face's background, repeated at the size and angle of the pattern it replaces;
 * the design keeps its own copy of the outlines. `"too-large"`: the design could not be stored with it, nothing changed.
 */
export function pickPattern(
  { editor }: Pick<StudioServices, "editor">,
  { item, colors }: ArtworkChoice,
): "ok" | "too-large" {
  const { document, activeSurface: code } = editor.store.getState();
  const current = document.surfaces[code]?.background;
  const { scale, rotationDeg } =
    current?.kind === "pattern" ? current : { scale: PATTERN_TILE_MM.default, rotationDeg: 0 };
  const next = withBackground(withDrawing(document, item), code, {
    kind: "pattern",
    drawing: item.key,
    colors,
    scale,
    rotationDeg,
  });
  if (isTooLarge(next)) return "too-large";
  editor.apply(() => next);
  return "ok";
}

/** One background on every face, as one undo step. */
export function applyBackgroundToAll(editor: EditorController, background: Background) {
  editor.apply((doc) => withBackgroundOnAll(doc, background));
}

/**
 * What a library drawing's colours are chosen from (`assignColours`) on the open design: `replacing` a background, the
 * old one's colours are gone; adding an element (`"none"`), the open face's plain background is the ground it lies on.
 */
export function colourContext(
  { editor, template, printConfig }: Pick<StudioServices, "editor" | "template" | "printConfig">,
  replacing: "none" | "background" | "all-backgrounds",
  {
    document,
    activeSurface,
  }: Pick<EditorState, "document" | "activeSurface"> = editor.store.getState(),
): ColourContext {
  const left =
    replacing === "none"
      ? document
      : replacing === "background"
        ? withBackground(document, activeSurface, NO_BACKGROUND)
        : withBackgroundOnAll(document, NO_BACKGROUND);
  const saved = normalizeInks(left);
  const { print } = saved;
  const ground = saved.surfaces[activeSurface]?.background;
  return {
    print,
    rules: print
      ? optionOf(printConfig.printOptions, { methodCode: print.methodCode, layout: print.layout })
      : undefined,
    whiteStock: isWhiteStock(template),
    continuousImage: hasContinuousImage(saved),
    ground: replacing === "none" && ground?.kind === "color" ? [ground.color] : [],
    patterned: replacing === "none" && ground?.kind === "pattern",
    used: usedColours(saved),
  };
}
