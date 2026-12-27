import { normalizeGroups } from "../engine/document/groups";
import { originalAssetId } from "../engine/document/one-ink";
import type {
  DesignDocument,
  DesignElement,
  ImageElement,
  TextElement,
} from "../engine/document/schema";
import { layoutText } from "../engine/render/text-layout";
import type { PrintAreaCode } from "../engine/template/schema";
import { LEAST_PT } from "./hand";
import { onLines } from "./line-breaks";
import {
  LINE_LAYER,
  LOGO_LAYER,
  NAME_LAYER,
  NO_NAME,
  roundedPt,
  type SampleLogo,
  type SampleSetting,
  type SampleWords,
} from "./pieces";

// The words and the logo a sample has put on a design, read back and changed. The customer may have moved, coloured
// or turned them since: they are found by the names of their layers, and only what they say changes, and their size
// with it.

const isText = (el: DesignElement, layer: string): el is TextElement =>
  el.type === "text" && el.name === layer;
/** Whether a sample put this image on the design as the customer's logo. */
export const isLogo = (el: DesignElement): el is ImageElement =>
  el.type === "image" && el.name === LOGO_LAYER;

const inCapitals = (words: string) => words.toLocaleUpperCase("vi");
const isUnnamed = (name: string) => inCapitals(name) === inCapitals(NO_NAME);

function logoOf(el: ImageElement): SampleLogo {
  const { naturalWidthPx, naturalHeightPx } = el.oneInk?.source ?? el;
  const assetId = originalAssetId(el);
  return { assetId, originalName: el.name, widthPx: naturalWidthPx, heightPx: naturalHeightPx };
}

const elementsOf = (doc: DesignDocument): DesignElement[] =>
  Object.values(doc.surfaces).flatMap((surface) => surface.elements);

const onOneLine = (words: string) => words.replace(/\s+/g, " ").trim();

/** What one of a sample's elements says; nothing for any other element. */
function saidBy(el: DesignElement): Partial<SampleWords> {
  if (isLogo(el)) return { logo: logoOf(el) };
  if (el.type !== "text") return {};
  const words = onOneLine(el.content);
  if (el.name === LINE_LAYER) return { line: words };
  if (el.name !== NAME_LAYER) return {};
  return { name: isUnnamed(words) ? "" : words };
}

/** What `elements` say, going by the first of each kind. */
const said = (elements: readonly DesignElement[]) =>
  elements.reduceRight<Partial<SampleWords>>((words, el) => ({ ...words, ...saidBy(el) }), {});

/** What the samples on `doc` say, each on one line, and their logo; without the ones that are not on it. */
export const wordsOn = (doc: DesignDocument): Partial<SampleWords> => said(elementsOf(doc));

/**
 * What the customer has made the elements of `before` say by hand, going to `doc`: a name may stand on it many
 * times.
 */
export function saidSince(before: DesignDocument, doc: DesignDocument): Partial<SampleWords> {
  const old = new Map(elementsOf(before).map((el) => [el.id, el]));
  const isAnew = (el: DesignElement) => {
    const was = old.get(el.id);
    if (!was || was === el) return false;
    const [then, now] = [saidBy(was), saidBy(el)];
    return (
      then.name !== now.name || then.line !== now.line || then.logo?.assetId !== now.logo?.assetId
    );
  };
  return said(elementsOf(doc).filter(isAnew));
}

/** Whether `doc` is not `before` changed but another design in its place: nothing of the one is on the other. */
export function isAnother(before: DesignDocument, doc: DesignDocument): boolean {
  const ids = new Set(elementsOf(before).map(({ id }) => id));
  return elementsOf(doc).every(({ id }) => !ids.has(id));
}

/** Whether a sample has set `words` in capitals: signs and figures look the same either way. */
const isInCapitals = (words: string) =>
  words === inCapitals(words) && words !== words.toLocaleLowerCase("vi");

/** How much larger shorter words may be set than the old ones. */
const MOST_LARGER = 1.3;
/** The room new words have, in measures of the old ones: a label is always somewhat wider and higher than its words. */
const ROOM = { width: 1.15, height: 1.6 } as const;
const MAX_LINES = 3;

type Setting = Pick<SampleSetting, "fonts" | "measure" | "option">;
type Box = { widthMm: number; heightMm: number };

/** What share of their size words that take the room `now` keep, to stand where others took `was`. */
function shareOf(was: Box, now: Box): number {
  const high = (ROOM.height * was.heightMm) / now.heightMm;
  const wide = was.widthMm / now.widthMm;
  return Math.min(high, wide >= 1 ? Math.min(MOST_LARGER, wide) : Math.min(1, ROOM.width * wide));
}

/** `el` saying `words`, broken and sized to stand where the old ones stood. */
function saying(el: TextElement, words: string, { fonts, measure, option }: Setting): TextElement {
  const { content: old, sizePt } = el;
  const text = onOneLine(isInCapitals(old) ? inCapitals(words) : words);
  if (text === onOneLine(old)) return el;
  const boxOf = (content: string) => layoutText({ ...el, content }, fonts, measure);
  const was = boxOf(old);
  let best = { content: text, by: 0 };
  for (const lines of onLines(text, MAX_LINES, (line) => boxOf(line).widthMm)) {
    const content = lines.join("\n");
    const by = shareOf(was, boxOf(content));
    if (by > best.by) best = { content, by };
  }
  const least = Math.max(LEAST_PT, option?.minTextPt ?? 0);
  return { ...el, content: best.content, sizePt: Math.max(least, roundedPt(sizePt * best.by)) };
}

type Spoken = Partial<Pick<SampleWords, "name" | "line">>;

/** `el` with the new words, or nothing where the small line is taken away. */
function changed(el: DesignElement, { name, line }: Spoken, setting: Setting): DesignElement[] {
  if (name !== undefined && isText(el, NAME_LAYER)) {
    return [saying(el, name.trim() || NO_NAME, setting)];
  }
  if (line !== undefined && isText(el, LINE_LAYER)) {
    return line.trim() ? [saying(el, line, setting)] : [];
  }
  return [el];
}

/** The design with other words where a sample has put its own; the same one when there are none. */
export function saidAnew(doc: DesignDocument, words: Spoken, setting: Setting): DesignDocument {
  const surfaces: DesignDocument["surfaces"] = { ...doc.surfaces };
  let isChanged = false;
  for (const code of Object.keys(doc.surfaces) as PrintAreaCode[]) {
    const surface = doc.surfaces[code];
    if (!surface) continue;
    const elements = surface.elements.flatMap((el) => changed(el, words, setting));
    const isWhole = elements.length === surface.elements.length;
    if (isWhole && elements.every((el, i) => el === surface.elements[i])) continue;
    surfaces[code] = { ...surface, elements: isWhole ? elements : normalizeGroups(elements) };
    isChanged = true;
  }
  return isChanged ? { ...doc, surfaces } : doc;
}
