import { designInColour, designInOneInk, type DesignDocument } from "../../engine";
import { optionOf, type PrintChoice } from "../../print-option-schema";
import { readArts, type ArtBook } from "../../samples/art";
import type { SampleProduct } from "../../samples/cells";
import { artOf, layOut } from "../../samples/layout";
import type { PaletteId } from "../../samples/palettes";
import type { SampleSetting, SampleWords } from "../../samples/pieces";
import type { Sample } from "../../samples/samples";
import { FACES, usable } from "../../samples/typefaces";
import { inkPlan } from "./one-ink-design-actions";
import type { StudioServices } from "./studio-context";
import { allowedFonts } from "./text-actions";
import { faceOf, facesKey, settleFaces } from "./use-font-status";

/** What of the studio a sample is dressed with. */
export type SampleServices = Pick<
  StudioServices,
  "editor" | "template" | "surfaces" | "fonts" | "servedFontCodes" | "measure" | "images"
> & { printConfig: Pick<StudioServices["printConfig"], "printOptions"> };

/** The product the way `choice` prints it, in one ink or in many. */
export const printedProduct = (
  {
    template,
    surfaces,
    printConfig,
  }: Pick<SampleServices, "template" | "surfaces" | "printConfig">,
  { choice, isOneInk }: { choice: PrintChoice | null | undefined; isOneInk: boolean },
): SampleProduct => ({
  template,
  surfaces,
  option: optionOf(printConfig.printOptions, choice),
  isOneInk,
});

/** The product the way the design on it is printed now. */
export function productNow(services: SampleServices): SampleProduct {
  const { print, oneInk } = services.editor.store.getState().document;
  return printedProduct(services, { choice: print, isOneInk: oneInk !== undefined });
}

const fontCodesOf = ({ template, fonts, servedFontCodes }: SampleServices) =>
  allowedFonts(template, fonts, servedFontCodes).map(({ code }) => code);

/** The faces the words of `sample` are set in on this product, as `facesKey` lists them. */
export function sampleFacesKey({ face, say }: Sample, services: SampleServices): string {
  const { fonts } = services;
  const codes = fontCodesOf(services);
  const said = say && "text" in say ? say.text.parts : [];
  return facesKey([
    ...[face, FACES.sans].flatMap((wanted) => {
      const how = usable(wanted, codes, fonts);
      return (how && faceOf(fonts, how.code, { bold: how.bold, italic: false })) || [];
    }),
    ...said.flatMap((part) => faceOf(fonts, part.fontCode, part) ?? []),
  ]);
}

/** How long a font may keep a sample waiting: then it is laid by the measures of another one. */
const FONT_WAIT_MS = 4000;

/**
 * Fetches what laying `sample` takes: its drawings, and the faces its words are measured in. Null without the
 * drawings.
 */
export async function fetchedFor(
  sample: Sample,
  services: SampleServices,
): Promise<ArtBook | null> {
  const art = await readArts(artOf(sample)).catch(() => null);
  if (art) await settleFaces(sampleFacesKey(sample, services), FONT_WAIT_MS);
  return art;
}

export type SampleLook = { words: SampleWords; palette: PaletteId };

/** `doc` with its inks named and ticked as the customer had them in `before`. */
function markedAs(before: DesignDocument, doc: DesignDocument): DesignDocument {
  const { print } = doc;
  if (!print) return doc;
  const inks = print.inks.map(
    (ink) => before.print?.inks.find(({ hex }) => hex === ink.hex) ?? ink,
  );
  return { ...doc, print: { ...print, inks } };
}

/**
 * `doc` as `sample` with the customer's words on it, in one ink where the design is printed in one; the same document
 * when the sample cannot be printed on this product.
 */
export function dressed(
  services: SampleServices,
  doc: DesignDocument,
  { sample, art }: { sample: Sample; art: ArtBook },
  { words, palette }: SampleLook,
  {
    product = productNow(services),
    newId = services.editor.newId,
  }: { product?: SampleProduct; newId?: () => string } = {},
): DesignDocument {
  const { fonts, measure } = services;
  const fontCodes = fontCodesOf(services);
  const setting: SampleSetting = { ...product, fonts, measure, fontCodes, art, newId };
  // From its own colours: the inks it had before one ink stay on its list.
  const coloured = designInColour(doc);
  const laid = layOut(coloured, sample, words, palette, setting);
  if (laid === coloured) return doc;
  if (!doc.oneInk) return laid;
  return markedAs(doc, designInOneInk(laid, inkPlan(services, doc.oneInk.color)));
}
