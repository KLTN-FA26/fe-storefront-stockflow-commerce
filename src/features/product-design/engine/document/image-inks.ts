import type { PrintAreaCode } from "../template/schema";
import { updateElement } from "./commands";
import { MAX_INKS, type DesignDocument, type Hex, type ImageElement, type Ink } from "./schema";

// Studio prefill of inks: the BE's colour reading of a placed image (`GET …/assets/{assetId}/analysis`, BE
// `ImageAnalysis`) becomes the image's tone and inks, as a suggestion the customer may change. The count of colours
// stays the ink list's (`countColours`, BE `PrintColours`): this only fills the list in, it never decides.

/** What the engine needs of the reading; the feature maps the BE's DTO to it. */
export type MeasuredImage = {
  tone: "FLAT" | "CONTINUOUS" | "UNSURE";
  /** The flat inks measured, `#RRGGBB`, largest share first. */
  colours: readonly string[];
};

/** Two colours this close (RGB distance) are one ink - BE `RasterAnalysis.TOLERANCE`, which merges them the same way. */
export const INK_MERGE_DISTANCE = 32;

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

function distance(a: string, b: string): number {
  const [ar = 0, ag = 0, ab = 0] = channels(a);
  const [br = 0, bg = 0, bb = 0] = channels(b);
  return Math.hypot(ar - br, ag - bg, ab - bb);
}

const asHex = (value: string): Hex => `#${value.slice(1).toUpperCase()}`;

/**
 * The document with `measured` filled into the image `elementId` of `code`: a flat image takes the measured colours
 * as its inks (an ink already listed within `INK_MERGE_DISTANCE` is reused, the rest are added to the list while it
 * has room), a photo takes `continuous` and no inks. The same document when nothing is to fill in: an unsure reading,
 * a v1 document (no print method yet), an image gone, or one whose tone the customer already set.
 */
export function applyImageMeasurement(
  doc: DesignDocument,
  code: PrintAreaCode,
  elementId: string,
  measured: MeasuredImage,
): DesignDocument {
  const { print } = doc;
  if (!print || measured.tone === "UNSURE") return doc;
  const element = doc.surfaces[code]?.elements.find(
    (el): el is ImageElement => el.type === "image" && el.id === elementId,
  );
  if (!element || element.tone !== undefined) return doc;

  if (measured.tone === "CONTINUOUS") {
    return updateElement(doc, code, elementId, { tone: "continuous", inks: [] });
  }
  const inks: Ink[] = [...print.inks];
  const chosen: Hex[] = [];
  for (const colour of measured.colours) {
    const near = inks.find((ink) => distance(ink.hex, colour) <= INK_MERGE_DISTANCE);
    const hex = near ? near.hex : inks.length < MAX_INKS ? asHex(colour) : null;
    if (!hex) continue;
    if (!near) inks.push({ hex });
    if (!chosen.includes(hex)) chosen.push(hex);
  }
  const withInks: DesignDocument = { ...doc, print: { ...print, inks } };
  return updateElement(withInks, code, elementId, { tone: "flat", inks: chosen });
}
