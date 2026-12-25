import type {
  Background,
  DesignDocument,
  DesignElement,
  Hex,
  Ink,
  PrintBlock,
  SurfaceContent,
} from "./schema";
import { MAX_INKS } from "./schema";

// The ink list of a v2 document (FE-02 §A4, BE `DesignDocumentRules`, `PrintColours`): every colour a visible element
// or a background sets is one of `print.inks`, every image declares its tone and inks. The studio lets the customer
// pick any colour; `normalizeInks` adds what is missing so a save is never refused for it, and `countColours` counts
// as the server's preflight does.

/** Solid colours a visible element sets: text fill and outline, drawn strokes (an erase stroke prints nothing). */
function elementColours(el: DesignElement): Hex[] {
  if (el.hidden) return [];
  switch (el.type) {
    case "text":
      return el.outline ? [el.color, el.outline.color] : [el.color];
    case "drawing":
      return el.strokes.filter((stroke) => stroke.mode === "draw").map((stroke) => stroke.color);
    case "shape":
      return el.base ? [...el.colors, el.base.color] : [...el.colors];
    case "image":
      return [];
  }
}

/** The colours a background prints. */
export function inksOfBackground(background: Background): Hex[] {
  if (background.kind === "color") return [background.color];
  if (background.kind === "pattern") return [...background.colors];
  return [];
}

/** Every colour the document sets, in order of first use, each once (hex is stored upper-case). */
export function usedColours(doc: DesignDocument): Hex[] {
  const seen = new Set<Hex>();
  for (const surface of Object.values(doc.surfaces)) {
    if (!surface) continue;
    for (const hex of inksOfBackground(surface.background)) seen.add(hex);
    for (const el of surface.elements) for (const hex of elementColours(el)) seen.add(hex);
  }
  return [...seen];
}

const sameHex = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

/** The colours a visible image is declared to use, each once. */
export function imageInkColours(doc: DesignDocument): Hex[] {
  const seen = new Set<Hex>();
  for (const surface of Object.values(doc.surfaces))
    for (const el of surface?.elements ?? [])
      if (el.type === "image" && !el.hidden) for (const hex of el.inks ?? []) seen.add(hex);
  return [...seen];
}

/**
 * The document as the server accepts it. Without a print block: v1, untouched. With one: v2, every used colour added
 * to the end of the ink list (in order of use, up to `MAX_INKS`), and every image given `tone: "unsure"` and
 * `inks: []` when it declares none (the server wants both on every image, hidden ones too); an image's ink that is not
 * listed is dropped. Returns the same object when nothing changes.
 */
export function normalizeInks(doc: DesignDocument): DesignDocument {
  const { print } = doc;
  if (!print) return doc.schemaVersion === 1 ? doc : { ...doc, schemaVersion: 1 };
  const inks = [...print.inks];
  for (const hex of usedColours(doc)) {
    if (inks.length >= MAX_INKS) break;
    if (!inks.some((ink) => sameHex(ink.hex, hex))) inks.push({ hex });
  }
  const listed = (hex: Hex) => inks.some((ink) => sameHex(ink.hex, hex));
  let changed = inks.length !== print.inks.length || doc.schemaVersion !== 2;
  const surfaces: DesignDocument["surfaces"] = {};
  for (const [code, surface] of Object.entries(doc.surfaces) as [
    keyof DesignDocument["surfaces"],
    SurfaceContent | undefined,
  ][]) {
    if (!surface) continue;
    let touched = false;
    const elements = surface.elements.map((el) => {
      if (el.type !== "image") return el;
      const declared = (el.inks ?? []).filter(listed);
      if (el.tone && el.inks && declared.length === el.inks.length) return el;
      touched = true;
      return { ...el, tone: el.tone ?? "unsure", inks: declared };
    });
    surfaces[code] = touched ? { ...surface, elements } : surface;
    changed ||= touched;
  }
  if (!changed) return doc;
  return { ...doc, schemaVersion: 2, print: { ...print, inks }, surfaces };
}

/** The inks `el` sets or names, hidden or not: its colours, or an image's declared inks. */
export function inksOfElement(el: DesignElement): Hex[] {
  return el.type === "image" ? [...(el.inks ?? [])] : elementColours({ ...el, hidden: false });
}

/** Every ink a element or a background still sets or names, hidden elements included (they may be shown again). */
function inksStillUsed(doc: DesignDocument): Set<string> {
  const used = new Set<string>();
  for (const surface of Object.values(doc.surfaces)) {
    if (!surface) continue;
    for (const hex of inksOfBackground(surface.background)) used.add(hex.toUpperCase());
    for (const el of surface.elements)
      for (const hex of inksOfElement(el)) used.add(hex.toUpperCase());
  }
  return used;
}

/**
 * The document without the inks of `hexes` that nothing uses any more - what an element that went (removed, or an image
 * replaced) alone used - so the colour count drops with it. Run in the same command as the removal: an undo brings both
 * back. An ink the customer named or referenced (a Pantone) stays, as does one `hexes` does not name. The same document
 * when nothing goes.
 */
export function releaseInks(doc: DesignDocument, hexes: readonly string[]): DesignDocument {
  const { print } = doc;
  if (!print || hexes.length === 0) return doc;
  const released = new Set(hexes.map((hex) => hex.toUpperCase()));
  const used = inksStillUsed(doc);
  const inks = print.inks.filter(
    (ink) =>
      !released.has(ink.hex.toUpperCase()) ||
      used.has(ink.hex.toUpperCase()) ||
      Boolean(ink.name) ||
      Boolean(ink.ref),
  );
  return inks.length === print.inks.length ? doc : { ...doc, print: { ...print, inks } };
}

/** BE `HexColour.nearWhite`: every channel ≥ 235 and within 20 of each other. */
export function hexReadsWhite(hex: string): boolean {
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const min = Math.min(...channels);
  return min >= 235 && Math.max(...channels) - min <= 20;
}

/**
 * BE `HexColour.nearBlack`: every channel ≤ 48 and within 16 of each other. Design programs write the black ink many
 * ways (#000000, #231F20, #1D1D1B); the press prints them all with its one black.
 */
export function hexReadsBlack(hex: string): boolean {
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const max = Math.max(...channels);
  return max <= 48 && max - Math.min(...channels) <= 16;
}

/** White by the studio's flag or by its colour: the server does not take the flag's word for it. */
export const isWhiteInk = (ink: Ink) => ink.white === true || hexReadsWhite(ink.hex);

/** The rules of the chosen print option that the count needs (`PrintOption`, FE-02 §A1). */
export type ColourRules = {
  inkMode: string;
  maxColours: number;
  whiteInk: boolean;
  whiteCounts: boolean;
  whiteUnderbase: boolean;
};

/** BE `PrintColours`: four process colours; past 12 a REVIEW method refuses too. */
export const PROCESS_COLOURS = 4;
export const MOST_COLOURS = 12;

export type ColourCount = { colours: number; plates: number; limit: number };

/**
 * The colours and plates of `print` under `rules` (BE `PrintColours.count`): the count is the ink list's entries, never
 * a number the browser states. White on a white stock (`whiteStock`: the template's stock tone is WHITE, from the BE's
 * print materials) is not an ink; elsewhere a white ink counts only when the
 * method counts white, as does the underbase (always one more plate). A method that is not SPOT prints four process
 * colours once an image is continuous or the solid inks are more than four (plus the spot inks on PROCESS_SPOT).
 */
export function countColours(
  print: PrintBlock,
  rules: ColourRules,
  whiteStock: boolean,
  continuousImage: boolean,
): ColourCount {
  const whiteMaterial = whiteStock;
  let solid = 0;
  let spot = 0;
  let white = 0;
  for (const ink of print.inks) {
    if (isWhiteInk(ink)) {
      if (!whiteMaterial) white++;
      continue;
    }
    solid++;
    if (ink.spot) spot++;
  }
  const underbase = print.underbase ? 1 : 0;
  let base = solid;
  if (rules.inkMode !== "SPOT" && (continuousImage || solid > PROCESS_COLOURS)) {
    base = PROCESS_COLOURS + (rules.inkMode === "PROCESS_SPOT" ? spot : 0);
  }
  const colours = base + (rules.whiteCounts ? white + underbase : 0);
  return { colours, plates: base + white + underbase, limit: rules.maxColours };
}

/** Whether a visible image is declared continuous (a photo): it switches a process method to four colours. */
export function hasContinuousImage(doc: DesignDocument): boolean {
  return Object.values(doc.surfaces).some((surface) =>
    surface?.elements.some((el) => el.type === "image" && !el.hidden && el.tone === "continuous"),
  );
}
