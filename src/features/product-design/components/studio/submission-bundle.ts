import { formatDateTime } from "@/lib/format";

import {
  areaFramedSet,
  buildDesignBrief,
  buildPrintPdf,
  mmToPx,
  printDpi,
  type Background,
  type CustomizationTemplate,
  type DesignDocument,
  type ElementSizer,
  type FontRegistry,
  type PreflightReport,
  type PrintPage,
  type SurfaceSet,
} from "../../engine";
import { gapClip, printFrames, type FrameRules } from "../../engine/surfaces/print-frames";
import type { PrintSurface } from "../../engine/surfaces/types";
import { ExportError } from "./export-canvas";
import type { ExportRenderer } from "./export-renderer";
import { loadPrintProfiles } from "./print-profiles";

export type BundleRole = "CUSTOMER_PREVIEW" | "PRINT_READY" | "TECHNICAL_SPEC";
export type SubmissionBundle = Record<
  BundleRole,
  { name: string; type: string; bytes: Uint8Array }
>;
export type BundleStep = "preview" | "print" | "spec";

/** The BE takes a design file up to 50 MiB (`FileCategory.DESIGN_RENDER`, multipart 50 MB, SD-14). */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

const ALL_FILES: readonly BundleRole[] = ["CUSTOMER_PREVIEW", "PRINT_READY", "TECHNICAL_SPEC"];

const TOO_LARGE = "File in lớn hơn 50 MB, hãy bớt ảnh hoặc giảm độ phân giải.";

/** A file the BE would refuse with 413 is refused here, before any upload. */
function assertWithinLimit(
  bundle: SubmissionBundle,
  uploaded: readonly BundleRole[],
  limit: number,
) {
  if (uploaded.some((file) => bundle[file].bytes.length > limit)) {
    throw new ExportError(TOO_LARGE);
  }
}

/** Spec §9: the preview is 1600 × 1600; the print raster is `printDpi(minDpi)` = `max(minDpi, 300)`. */
const PREVIEW_PX = 1600;

/** One macrotask: lets the screen paint (and stay responsive) between heavy steps. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * The three files of a submission (spec §6.4), drawn from plain inputs: the customer preview PNG,
 * the design file (`PRINT_READY`, PDF/X-4: one page per print area, the page the area's own box, at
 * `max(minDpi, 300)` DPI: its artwork as vectors, each element on its own layer, where the page
 * allows, else its raster; the product's and the area's outlines on a layer that is off — no bleed,
 * die line, glue flap, flat sheet or white underlay, the producer builds those, docs 12 §3) and the
 * design brief (the TECHNICAL_SPEC file: what the customer meant, element by element).
 * `onStep` says where the work is (`fraction` 0–1 within the step). The renderer lets go of the
 * print images when the print step ends, however it ends.
 */
/**
 * The page's bleed and the solid background painted out to it (none for a pattern or no background), but for the gap a
 * print all round leaves on a plastic cup.
 */
function bleedOf(
  { bleedMm, printRules, template }: Parameters<typeof buildSubmissionBundle>[0],
  surface: PrintSurface,
  background: Background | undefined,
): Partial<PrintPage> {
  if (!bleedMm) return {};
  if (background?.kind !== "color") return { bleedMm };
  const [r, g, b] = [1, 3, 5].map(
    (at) => Number.parseInt(background.color.slice(at, at + 2), 16) / 255,
  );
  const frames = printRules ? printFrames(printRules, surface, template.model.kind) : null;
  const bleedArea = frames && gapClip(surface, frames, bleedMm);
  return { bleedMm, bleedFill: [r!, g!, b!], ...(bleedArea ? { bleedArea } : {}) };
}

export async function buildSubmissionBundle(input: {
  name: string;
  /** The design's version, named in the design brief. */
  version: number;
  document: DesignDocument;
  template: CustomizationTemplate;
  surfaces: SurfaceSet;
  /** How big each element is, and the fonts by code: the design brief measures with them. */
  sizer: ElementSizer;
  fonts: FontRegistry;
  report: PreflightReport;
  checksum: string;
  renderer: ExportRenderer;
  onStep?: (step: BundleStep, fraction: number) => void;
  /** "Hủy": ends the preview's wait for the 3D model at once (rejects with the signal's reason). */
  signal?: AbortSignal;
  /** The files that will be uploaded (default all): only these are held to the size limit. */
  uploading?: readonly BundleRole[];
  /** Test seam: the largest file the BE takes (`MAX_FILE_BYTES`). */
  maxFileBytes?: number;
  /** FE-02 §A6: the chosen print option's bleed: every page's BleedBox reaches this far past its TrimBox. */
  bleedMm?: number;
  /** The chosen print option's rules: where it prints round a cup. */
  printRules?: FrameRules;
  /** "In lụa · Một mặt": the chosen print option, named on the design brief's overview. */
  printChoice?: string;
}): Promise<SubmissionBundle> {
  const { name, document, template, surfaces, report, checksum, renderer, onStep, signal } = input;

  onStep?.("preview", 0);
  const preview = await (signal
    ? renderer.preview(PREVIEW_PX, signal)
    : renderer.preview(PREVIEW_PX));

  onStep?.("print", 0);
  const pxPerMm = mmToPx(1, printDpi(template.minDpi));
  const profiles = await loadPrintProfiles();
  const createdAt = new Date();
  const title = name.trim() || template.name;
  const framed = areaFramedSet(surfaces);
  const pages: PrintPage[] = [];
  try {
    for (const [i, code] of surfaces.order.entries()) {
      onStep?.("print", i / surfaces.order.length);
      await breathe();
      const surface = framed.byCode[code]!;
      // Vectors, each element on its own layer, where the page allows; else the raster.
      const vector = await renderer.printVector(code, document, pxPerMm);
      const bands = vector ? [] : await renderer.printSurface(code, document, pxPerMm);
      const { width: widthMm, height: heightMm } = surface.flatBounds;
      pages.push({
        code,
        widthMm,
        heightMm,
        bands,
        ...(vector ? { vector } : {}),
        guides: surface.guides(),
        ...bleedOf(input, surface, document.surfaces[code]?.background),
      });
    }
  } finally {
    renderer.release();
  }
  onStep?.("print", 1);
  await breathe();
  const printReady = await buildPrintPdf({
    title,
    // The same design exports to the same file id (trailer /ID, XMP DocumentID).
    documentId: checksum.slice(0, 32),
    createdAt,
    profiles,
    pages,
  });

  onStep?.("spec", 0);
  // The design brief: what the producer prepresses from, beside the print file.
  const brief = buildDesignBrief({
    title,
    template,
    surfaces,
    document,
    report,
    sizer: input.sizer,
    fonts: input.fonts,
    version: input.version,
    exportedAt: formatDateTime(createdAt.toISOString()),
    checksum,
    ...(input.printChoice ? { printChoice: input.printChoice } : {}),
  });
  const spec = await renderer.designBrief(brief, preview, profiles.rgb);
  await breathe();

  const bundle: SubmissionBundle = {
    CUSTOMER_PREVIEW: { name: "preview.png", type: "image/png", bytes: preview },
    PRINT_READY: { name: "print-ready.pdf", type: "application/pdf", bytes: printReady },
    TECHNICAL_SPEC: { name: "technical-spec.pdf", type: "application/pdf", bytes: spec },
  };
  assertWithinLimit(bundle, input.uploading ?? ALL_FILES, input.maxFileBytes ?? MAX_FILE_BYTES);
  return bundle;
}
