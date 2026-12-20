import type { PDFFont } from "pdf-lib";

import { fontSizePx } from "../render/fonts";
import type { TextSetter } from "./pdf-canvas";
import { srgbColorSpace } from "./pdfx";
import { addVectorArt, resourceDict, type VectorPage } from "./vector-page";

/** The brief's text faces: a sans with the Vietnamese letters, regular and bold (TrueType bytes). */
export type BriefFonts = { regular: Uint8Array; bold: Uint8Array };

/** Font resource names on every page: `/VFr` regular, `/VFb` bold. */
const FONT_NAMES = { regular: "VFr", bold: "VFb" } as const;

const SAVE_OPTIONS = { useObjectStreams: false } as const;

type Fontkit = typeof import("fontkit");

/**
 * pdf-lib's `registerFontkit` expects the fontkit 1 subset API (`encodeStream()` emitting `data` / `end`); fontkit 2,
 * the one this app ships, encodes a subset in one `encode()`. The fonts it creates get a subset that speaks both.
 */
function pdfLibFontkit(fontkit: Fontkit) {
  return {
    create(bytes: Uint8Array) {
      const font = fontkit.create(bytes as Buffer);
      if (!("createSubset" in font)) return font;
      const createSubset = font.createSubset.bind(font);
      return Object.assign(Object.create(font) as typeof font, {
        createSubset() {
          const subset = createSubset();
          return Object.assign(subset, {
            encodeStream() {
              const handlers: Partial<Record<"data" | "end" | "error", (value?: unknown) => void>> =
                {};
              const stream = {
                on(event: "data" | "end" | "error", handler: (value?: unknown) => void) {
                  handlers[event] = handler;
                  return stream;
                },
              };
              queueMicrotask(() => {
                try {
                  handlers.data?.(subset.encode());
                  handlers.end?.();
                } catch (error) {
                  handlers.error?.(error);
                }
              });
              return stream;
            },
          });
        },
      });
    },
  };
}

/** A canvas font string's weight: bold from 600 (`700 3.2px sans-serif`, `bold …`). */
const isBold = (font: string) => /(^|\s)(bold|[6-9]00)(\s|$)/.test(font);

/**
 * The design brief as a PDF whose text is text: `draw` records each page through a recorder given the text setter
 * (`createPdfCanvas(…, setter)`), the fonts are embedded as subsets of the letters used, the colours are sRGB as on
 * the print file. Null when a page holds something the recorder cannot write (the caller then rasterises the brief).
 */
export async function buildBriefPdf(
  fonts: BriefFonts,
  srgbProfile: Uint8Array,
  widthMm: number,
  heightMm: number,
  draw: (text: TextSetter) => Promise<VectorPage[] | null>,
): Promise<Uint8Array | null> {
  const lib = await import("pdf-lib");
  const fontkit = await import("fontkit");
  const pdf = await lib.PDFDocument.create();
  // pdf-lib types its own fontkit 1 interface; fontkit 2's fonts answer every call it makes (subsets through the shim).
  pdf.registerFontkit(
    pdfLibFontkit(fontkit) as unknown as Parameters<typeof pdf.registerFontkit>[0],
  );
  // No `ccmp`: it splits a precomposed Vietnamese letter ("ị") into a base and a mark, whose text then reads back as
  // "i" - a printer searching "Địa" would not find it. Noto Sans draws every precomposed letter itself.
  const embed = (bytes: Uint8Array) =>
    pdf.embedFont(bytes, { subset: true, features: { ccmp: false } });
  const faces: Record<keyof BriefFonts, PDFFont> = {
    regular: await embed(fonts.regular),
    bold: await embed(fonts.bold),
  };
  const held = {
    regular: new Set(faces.regular.getCharacterSet()),
    bold: new Set(faces.bold.getCharacterSet()),
  };
  const setter: TextSetter = (text, font) => {
    const weight = isBold(font) ? "bold" : "regular";
    const face = faces[weight];
    // A letter the face does not hold would come out as a box: outlines (or the raster) instead.
    for (const char of text) if (!held[weight].has(char.codePointAt(0) ?? 0)) return null;
    return {
      name: FONT_NAMES[weight],
      hex: face.encodeText(text).toString(),
      advance: face.widthOfTextAtSize(text, fontSizePx(font)),
    };
  };
  const pages = await draw(setter);
  if (pages === null) return null;
  const srgb = srgbColorSpace(pdf, lib, srgbProfile);
  const mmToPt = 72 / 25.4;
  for (const art of pages) {
    const page = pdf.addPage([widthMm * mmToPt, heightMm * mmToPt]);
    await addVectorArt(pdf, lib, page, srgb, art);
    const fontsDict = resourceDict(pdf, lib, page, "Font");
    fontsDict.set(lib.PDFName.of(FONT_NAMES.regular), faces.regular.ref);
    fontsDict.set(lib.PDFName.of(FONT_NAMES.bold), faces.bold.ref);
  }
  return pdf.save(SAVE_OPTIONS);
}
