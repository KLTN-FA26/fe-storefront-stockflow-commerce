import {
  hasContinuousImage,
  inksOfBackground,
  isWhiteStock,
  normalizeInks,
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
import type { StudioServices } from "./studio-context";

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
    used: usedColours(saved),
  };
}
