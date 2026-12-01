import type { PDFDocument as PdfDocument, PDFPage, PDFRef } from "pdf-lib";

import type { PathCmd } from "../geometry/types";
import { mmToPt } from "../geometry/units";
import type { Guide } from "../surfaces/types";
import type { PrintAreaCode } from "../template/schema";
import { pathToPdf } from "./pdf-path";
import {
  asPdf16,
  makePdfx,
  srgbColorSpace,
  tagSrgb,
  type PdfxInfo,
  type PrintProfiles,
} from "./pdfx";
import { addVectorArt, resourceDict, type VectorPage } from "./vector-page";

/** A horizontal slice of a page's raster, as a PNG of its own `heightPx` rows (`printBands`). */
export type PrintBand = { png: Uint8Array; heightPx: number };

/** The two lines of the 2D template, on the file's non-printing layer (owner decision 2026-12-01). */
export type PrintGuideKind = Guide["kind"];

/** A guide line on the non-printing layer, in the raster's flat mm. */
export type PrintGuide = { kind: PrintGuideKind; path: PathCmd[] };

/** The name of the non-printing layer that carries the product's and the print area's outlines. */
export const GUIDES_LAYER_NAME = "Đường thân sản phẩm và vùng in (không in)";

/**
 * One print area of the design file: its artwork at its true size, on a page exactly the area's
 * bounding box (BE `PrintFileGeometry`: one page per print area, the page the area's size). No
 * bleed, die line, glue flap or white underlay: the producer builds those (docs 12 §3).
 */
export type PrintPage = {
  code: PrintAreaCode;
  /** The print area's bounding box, in mm: the page, and the raster covers all of it. */
  widthMm: number;
  heightMm: number;
  /**
   * The raster, top to bottom (one band, or several where a canvas could not hold the whole page):
   * each spans the page's width and a share of its height in proportion to its rows. Unused (and
   * may be empty) when the page has `vector` art.
   */
  bands: PrintBand[];
  /** The artwork as vectors, each element on its own layer: drawn instead of `bands`. */
  vector?: VectorPage;
  /** The product's and the print area's outlines (`PrintSurface.guides()`), in the page's flat mm. */
  guides: PrintGuide[];
};

/** The whole design file: its pages, the profiles it embeds and what identifies it. */
export type PrintJob = PdfxInfo & { profiles: PrintProfiles; pages: PrintPage[] };

/** The guides' optional-content tag in a page's `/Properties`. */
const GUIDES_TAG = "OCGuides";
const GUIDE_LINE_PT = 0.5;
/** The product's line gray (dashed), the print area's red (solid), as the studio draws them. */
const GUIDE_CMYK: Record<PrintGuideKind, number[]> = {
  product: [0, 0, 0, 0.5],
  area: [0, 1, 1, 0],
};
const GUIDE_DASH: Record<PrintGuideKind, number[]> = { product: [4, 2], area: [] };
/** ISO A4 portrait, in mm: the default sheet page. */
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
/** Coordinates are written to 1/10000 pt (~3.5 nm): exact for printing, and short in the stream. */
const COORDINATE_SCALE = 1e4;

/**
 * Plain objects, no object streams: older prepress tools that cannot open compressed object streams
 * still read the file.
 */
const SAVE_OPTIONS = { useObjectStreams: false } as const;

type PdfLib = typeof import("pdf-lib");

/** Appends a page `widthMm × heightMm` (in pt) with `png` stretched over all of it. */
async function addPngPage(
  pdf: PdfDocument,
  png: Uint8Array,
  widthMm: number,
  heightMm: number,
): Promise<PDFPage> {
  const [width, height] = [mmToPt(widthMm), mmToPt(heightMm)];
  const page = pdf.addPage([width, height]);
  page.drawImage(await pdf.embedPng(png), { x: 0, y: 0, width, height });
  return page;
}

/**
 * A page `widthMm × heightMm` (in pt): MediaBox, BleedBox and TrimBox all the print area's box. The
 * artwork is the page's vectors, else its bands stacked from the top, each as wide as the page and
 * as tall as its share of the rows; bands meet edge to edge and never cover each other, so every
 * row is painted once (`BandRows`). Returns the page and the optional-content groups of its layers.
 */
async function addPrintPage(
  pdf: PdfDocument,
  lib: PdfLib,
  srgb: PDFRef,
  { bands, vector, widthMm, heightMm }: PrintPage,
): Promise<{ page: PDFPage; layers: PDFRef[] }> {
  const [width, height] = [mmToPt(widthMm), mmToPt(heightMm)];
  const page = pdf.addPage([width, height]);
  page.setBleedBox(0, 0, width, height);
  page.setTrimBox(0, 0, width, height);

  if (vector) return { page, layers: await addVectorArt(pdf, lib, page, srgb, vector) };
  const rows = bands.reduce((sum, band) => sum + band.heightPx, 0);
  let top = 0;
  for (const band of bands) {
    const share = (height * band.heightPx) / rows;
    const image = await pdf.embedPng(band.png);
    await tagSrgb(pdf, lib, image, srgb);
    // PDF y grows upwards: a band's bottom edge is the page height less its top and its height.
    page.drawImage(image, { x: 0, y: height - top - share, width, height: share });
    top += share;
  }
  return { page, layers: [] };
}

/**
 * The design file (PDF/X-4, ISO 15930-7, `PRINT_READY`): one page per print area, each its artwork
 * at true size over the area's box (sRGB, converted by the RIP to the OutputIntent), with the
 * product's and the area's outlines on a layer that is off, so never printed (docs 12 §3).
 */
export async function buildPrintPdf(job: PrintJob): Promise<Uint8Array> {
  const { pages, profiles } = job;
  if (pages.length === 0) throw new Error("A print PDF needs at least one page");
  const lib = await import("pdf-lib");
  const { PDFDocument, PDFHexString, PDFName, PDFNumber, PDFOperator, PDFOperatorNames } = lib;

  const pdf = await PDFDocument.create();
  makePdfx(pdf, lib, job, profiles.output);
  const { context } = pdf;
  const srgb = srgbColorSpace(pdf, lib, profiles.rgb);
  // The guides' layer is listed but off in the default configuration: viewers can show it, and a
  // PDF/X RIP (which prints the default configuration) leaves it out. The artwork's layers are on.
  const hasGuides = pages.some((page) => page.guides.length > 0);
  const guidesLayer = hasGuides
    ? context.register(context.obj({ Type: "OCG", Name: PDFHexString.fromText(GUIDES_LAYER_NAME) }))
    : null;
  const artLayers: PDFRef[] = [];

  const num = (value: number) =>
    PDFNumber.of(Math.round(value * COORDINATE_SCALE) / COORDINATE_SCALE);
  const op = PDFOperator.of;
  const names = PDFOperatorNames;
  const pathOperators = {
    m: names.MoveTo,
    l: names.LineTo,
    c: names.AppendBezierCurve,
    h: names.ClosePath,
  };
  const pathOps = (path: PathCmd[], heightMm: number) =>
    pathToPdf(path, heightMm).map(({ op: name, args }) => op(pathOperators[name], args.map(num)));

  for (const printPage of pages) {
    const { bands, vector, heightMm, guides } = printPage;
    if (bands.length === 0 && !vector) throw new Error("A print page needs its raster");
    const { page, layers } = await addPrintPage(pdf, lib, srgb, printPage);
    artLayers.push(...layers);

    if (guidesLayer && guides.length > 0) {
      // `/Resources /Properties` is not created on demand by pdf-lib.
      resourceDict(pdf, lib, page, "Properties").set(PDFName.of(GUIDES_TAG), guidesLayer);
      page.pushOperators(
        op(names.BeginMarkedContentSequence, [PDFName.of("OC"), PDFName.of(GUIDES_TAG)]),
        op(names.PushGraphicsState),
        op(names.SetLineWidth, [num(GUIDE_LINE_PT)]),
        ...guides.flatMap(({ kind, path }) => [
          op(names.StrokingColorCmyk, GUIDE_CMYK[kind].map(num)),
          op(names.SetLineDashPattern, [context.obj(GUIDE_DASH[kind]), num(0)]),
          ...pathOps(path, heightMm),
          op(names.StrokePath),
        ]),
        op(names.PopGraphicsState),
        op(names.EndMarkedContent),
      );
    }
  }
  const layers = [...artLayers, ...(guidesLayer ? [guidesLayer] : [])];
  if (layers.length > 0) {
    pdf.catalog.set(
      PDFName.of("OCProperties"),
      context.obj({
        OCGs: layers,
        D: {
          Name: PDFHexString.fromText("Mặc định"),
          Order: layers,
          ...(guidesLayer ? { OFF: [guidesLayer] } : {}),
        },
      }),
    );
  }
  return asPdf16(await pdf.save(SAVE_OPTIONS));
}

/**
 * A sheet of `pngs`, one page each, `widthMm × heightMm` (A4 portrait by default), every picture over
 * its whole page: the design brief, rasterised by the caller at the page's aspect ratio.
 */
export async function buildSheetPdf(
  pngs: Uint8Array | Uint8Array[],
  widthMm = A4_WIDTH_MM,
  heightMm = A4_HEIGHT_MM,
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (const png of Array.isArray(pngs) ? pngs : [pngs])
    await addPngPage(pdf, png, widthMm, heightMm);
  return pdf.save(SAVE_OPTIONS);
}
