import { z } from "zod";
import { createStore, type StoreApi } from "zustand/vanilla";

import { signedInStorageKey } from "@/lib/auth/signed-in-storage";

import type { DesignDocument, EditorController } from "../../engine";
import type { ArtBook } from "../../samples/art";
import { isPaletteId, type PaletteId } from "../../samples/palettes";
import type { SampleWords } from "../../samples/pieces";
import { contentOf, isSameContent, type Content } from "../../samples/same-design";
import type { Sample } from "../../samples/samples";
import { isAnother, saidSince, wordsOn } from "../../samples/words-on-design";
import type { SampleLook } from "./sample-dressing";

/**
 * The most characters of the name and of the small line that are typed in the fields; on the sheet there is no such
 * limit.
 */
export const MAX_NAME_CHARS = 40;
export const MAX_LINE_CHARS = 60;

/** A sample put on the design, and what lay on it right after: as long as that is so, nobody has changed it by hand. */
export type LaidSample = { sample: Sample; art: ArtBook; content: Content };

/** Why a sample is not on the design: its drawings could not be fetched, or the design would get too large. */
export type SampleProblem = "unread" | "too-large";

export type SamplesState = SampleLook & {
  /**
   * The words that go with a document, spelt as the customer typed them, and its palette: a step back brings them back
   * with it.
   */
  looks: WeakMap<DesignDocument, SampleLook>;
  /** The samples put on the design in this visit, the last one first: going back a step may bring back any of them. */
  laid: readonly LaidSample[];
  /** The sample last pressed, until it is on the design. */
  wanted: Sample | null;
  /** The sample that waits for the customer's yes: what they have drawn themselves would go. */
  asks: Sample | null;
  /** What was wrong with the sample last pressed. */
  problem: SampleProblem | null;
  /** The name is to be typed next: its field takes the focus once it is there. */
  asksName: boolean;
  /** How many logos were asked for: a file takes a while, and what was chosen after it counts for more. */
  logosAsked: number;
  /** How many designs came in the place of another, as when a newer version is loaded. */
  opened: number;
};
export type SamplesStore = StoreApi<SamplesState>;

/**
 * What the next design starts with: a shop's cup, box and bag say the same. The logo belongs to a design and is not
 * kept.
 */
const keptSchema = z.object({
  name: z.string().max(MAX_NAME_CHARS),
  line: z.string().max(MAX_LINE_CHARS),
  palette: z.custom<PaletteId>((id) => typeof id === "string" && isPaletteId(id)),
});
type Kept = z.infer<typeof keptSchema>;
const NOTHING: Kept = { name: "", line: "", palette: "own" };

/** Under the signed-in prefix, so that it goes when the customer signs out. */
const KEY = signedInStorageKey("sample-words");

function readKept(): Kept {
  try {
    const kept = keptSchema.safeParse(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
    return kept.success ? kept.data : NOTHING;
  } catch {
    return NOTHING;
  }
}

/** Keeps the words and the palette for the customer's next design. */
export function keep({ words, palette }: SamplesState): void {
  const kept: Kept = {
    name: words.name.slice(0, MAX_NAME_CHARS),
    line: words.line.slice(0, MAX_LINE_CHARS),
    palette,
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Storage full or blocked: the next design starts without them.
  }
}

/** `words` with the `other` ones among them; the same object when those say nothing new. */
function withWords(words: SampleWords, other: Partial<SampleWords>): SampleWords {
  const next = { ...words, ...other };
  const isSame =
    next.name === words.name &&
    next.line === words.line &&
    next.logo?.assetId === words.logo?.assetId;
  return isSame ? words : next;
}

/** Without what a sample changes of the words it sets: capitals, and the marks a line is broken at. */
const bare = (words: string) => words.toLocaleLowerCase("vi").replace(/[^\p{L}\p{N}]+/gu, "");

/** The words on a design just opened, spelt as in `known` where they are the same. */
function wordsRead(doc: DesignDocument, known: SampleWords): Partial<SampleWords> {
  const { name, line, logo } = wordsOn(doc);
  return {
    ...(name === undefined ? {} : { name: bare(name) === bare(known.name) ? known.name : name }),
    ...(line === undefined ? {} : { line: bare(line) === bare(known.line) ? known.line : line }),
    ...(logo === undefined ? {} : { logo }),
  };
}

/**
 * What the fields say when `doc` is opened: the words a sample left on it, or else those of the customer's last
 * design.
 */
function wordsAtFirst(doc: DesignDocument, last: SampleWords): SampleWords {
  const read = wordsRead(doc, last);
  return Object.keys(read).length === 0 ? last : { name: "", line: "", logo: null, ...read };
}

export function createSamplesStore(doc: DesignDocument): SamplesStore {
  const { name, line, palette } = readKept();
  const words = wordsAtFirst(doc, { name, line, logo: null });
  return createStore<SamplesState>(() => ({
    words,
    palette,
    looks: new WeakMap([[doc, { words, palette }]]),
    laid: [],
    wanted: null,
    asks: null,
    problem: null,
    asksName: false,
    logosAsked: 0,
    opened: 0,
  }));
}

/** The sample the design is, as long as nothing on it was changed by hand. */
export function sampleOn(
  { laid }: Pick<SamplesState, "laid">,
  doc: DesignDocument,
): LaidSample | null {
  if (laid.length === 0) return null;
  const content = contentOf(doc);
  return laid.find((one) => isSameContent(one.content, content)) ?? null;
}

/** `words` as they were with a document the customer has gone back to from `before`, or on to again. */
function wordsAgain(
  before: DesignDocument,
  doc: DesignDocument,
  words: SampleWords,
  then: SampleWords,
): SampleWords {
  // What is on neither of the two was typed for a sample still to come: it stays.
  const on = { ...wordsOn(before), ...wordsOn(doc) };
  return withWords(words, {
    ...("name" in on ? { name: then.name } : {}),
    ...("line" in on ? { line: then.line } : {}),
    ...("logo" in on ? { logo: then.logo } : {}),
  });
}

/**
 * Lets the panel follow the design, until the answer is called: what the customer types on the sheet itself is
 * what the samples say, and a step back takes the words and the palette back with it.
 */
export function follow(store: SamplesStore, editor: EditorController): () => void {
  let { document: before } = editor.store.getState();
  return editor.onDocumentChange((doc) => {
    const state = store.getState();
    const { words, palette, looks, opened } = state;
    const then = looks.get(doc);
    const isOther = !then && isAnother(before, doc) && Object.keys(wordsOn(doc)).length > 0;
    const next = then
      ? wordsAgain(before, doc, words, then.words)
      : withWords(words, isOther ? wordsRead(doc, words) : saidSince(before, doc));
    // On a design that is no sample the palette is the one chosen for the samples still to come.
    const dye = then && sampleOn(state, doc) ? then.palette : palette;
    looks.set(doc, { words: next, palette: dye });
    before = doc;
    if (next !== words || dye !== palette) store.setState({ words: next, palette: dye });
    if (isOther) store.setState({ opened: opened + 1 });
  });
}
