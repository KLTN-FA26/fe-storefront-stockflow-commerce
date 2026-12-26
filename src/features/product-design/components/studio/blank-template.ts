import { fileSlug } from "@/lib/text/file-slug";

import {
  BLANK_MAP_MM,
  blankSheets,
  buildTextPdf,
  createPdfCanvas,
  drawBlankMap,
  drawBlankSheet,
  mmToPt,
  printDpi,
  type BriefCtx,
  type TextPage,
  type TextSetter,
} from "../../engine";
import { printChoiceText } from "../../print-labels";
import { optionOf } from "../../print-option-schema";
import { faceName } from "./face-name";
import { FILL_FACE_LABEL } from "./fit-labels";
import { loadRgbProfile } from "./print-profiles";
import { saveFile } from "./save-file";
import type { StudioServices } from "./studio-context";
import { paperInk, readChromeColors } from "./studio-paint";
import { loadTextFonts } from "./text-fonts";

/** A design program shows the guides as a layer of this name, to be switched off in one press. */
const GUIDES_LAYER = "Hướng dẫn (ẩn trước khi xuất ảnh)";
/** Where the page is not styled (a test DOM) the ink tokens read empty, and the PDF takes no nameless colour. */
const BLACK = "rgb(0, 0, 0)";

type Services = Pick<StudioServices, "template" | "surfaces" | "editor" | "printConfig" | "design">;

/** One page `widthMm × heightMm` as `draw` leaves it, in mm from its top left; null where a PDF cannot say it. */
function pageOf(
  size: { widthMm: number; heightMm: number },
  text: TextSetter,
  draw: (ctx: BriefCtx) => void,
  layer?: string,
): TextPage | null {
  const k = mmToPt(1);
  const recorder = createPdfCanvas([k, 0, 0, -k, 0, size.heightMm * k], () => null, "art", text);
  if (layer) recorder.beginLayer(layer);
  draw(recorder.ctx as BriefCtx);
  if (layer) recorder.endLayer();
  const { content, alphas, layers, forms, images, unsupported } = recorder.finish();
  if (unsupported !== undefined || images.length > 0) return null;
  return { ...size, content, alphas, layers, forms, images: [] };
}

/**
 * The blank template of the open design as a PDF: the product laid flat with how to use the file, then a page for each
 * face the print choice prints, exactly as large as the face, with its guides on a layer of their own.
 */
export async function blankTemplatePdf(services: Services): Promise<Uint8Array> {
  const { template, surfaces, editor, printConfig, design } = services;
  const { kind } = template.model;
  const print = editor.store.getState().document.print;
  const option = optionOf(printConfig.printOptions, print ?? null) ?? null;
  const nameOf = (code: string) =>
    faceName(template.printAreas, surfaces.order, code as (typeof surfaces.order)[number]);
  const leastDpi = printDpi(template.minDpi);
  const sheets = blankSheets(surfaces, { kind, leastDpi }, option, nameOf);

  const [fonts, srgb] = await Promise.all([loadTextFonts(), loadRgbProfile()]);
  if (!fonts) throw new Error("The template's fonts did not load");
  const chrome = readChromeColors();
  const style = {
    ink: paperInk() || BLACK,
    guides: { product: chrome.product || BLACK, area: chrome.area || BLACK },
  };
  const map = {
    title: design.name.trim() || template.name,
    choice: option ? printChoiceText(option.methodName, option.printLayout, kind) : null,
    kind,
    surfaces,
    rules: option,
    sheets,
    nameOf,
  };
  const mapSize = { widthMm: BLANK_MAP_MM.width, heightMm: BLANK_MAP_MM.height };
  const pdf = await buildTextPdf(
    fonts,
    srgb,
    async (text) => {
      const pages = [
        pageOf(mapSize, text, (ctx) => drawBlankMap(ctx, map, style, FILL_FACE_LABEL)),
        ...sheets.map((sheet) =>
          pageOf(sheet, text, (ctx) => drawBlankSheet(ctx, sheet, style), GUIDES_LAYER),
        ),
      ];
      return pages.every((page) => page !== null) ? pages : null;
    },
    `Khuôn trống: ${map.title}`,
  );
  if (!pdf) throw new Error("The template holds something a PDF cannot say");
  return pdf;
}

/** Makes the blank template and hands it to the browser's download. */
export async function downloadBlankTemplate(services: Services) {
  const pdf = await blankTemplatePdf(services);
  const name = fileSlug(services.design.name) || "san-pham";
  saveFile([pdf as Uint8Array<ArrayBuffer>], "application/pdf", `khuon-trong-${name}.pdf`);
}
