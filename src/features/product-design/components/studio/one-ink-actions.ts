import {
  BARE,
  colourBehind,
  firstInk,
  inkOf,
  isDarkInk,
  isWhiteStock,
  oneInkPatch,
  updateElement,
  withFullColour,
  type Hex,
  type ImageElement,
  type OneInkSetting,
} from "../../engine";
import { optionOf } from "../../print-option-schema";
import { patchElement } from "./element-actions";
import { replacementPatch, type PlacedFile } from "./image-actions";
import { oneInkPictures } from "./one-ink-pictures";
import type { Selection } from "./selection";
import type { StudioServices } from "./studio-context";

// "1 màu" on one image; the whole design's is `one-ink-design-actions.ts`.

type ImageAt = Pick<Selection, "code"> & { element: ImageElement };
type Services = Pick<StudioServices, "editor" | "template" | "printConfig" | "images">;

/**
 * The ink an image starts in: the design's own dark one or black; white where it lies on a dark ground and white
 * shows.
 */
function inkFor({ editor, template, printConfig }: Services, { code, element }: ImageAt): Hex {
  const { document } = editor.store.getState();
  const behind = colourBehind(document, code, element.id);
  const { print } = document;
  const whiteShows =
    isWhiteStock(template) || (print && optionOf(printConfig.printOptions, print)?.whiteInk);
  return behind && isDarkInk(behind) && whiteShows ? BARE : firstInk(document);
}

/** Prints the image in one ink, from the setting that suits the picture. The colours come back with `printInColour`. */
export function printInOneInk(services: Services, target: ImageAt) {
  const { editor, images } = services;
  const { code, element } = target;
  const setting = oneInkPictures(images).settingOf(element, inkFor(services, target));
  editor.apply((doc) => updateElement(doc, code, element.id, oneInkPatch(element, setting)));
}

/** What another picture in the place of one in one ink starts in: the same ink, from the setting that suits it. */
export const inkOfNewPicture =
  ({ images }: Pick<Services, "images">, asset: PlacedFile) =>
  (element: ImageElement): Partial<ImageElement> => {
    if (!element.oneInk) return {};
    const placed = { ...element, ...replacementPatch(element, asset), oneInk: undefined };
    return oneInkPatch(placed, oneInkPictures(images).settingOf(placed, element.oneInk.color));
  };

export const printInColour = ({ editor }: Pick<Services, "editor">, { code, element }: ImageAt) =>
  editor.apply((doc) => withFullColour(doc, code, element));

/**
 * Changes how the image is printed in one ink; the changes of one `session` (a move of the slider) are one undo
 * step.
 */
export function setOneInk(
  { editor }: Pick<Services, "editor">,
  target: Selection & ImageAt,
  { color, ...change }: Partial<Omit<OneInkSetting, "photo">>,
  session?: string,
) {
  const { oneInk } = target.element;
  if (!oneInk) return;
  const next = { ...oneInk, ...change };
  patchElement(editor, target, { oneInk: color ? inkOf(next, color) : next }, session);
}
