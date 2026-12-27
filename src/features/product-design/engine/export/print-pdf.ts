import type { PDFDocument as PdfDocument, PDFPage, PDFRef } from "pdf-lib";

import type { PathCmd } from "../geometry/types";
import { mmToPt } from "../geometry/units";
import type { Guide } from "../surfaces/types";
import type { PrintAreaCode } from "../template/schema";
import { pathBounds, pathToPdf } from "./pdf-path";
import {
  asPdf16,
  makePdfx,
  srgbColorSpace,
  tagSrgb,
  type PdfxInfo,
  type PrintProfiles,
} from "./pdfx";
import { addVectorArt, listLayers, resourceDict, type VectorPage } from "./vector-page";

/** A horizontal slice of a page's raster, as a PNG of its own `heightPx` rows (`printBands`). */
export type PrintBand = { png: Uint8Array; heightPx: number };

/** The two lines of the 2D template, on the file's non-printing layer (owner decision 2026-12-01). */
export type PrintGuideKind = Guide["kind"];

/** A guide line on the non-printing layer, in the raster's flat mm. */
export type PrintGuide = { kind: PrintGuideKind; path: PathCmd[] };

/** The name of the non-printing layer that carries the product's and the print area's outlines. */
export const GUIDES_LAYER_NAME = "Đường thân sản phẩm và vùng in (không in)";

/**
 * One print area of the design file: its artwork at its true size, the page's TrimBox exactly the
 * area's bounding box (BE `PrintFileGeometry`: one page per print area, its trim the area's size).
 * The page itself (MediaBox) reaches round the product's outline with a margin, so the guides show
 * whole. No bleed, die line, glue flap or white underlay: the producer builds those (docs 12 §3).
 */
export type PrintPage = {
  code: PrintAreaCode;
  /** The print area's bounding box, in mm: the page's TrimBox, and the raster covers all of it. */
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
  /**
   * FE-02 §A6: how far the BleedBox reaches past the TrimBox on every side, in mm (the print option's `bleedMm`);
   * 0 or absent = the BleedBox is the TrimBox.
   */
  bleedMm?: number;
  /** The surface's solid background, painted out to the BleedBox under the artwork; absent = nothing there. */
  bleedFill?: readonly [r: number, g: number, b: number];
  /** Where that background goes instead of the whole BleedBox, in flat mm: a print with a gap round the cup. */
  bleedArea?: readonly PathCmd[];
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
/** White round the product's outline (and the print area) on the page, so the file reads at a glance. */
export const PAGE_MARGIN_MM = 5;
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
 * The page round a print area, in pt: the area's box and every guide (the product's outline reaches
 * past the area by its unprinted bands) with `PAGE_MARGIN_MM` of white, as `[x, y, width, height]` in
 * the area's own PDF space — the area's box is `(0, 0)`–`(width, height)`, so the page may start below
 * zero and nothing drawn on the area moves.
 */
export function pageBoxPt(widthMm: number, heightMm: number, guides: readonly PrintGuide[]) {
  let [x0, y0, x1, y1] = [0, 0, widthMm, heightMm];
  for (const { path } of guides) {
    const b = pathBounds(path);
    [x0, y0] = [Math.min(x0, b.x), Math.min(y0, b.y)];
    [x1, y1] = [Math.max(x1, b.x + b.width), Math.max(y1, b.y + b.height)];
  }
  const m = PAGE_MARGIN_MM;
  // Flat mm grow downwards, PDF y upwards: the flat top `y0` is the PDF top `heightMm − y0`.
  return [
    mmToPt(x0 - m),
    mmToPt(heightMm - y1 - m),
    mmToPt(x1 - x0 + 2 * m),
    mmToPt(y1 - y0 + 2 * m),
  ] as const;
}

/** The MediaBox: the page round the guides, grown to hold the BleedBox when the bleed reaches past it. */
export function mediaBoxPt(
  box: readonly [number, number, number, number],
  bleed: number,
  width: number,
  height: number,
) {
  const [x, y, w, h] = box;
  const x0 = Math.min(x, -bleed);
  const y0 = Math.min(y, -bleed);
  const x1 = Math.max(x + w, width + bleed);
  const y1 = Math.max(y + h, height + bleed);
  return [x0, y0, x1 - x0, y1 - y0] as const;
}

/**
 * A page whose TrimBox is the print area's box `widthMm × heightMm` (in pt) at the origin, whose BleedBox is that box
 * grown by `bleedMm` on every side (FE-02 §A6; the trim itself without one), and whose MediaBox (`pageBoxPt`) holds
 * the guides with a margin and the BleedBox. The artwork is the page's
 * vectors, else its bands stacked from the top, each as wide as the area and as tall as its share of
 * the rows; bands meet edge to edge and never cover each other, so every row is painted once
 * (`BandRows`). Returns the page and the optional-content groups of its layers.
 */
async function addPrintPage(
  pdf: PdfDocument,
  lib: PdfLib,
  srgb: PDFRef,
  { bands, vector, widthMm, heightMm, guides, bleedMm = 0, bleedFill, bleedArea }: PrintPage,
): Promise<{ page: PDFPage; layers: PDFRef[] }> {
  const [width, height] = [mmToPt(widthMm), mmToPt(heightMm)];
  const bleed = mmToPt(bleedMm);
  const page = pdf.addPage([width, height]);
  page.setMediaBox(...mediaBoxPt(pageBoxPt(widthMm, heightMm, guides), bleed, width, height));
  page.setBleedBox(-bleed, -bleed, width + 2 * bleed, height + 2 * bleed);
  page.setTrimBox(0, 0, width, height);
  // The background reaches the BleedBox (FE-02 §A6), under the artwork that stops at the trim.
  if (bleed > 0 && bleedFill) {
    const color = lib.rgb(...bleedFill);
    if (bleedArea) {
      // Flat mm grow downwards from the page's top left corner, as an SVG path does.
      const path = bleedArea.map((cmd) => ("x" in cmd ? `${cmd.c}${cmd.x},${cmd.y}` : cmd.c));
      page.drawSvgPath(path.join(""), { x: 0, y: height, scale: mmToPt(1), color });
    } else {
      page.drawRectangle({
        x: -bleed,
        y: -bleed,
        width: width + 2 * bleed,
        height: height + 2 * bleed,
        color,
      });
    }
  }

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
  // Every layer is on in the default configuration, the guides' too: a browser's PDF viewer has no
  // layer panel, and the file is read for its product and print-area lines. The layer is named "không
  // in" for the press to turn off (PDF/X-4 forbids the auto-state that would hide it when printing).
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
  listLayers(pdf, lib, [...artLayers, ...(guidesLayer ? [guidesLayer] : [])]);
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
