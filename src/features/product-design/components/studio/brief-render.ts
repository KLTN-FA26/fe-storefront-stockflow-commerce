import {
  BRIEF_PAGE_MM,
  briefPages,
  buildBriefPdf,
  buildSheetPdf,
  createPdfCanvas,
  drawBriefPage,
  mmToPt,
  mmToPx,
  type BriefCtx,
  type BriefFonts,
  type BriefImages,
  type BriefStyle,
  type DesignBrief,
  type VectorPage,
} from "../../engine";
import { canvasOf, EXPORT_MESSAGES, ExportError, pngOf } from "./export-canvas";
import type { PreviewDeps } from "./preview-export";
import { pngOfSource } from "./print-vector";
import { paintSurface, readChromeColors } from "./studio-paint";

/** The brief's raster: sharp enough to read and print, small enough to send. */
const BRIEF_DPI = 150;
/** Each area's artwork on the brief: about 150 DPI at the size it is drawn there. */
const ART_PX_PER_MM = 6;
/**
 * The letterhead's logo, square: 20 mm on the page (`drawBriefPage`) at about 300 DPI. The file is far larger, and
 * the brief written as a PDF embeds its images at their own size.
 */
const LOGO_PX = 240;

async function decode(png: Uint8Array, sidePx?: number): Promise<ImageBitmap | undefined> {
  if (typeof createImageBitmap !== "function") return undefined;
  try {
    const blob = new Blob([png as Uint8Array<ArrayBuffer>], { type: "image/png" });
    return await (sidePx
      ? createImageBitmap(blob, {
          resizeWidth: sidePx,
          resizeHeight: sidePx,
          resizeQuality: "high",
        })
      : createImageBitmap(blob));
  } catch {
    // The brief is still complete without the picture: its overview leaves the frame empty.
    return undefined;
  }
}

/** The brief's text faces (`public/print/fonts`, see its README); none when they cannot be read. */
async function loadFonts(): Promise<BriefFonts | null> {
  try {
    const [regular, bold] = await Promise.all(
      ["/print/fonts/NotoSans-Regular.ttf", "/print/fonts/NotoSans-Bold.ttf"].map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      }),
    );
    return regular && bold ? { regular, bold } : null;
  } catch {
    return null;
  }
}

/** The company's logo for the brief's letterhead (`public/logo.png`); none when it cannot be read. */
async function loadLogo(): Promise<ImageBitmap | undefined> {
  try {
    const response = await fetch("/logo.png");
    return response.ok ? decode(new Uint8Array(await response.arrayBuffer()), LOGO_PX) : undefined;
  } catch {
    return undefined;
  }
}

/** The brief's pages as vectors with real text, in mm on the page; null where a page cannot be written so. */
async function vectorPages(
  brief: DesignBrief,
  style: BriefStyle,
  images: BriefImages,
  text: Parameters<typeof createPdfCanvas>[3],
): Promise<VectorPage[] | null> {
  // Page mm to pt, y up from the page's foot.
  const k = mmToPt(1);
  const base = [k, 0, 0, -k, 0, BRIEF_PAGE_MM.height * k] as const;
  const pages = briefPages(brief);
  const out: VectorPage[] = [];
  for (let index = 0; index < pages.length; index++) {
    // No outlines: a run the text fonts cannot set marks the page unsupported, and the brief is rasterised.
    const recorder = createPdfCanvas(base, () => null, "art", text);
    drawBriefPage(recorder.ctx as BriefCtx, brief, pages, index, 1, style, images);
    const art = recorder.finish();
    if (art.unsupported !== undefined) return null;
    const pngs: Uint8Array[] = [];
    for (const source of art.images) pngs.push(await pngOfSource(source));
    const { content, alphas, layers, forms } = art;
    out.push({ content, images: pngs, alphas, layers, forms });
  }
  return out;
}

/** The brief's pages as PNG bytes at {@link BRIEF_DPI}: the fallback when it cannot be written as text. */
async function rasterPages(
  brief: DesignBrief,
  style: BriefStyle,
  images: BriefImages,
): Promise<Uint8Array[]> {
  const pxPerMm = mmToPx(1, BRIEF_DPI);
  const pages = briefPages(brief);
  const out: Uint8Array[] = [];
  for (let index = 0; index < pages.length; index++) {
    const canvas = canvasOf(
      Math.round(BRIEF_PAGE_MM.width * pxPerMm),
      Math.round(BRIEF_PAGE_MM.height * pxPerMm),
    );
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ExportError(EXPORT_MESSAGES.canvas);
    drawBriefPage(ctx, brief, pages, index, pxPerMm, style, images);
    try {
      out.push(await pngOf(canvas));
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
  return out;
}

/**
 * The design brief as a PDF, A4 landscape: the overview with the 3D `preview`, each print area's flat artwork with
 * its guides and numbered elements, the colours, the notes and sign-off. Its text is text (Noto Sans, embedded), so
 * the printer can select, copy and search it; the pictures are images. Where that cannot be done (the fonts do not
 * load, a colour or a letter the PDF cannot set) the pages are rasterised as before. `ink` is the text colour (the
 * theme's darkest ink); the guides take the editor's own colours; `srgb` is the profile of the print file's colours.
 */
export async function renderDesignBrief(
  deps: PreviewDeps,
  brief: DesignBrief,
  preview: Uint8Array,
  ink: string,
  srgb: Uint8Array,
): Promise<Uint8Array> {
  const chrome = readChromeColors();
  const style = {
    ink,
    guides: { product: chrome.product, area: chrome.area },
  };
  const previewImage = await decode(preview);
  const logo = await loadLogo();
  const arts = new Map<string, HTMLCanvasElement>();
  for (const area of brief.areas) {
    const canvas = document.createElement("canvas");
    paintSurface(canvas, deps, area.surface.code, "print", ART_PX_PER_MM);
    arts.set(area.code, canvas);
  }
  const images: BriefImages = {
    ...(previewImage ? { preview: previewImage } : {}),
    ...(logo ? { logo } : {}),
    art: (code) => arts.get(code),
  };
  try {
    const fonts = await loadFonts();
    const { width, height } = BRIEF_PAGE_MM;
    const asText = fonts
      ? await buildBriefPdf(fonts, srgb, width, height, (text) =>
          vectorPages(brief, style, images, text),
        )
      : null;
    return asText ?? (await buildSheetPdf(await rasterPages(brief, style, images), width, height));
  } finally {
    previewImage?.close();
    logo?.close();
    for (const canvas of arts.values()) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
