import type { PrintAreaCode } from "../template/schema";
import { updateElement } from "./commands";
import {
  hexReadsBlack,
  hexReadsWhite,
  inksOfElement,
  isWhiteInk,
  releaseInks,
  usedColours,
} from "./inks";
import { MAX_INKS, type DesignDocument, type Hex, type ImageElement, type Ink } from "./schema";

// docs 12 BR-05 (settled 2026-12-24): the customer declares nothing about an image. The BE's colour reading of it
// (`GET …/assets/{assetId}/analysis`, BE `ImageAnalysis`) is written into the document as the image's tone and inks, so
// the studio counts what the server will count at submission (BE `LayoutInks`).

/** What the engine needs of the reading; the feature maps the BE's DTO to it. */
export type MeasuredImage = {
  /** `UNSURE`: its colours are an estimate, counted like any. */
  tone: "FLAT" | "CONTINUOUS" | "UNSURE";
  /** The inks measured, `#RRGGBB`, largest share first. */
  colours: readonly string[];
  /** Whether it has white areas: a photo's are a white ink, where white is one (`WhiteRules`). */
  nearWhite: boolean;
};

/** What decides whether an image's white is an ink: white stock is white already, a method may have no white ink. */
export type WhiteRules = { whiteStock: boolean; whiteInk: boolean };

/** Two colours this close (RGB distance) are one ink - BE `RasterAnalysis.TOLERANCE`, which merges them the same way. */
export const INK_MERGE_DISTANCE = 32;

const TONES = { FLAT: "flat", CONTINUOUS: "continuous", UNSURE: "unsure" } as const;
const WHITE = "#FFFFFF";

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

function distance(a: string, b: string): number {
  const [ar = 0, ag = 0, ab = 0] = channels(a);
  const [br = 0, bg = 0, bb = 0] = channels(b);
  return Math.hypot(ar - br, ag - bg, ab - bb);
}

/** BE `LayoutInks.isSame`: both white, or neither and both black or close enough to be one ink. */
function isSame(ink: Ink, colour: string): boolean {
  const white = hexReadsWhite(colour);
  if (isWhiteInk(ink) !== white) return false;
  if (white || (hexReadsBlack(ink.hex) && hexReadsBlack(colour))) return true;
  return distance(ink.hex, colour) <= INK_MERGE_DISTANCE;
}

const asHex = (value: string): Hex => `#${value.slice(1).toUpperCase()}`;
const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, i) => value === b[i]);

/**
 * The document with `measured` written into the image `elementId` of `code`: its tone, and as its inks the colours
 * read (the colour of a text or a drawing that is nearly the same is its ink, whichever was placed first; then an ink
 * already listed; the rest are added while the list has room); a photo takes no ink but white, where it has white
 * areas. White is left out on a white stock, which prints none, and under a method without white ink, which leaves it
 * bare (`WHITE_AREAS_BARE`). The inks the image had before and nothing uses go. The same document when it says so
 * already, on a v1 document (no print method yet), and when the image is gone.
 */
export function applyImageMeasurement(
  doc: DesignDocument,
  code: PrintAreaCode,
  elementId: string,
  measured: MeasuredImage,
  { whiteStock, whiteInk }: WhiteRules,
): DesignDocument {
  const { print } = doc;
  if (!print) return doc;
  const element = doc.surfaces[code]?.elements.find(
    (el): el is ImageElement => el.type === "image" && el.id === elementId,
  );
  if (!element) return doc;

  const read =
    measured.tone === "CONTINUOUS" ? (measured.nearWhite ? [WHITE] : []) : measured.colours;
  const inks: Ink[] = [...print.inks];
  let relisted = false;
  const chosen: Hex[] = [];
  const listing = (hex: string) => inks.find((ink) => ink.hex.toUpperCase() === hex.toUpperCase());
  // A colour painted since the last save is not listed yet (`normalizeInks`).
  const paints = usedColours(doc).map((hex): Ink => listing(hex) ?? { hex });
  for (const colour of read) {
    if ((whiteStock || !whiteInk) && hexReadsWhite(colour)) continue;
    const own = asHex(colour);
    const paint = paints.find((ink) => isSame(ink, colour));
    if (paint && !listing(paint.hex) && inks.length < MAX_INKS) inks.push(paint);
    let near = paint && listing(paint.hex) ? paint : inks.find((ink) => isSame(ink, colour));
    if (!near) {
      // The same colour ticked as white (a red one): a list names a colour once, and the image shows it is no white.
      const at = inks.findIndex((ink) => ink.hex.toUpperCase() === own);
      const marked = inks[at];
      if (marked) {
        const { white: _white, ...ink } = marked;
        near = inks[at] = ink;
        relisted = true;
      }
    }
    if (!near && inks.length >= MAX_INKS) continue;
    if (!near) inks.push({ hex: own });
    const hex = near?.hex ?? own;
    if (!chosen.includes(hex)) chosen.push(hex);
  }
  const tone = TONES[measured.tone];
  if (!relisted && element.tone === tone && sameList(element.inks ?? [], chosen)) return doc;
  const listed: DesignDocument = { ...doc, print: { ...print, inks } };
  return releaseInks(
    updateElement(listed, code, elementId, { tone, inks: chosen }),
    inksOfElement(element),
  );
}
