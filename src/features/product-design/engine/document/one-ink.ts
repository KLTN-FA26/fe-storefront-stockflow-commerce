import type { PrintAreaCode } from "../template/schema";
import { updateElement } from "./commands";
import { hexReadsWhite, inksOfElement, releaseInks } from "./inks";
import type { DesignDocument, Hex, ImageElement, OneInk, OneInkSetting } from "./schema";

// "1 màu" on an image: the document says how the picture is made (`ImageElement.oneInk`), and the file it prints
// from is made after that. Until it is there the views draw the same picture made in the browser, under an id of
// its own.

/** What the id of a picture made in the browser starts with; no stored image's does. */
const HERE = "1ink|";

/** The settings and the picture they are of, as one string: the same string is the same picture. */
export const oneInkKey = ({ source, amount, inverse, photo, color }: OneInk): string =>
  [source.assetId, amount, inverse ? "light" : "dark", photo ? "photo" : "drawing", color].join(
    "|",
  );

/** Whether the file the document names is the picture the customer sees. */
export const isMade = ({ oneInk }: Pick<ImageElement, "oneInk">): boolean =>
  !oneInk || oneInk.made === oneInkKey(oneInk);

/** The picture the views draw for the element: the stored file, or the one made here while that is not. */
export const drawnAssetId = (el: Pick<ImageElement, "assetId" | "oneInk">): string =>
  el.oneInk && !isMade(el) ? HERE + oneInkKey(el.oneInk) : el.assetId;

/** What a `drawnAssetId` of a picture made here says to make; null for a stored file's. */
export function madeHere(id: string): (OneInkSetting & { assetId: string }) | null {
  if (!id.startsWith(HERE)) return null;
  const [assetId = "", amount, side, kind, color] = id.slice(HERE.length).split("|");
  return {
    assetId,
    amount: Number(amount),
    inverse: side === "light",
    photo: kind === "photo",
    color: color as OneInk["color"],
  };
}

/** The file the customer placed: what "1 màu" was made from, else the image itself. */
export const originalAssetId = (el: Pick<ImageElement, "assetId" | "oneInk">): string =>
  el.oneInk?.source.assetId ?? el.assetId;

export const imagesOf = (doc: DesignDocument): { code: PrintAreaCode; element: ImageElement }[] =>
  (
    Object.entries(doc.surfaces) as [PrintAreaCode, DesignDocument["surfaces"][PrintAreaCode]][]
  ).flatMap(([code, surface]) =>
    (surface?.elements ?? []).flatMap((element) =>
      element.type === "image" ? [{ code, element }] : [],
    ),
  );

/** The same picture in `color`. White stands for the light of a photograph, any other ink for its shadows. */
export const inkOf = <T extends OneInkSetting>(setting: T, color: Hex): T => ({
  ...setting,
  color,
  inverse:
    setting.photo && hexReadsWhite(color) !== hexReadsWhite(setting.color)
      ? !setting.inverse
      : setting.inverse,
});

/**
 * What makes the image one of one ink, by `setting`. What that says of its colours is written with every image's
 * (`image-inks.ts`).
 */
export const oneInkPatch = (
  { assetId, naturalWidthPx, naturalHeightPx, oneInk }: ImageElement,
  setting: OneInkSetting,
): Partial<ImageElement> => ({
  oneInk: {
    ...setting,
    source: oneInk?.source ?? { assetId, naturalWidthPx, naturalHeightPx },
    ...(oneInk?.made === undefined ? {} : { made: oneInk.made }),
  },
});

/** What makes it the image the customer placed again, its colours still to be read. */
export const fullColourPatch = ({ oneInk }: ImageElement): Partial<ImageElement> =>
  oneInk ? { ...oneInk.source, oneInk: undefined, tone: undefined, inks: undefined } : {};

/** The image as the customer placed it: its own file and that file's size, whatever it prints from. */
export const asPlaced = (el: ImageElement): ImageElement => ({ ...el, ...fullColourPatch(el) });

/** The image in its own colours again; the ink it alone used goes. */
export const withFullColour = (
  doc: DesignDocument,
  code: PrintAreaCode,
  element: ImageElement,
): DesignDocument =>
  releaseInks(
    updateElement(doc, code, element.id, fullColourPatch(element)),
    inksOfElement(element),
  );

/** Every image waiting for the picture `key` prints from `file` now. */
export function withMadePicture(
  doc: DesignDocument,
  key: string,
  file: { assetId: string; widthPx: number; heightPx: number },
): DesignDocument {
  let next = doc;
  for (const { code, element } of imagesOf(doc)) {
    const { oneInk } = element;
    if (!oneInk || isMade(element) || oneInkKey(oneInk) !== key) continue;
    next = updateElement(next, code, element.id, {
      assetId: file.assetId,
      naturalWidthPx: file.widthPx,
      naturalHeightPx: file.heightPx,
      oneInk: { ...oneInk, made: key },
    });
  }
  return next;
}
