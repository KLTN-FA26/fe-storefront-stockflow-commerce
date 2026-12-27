import type { PDFDocument, PDFPage, PDFRef } from "pdf-lib";

import type { PathCmd } from "../geometry/types";
import { pathToPdf } from "./pdf-path";
import type { PrintPage } from "./print-pdf";
import { resourceDict } from "./vector-page";

/** Numbers as the stream holds them: 1/10000 pt is exact for printing. */
const num = (value: number) => String(Number(value.toFixed(4)));

/**
 * The background out to the BleedBox (FE-02 §A6), or over `bleedArea` where the print leaves a gap: a content stream of
 * its own, added before the artwork that stops at the trim, so it lies under it and under the guides. It is in the
 * artwork's sRGB space (`/VCs`): PDF/X-4 allows no DeviceRGB beside a CMYK OutputIntent (§6.2.4.3), and a RIP would
 * turn the same colour into another one there.
 */
export function addBleedFill(
  pdf: PDFDocument,
  lib: typeof import("pdf-lib"),
  page: PDFPage,
  srgb: PDFRef,
  { widthMm, heightMm, bleedMm = 0, bleedFill, bleedArea }: PrintPage,
): void {
  if (bleedMm <= 0 || !bleedFill) return;
  const [right, bottom] = [widthMm + bleedMm, heightMm + bleedMm];
  const box: PathCmd[] = [
    { c: "M", x: -bleedMm, y: -bleedMm },
    { c: "L", x: right, y: -bleedMm },
    { c: "L", x: right, y: bottom },
    { c: "L", x: -bleedMm, y: bottom },
    { c: "Z" },
  ];
  resourceDict(pdf, lib, page, "ColorSpace").set(lib.PDFName.of("VCs"), srgb);
  const path = pathToPdf(bleedArea ? [...bleedArea] : box, heightMm).map(({ op, args }) =>
    [...args.map(num), op].join(" "),
  );
  const content = ["q", "/VCs cs", `${bleedFill.map(num).join(" ")} sc`, ...path, "f", "Q"];
  page.node.addContentStream(pdf.context.register(pdf.context.flateStream(content.join("\n"))));
}
