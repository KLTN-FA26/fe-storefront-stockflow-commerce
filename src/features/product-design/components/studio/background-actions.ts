import {
  setBackground,
  setBackgroundAll,
  type Background,
  type EditorController,
  type Hex,
  type PrintAreaCode,
} from "../../engine";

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

/** Sets surface `code`'s background; edits sharing a `session` (one scrub of a slider) are one undo step. */
export function applyBackground(
  editor: EditorController,
  code: PrintAreaCode,
  background: Background,
  session?: string,
) {
  editor.apply(
    (doc) => setBackground(doc, code, background),
    session === undefined ? undefined : { gestureId: session },
  );
}

/** One background on every face, as one undo step. */
export function applyBackgroundToAll(editor: EditorController, background: Background) {
  editor.apply((doc) => setBackgroundAll(doc, background));
}
