import type { PDFDict, PDFDocument, PDFPage, PDFRef } from "pdf-lib";

import type { VectorForm } from "./pdf-canvas";
import { tagSrgb } from "./pdfx";

/**
 * A page's artwork as vectors (`createPdfCanvas`'s `VectorArt`), its images already encoded as PNG:
 * content in page space naming `/VCs`, `/VGs<i>`, `/VIm<i>`, `/VFm<i>` and `/VL<i>`.
 */
export type VectorPage = {
  content: string;
  images: Uint8Array[];
  alphas: number[];
  layers: string[];
  forms: VectorForm[];
};

type PdfLib = typeof import("pdf-lib");

/** A page's `/Resources` sub-dictionary `key`, created when the page has none yet. */
export function resourceDict(pdf: PDFDocument, lib: PdfLib, page: PDFPage, key: string): PDFDict {
  const { Resources: resources } = page.node.normalizedEntries();
  const existing = resources.lookupMaybe(lib.PDFName.of(key), lib.PDFDict);
  if (existing) return existing;
  const created = pdf.context.obj({});
  resources.set(lib.PDFName.of(key), created);
  return created;
}

/** Lists the file's layers, all on, so that a design program shows them by name and can switch them off. */
export function listLayers(pdf: PDFDocument, lib: PdfLib, layers: PDFRef[]): void {
  if (layers.length === 0) return;
  pdf.catalog.set(
    lib.PDFName.of("OCProperties"),
    pdf.context.obj({
      OCGs: layers,
      D: { Name: lib.PDFHexString.fromText("Mặc định"), Order: layers },
    }),
  );
}

/**
 * Puts `art` on `page` as a content stream of its own (so it comes before anything drawn after
 * it): its images (tagged sRGB), its forms, its alphas, the sRGB colour space and one optional-content group
 * per layer, on by default. Returns the layers' groups, in order, for the catalog's `/OCProperties`.
 */
export async function addVectorArt(
  pdf: PDFDocument,
  lib: PdfLib,
  page: PDFPage,
  srgb: PDFRef,
  art: VectorPage,
): Promise<PDFRef[]> {
  const { context } = pdf;
  const { PDFName, PDFHexString } = lib;
  const xObjects = resourceDict(pdf, lib, page, "XObject");
  for (const [i, png] of art.images.entries()) {
    const image = await pdf.embedPng(png);
    await tagSrgb(pdf, lib, image, srgb);
    xObjects.set(PDFName.of(`VIm${i}`), image.ref);
  }
  const states = resourceDict(pdf, lib, page, "ExtGState");
  art.alphas.forEach((alpha, i) => {
    states.set(
      PDFName.of(`VGs${i}`),
      context.register(context.obj({ Type: "ExtGState", ca: alpha, CA: alpha })),
    );
  });
  resourceDict(pdf, lib, page, "ColorSpace").set(PDFName.of("VCs"), srgb);
  // PDF/X wants a form to name its own resources, not to read the page's.
  const formResources = context.obj({ ExtGState: states, ColorSpace: { VCs: srgb } });
  art.forms.forEach(({ content, bbox, group }, i) => {
    const form = context.flateStream(content, {
      Type: "XObject",
      Subtype: "Form",
      BBox: bbox,
      Resources: formResources,
      ...(group ? { Group: { Type: "Group", S: "Transparency", I: true } } : {}),
    });
    xObjects.set(PDFName.of(`VFm${i}`), context.register(form));
  });
  const properties = resourceDict(pdf, lib, page, "Properties");
  const layers = art.layers.map((name, i) => {
    const ref = context.register(context.obj({ Type: "OCG", Name: PDFHexString.fromText(name) }));
    properties.set(PDFName.of(`VL${i}`), ref);
    return ref;
  });
  page.node.addContentStream(context.register(context.flateStream(art.content)));
  return layers;
}
