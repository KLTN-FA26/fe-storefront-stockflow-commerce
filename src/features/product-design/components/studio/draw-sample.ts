import {
  BARE,
  createEditor,
  createSizer,
  emptyDocument,
  isWhiteStock,
  type FontRegistry,
  type Hex,
} from "../../engine";
import { readArts } from "../../samples/art";
import { frontOf, straightened } from "../../samples/front";
import { artOf, fits } from "../../samples/layout";
import { samplesOf } from "../../samples/samples";
import { SHOWN_ON } from "../../samples/shown-on";
import type { SamplePicture, SamplePreviewRequest } from "../../schemas-sample-preview";
import { THUMB_PAPER } from "./artwork-thumb";
import { dressed, printedProduct, sampleFacesKey } from "./sample-dressing";
import { createStudioKit } from "./studio-kit";
import { paintSurface } from "./studio-paint";
import { settleFaces } from "./use-font-status";

/** The longer side of a picture. */
const PICTURE_PX = 560;
/** How long a font may keep a picture waiting: then it is drawn in another one. */
const FONT_WAIT_MS = 4000;
const ONE_INK: Hex = "#000000";

/** What draws on one of the products, as in a studio nobody works in. */
function studioOf({ template, option }: (typeof SHOWN_ON)[number], fonts: FontRegistry) {
  const { methodCode, printLayout: layout } = option;
  const document = {
    ...emptyDocument(template),
    schemaVersion: 2 as const,
    print: { methodCode, layout, underbase: false, inks: [] },
  };
  const editor = createEditor({ template, document });
  const kit = createStudioKit(template, editor, "RECT_MEDIAN");
  return {
    ...kit,
    editor,
    template,
    printConfig: { printOptions: [option] },
    fonts,
    servedFontCodes: null,
    sizer: createSizer(fonts, kit.measure),
  };
}

const pngOf = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The canvas gave no picture"))),
      "image/png",
    ),
  );

/**
 * The sample on the front of a product of each kind, laid and painted by what lays it on a customer's design. Rejects
 * when a drawing it is made of was not sent.
 */
export async function drawSample(
  { sample: dto, drawings, words: said, oneInk }: SamplePreviewRequest,
  fonts: FontRegistry,
): Promise<SamplePicture[]> {
  const [sample] = samplesOf([dto]);
  if (!sample) throw new Error("The sample cannot be read");
  const art = await readArts(artOf(sample), async (key) => {
    const drawing = drawings[key];
    if (!drawing) throw new Error(`The drawing ${key} was not sent`);
    return { key, ...drawing };
  });
  const words = { ...said, logo: null };

  const pictures: SamplePicture[] = [];
  for (const shown of SHOWN_ON) {
    const { family: product, template } = shown;
    if (typeof dto.placements[product] !== "number") {
      pictures.push({ product, reason: "FAMILY" });
      continue;
    }
    const services = studioOf(shown, fonts);
    const { document: blank } = services.editor.store.getState();
    const printed = straightened(
      printedProduct(services, { choice: blank.print, isOneInk: oneInk }),
    );
    const front = fits(sample, printed) ? frontOf(printed, sample.look.around) : null;
    if (!front) {
      pictures.push({ product, reason: "NO_ROOM" });
      continue;
    }
    await settleFaces(sampleFacesKey(sample, services), FONT_WAIT_MS);
    const doc = oneInk ? { ...blank, oneInk: { color: ONE_INK } } : blank;
    const document_ = dressed(
      services,
      doc,
      { sample, art },
      { words, palette: "own" },
      {
        product: printed,
      },
    );
    const canvas = document.createElement("canvas");
    const { width, height } = front.view;
    paintSurface(
      canvas,
      { ...services, livePreview: { ...services.livePreview, document: document_ } },
      front.code,
      "preview",
      PICTURE_PX / Math.max(width, height),
      {
        view: front.view,
        underlay: isWhiteStock(template) ? BARE : THUMB_PAPER,
        keepLayers: false,
      },
    );
    pictures.push({ product, image: await pngOf(canvas) });
  }
  return pictures;
}
