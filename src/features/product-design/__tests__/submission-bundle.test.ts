import { decodePDFRawStream, PDFDocument, type PDFArray, type PDFRawStream } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { ExportError } from "../components/studio/export-canvas";
import type { ExportRenderer } from "../components/studio/export-renderer";
import { buildSubmissionBundle, type BundleStep } from "../components/studio/submission-bundle";
import { createSizer, createSurfaces, emptyDocument, mmToPt, mmToPx, printDpi } from "../engine";
import { bagM, cup12oz, fakeMeasure, FONTS, PNG_1x1 } from "../engine/__tests__/fixtures";

/** The design brief as the renderer hands it over: a PDF. */
const SPEC_PDF = new TextEncoder().encode("%PDF-1.7 brief");
// The print file needs its colour profiles: jsdom serves no `public/` files.
vi.mock(
  "../components/studio/print-profiles",
  async () => (await import("./print-profiles-stub")).printProfilesStub,
);

/** Export rendering stands in for the canvases jsdom lacks: every picture is a 1 × 1 PNG. */
const fakeRenderer = () => ({
  preview: vi.fn<ExportRenderer["preview"]>(async () => PNG_1x1),
  printSurface: vi.fn<ExportRenderer["printSurface"]>(async () => [{ png: PNG_1x1, heightPx: 1 }]),
  printVector: vi.fn<ExportRenderer["printVector"]>(async () => null),
  designBrief: vi.fn<ExportRenderer["designBrief"]>(async () => SPEC_PDF),
  release: vi.fn<ExportRenderer["release"]>(),
});

const input = (renderer: ExportRenderer, template = cup12oz) => ({
  name: "Ly giấy logo quán",
  version: 3,
  sizer: createSizer(FONTS, fakeMeasure),
  fonts: FONTS,
  document: emptyDocument(template),
  template,
  surfaces: createSurfaces(template),
  report: { result: "Pass" as const, issues: [] },
  checksum: "a".repeat(64),
  renderer,
});

describe("buildSubmissionBundle", () => {
  it("refuses a file the BE would answer 413 to, before anything is uploaded (SD-14)", async () => {
    // A stand-in limit: the real 50 MB file is not built in a test.
    await expect(
      buildSubmissionBundle({ ...input(fakeRenderer()), maxFileBytes: 10 }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof ExportError &&
        error.message === "File in lớn hơn 50 MB, hãy bớt ảnh hoặc giảm độ phân giải.",
    );
    // A file that is not uploaded is not held to the limit.
    await expect(
      buildSubmissionBundle({ ...input(fakeRenderer()), maxFileBytes: 10, uploading: [] }),
    ).resolves.toBeDefined();
    await expect(buildSubmissionBundle(input(fakeRenderer()))).resolves.toBeDefined();
  });

  it("returns the three files with their names and types", async () => {
    const bundle = await buildSubmissionBundle(input(fakeRenderer()));

    expect(Object.keys(bundle).toSorted()).toEqual([
      "CUSTOMER_PREVIEW",
      "PRINT_READY",
      "TECHNICAL_SPEC",
    ]);
    expect(bundle.CUSTOMER_PREVIEW).toMatchObject({ name: "preview.png", type: "image/png" });
    expect(bundle.PRINT_READY).toMatchObject({ name: "print-ready.pdf", type: "application/pdf" });
    expect(bundle.TECHNICAL_SPEC).toMatchObject({
      name: "technical-spec.pdf",
      type: "application/pdf",
    });
    expect(bundle.PRINT_READY.bytes.length).toBeGreaterThan(0);
    expect(bundle.TECHNICAL_SPEC.bytes.length).toBeGreaterThan(0);
  });

  it("draws the preview at 1600 px and each print area once, at the print resolution", async () => {
    const renderer = fakeRenderer();
    const args = input(renderer);

    await buildSubmissionBundle(args);

    expect(renderer.preview).toHaveBeenCalledWith(1600);
    const pxPerMm = mmToPx(1, printDpi(cup12oz.minDpi));
    expect(renderer.printVector).toHaveBeenCalledTimes(args.surfaces.order.length);
    expect(renderer.printSurface).toHaveBeenCalledTimes(args.surfaces.order.length);
    args.surfaces.order.forEach((code, i) => {
      expect(renderer.printSurface).toHaveBeenNthCalledWith(i + 1, code, args.document, pxPerMm);
    });
  });

  it("prints a paper bag one page per side, each page the side's print area (BE PrintFileGeometry)", async () => {
    const renderer = fakeRenderer();
    const args = input(renderer, bagM);

    const bundle = await buildSubmissionBundle(args);

    expect(renderer.printSurface.mock.calls.map(([code]) => code)).toEqual([
      "FRONT",
      "BACK",
      "LEFT",
      "RIGHT",
    ]);
    // No flat sheet, no bleed: 260 × 280 mm for a face, 120 × 280 mm for a gusset.
    const pdf = await PDFDocument.load(bundle.PRINT_READY.bytes);
    expect(pdf.getPageCount()).toBe(4);
    const sizes = pdf.getPages().map((page) => {
      // BE `PrintFileGeometry` reads the trim: the page itself is roomier, round the product's outline.
      const box = page.getTrimBox();
      return [box.width, box.height];
    });
    for (const [i, width] of [260, 260, 120, 120].entries()) {
      expect(sizes[i]![0]).toBeCloseTo(mmToPt(width), 3);
      expect(sizes[i]![1]).toBeCloseTo(mmToPt(280), 3);
    }
  });

  it("prints a cup on one page trimmed to the band's box, 269.39 × 117.43 mm, no glue flap", async () => {
    const bundle = await buildSubmissionBundle(input(fakeRenderer()));
    const pdf = await PDFDocument.load(bundle.PRINT_READY.bytes);
    expect(pdf.getPageCount()).toBe(1);
    const box = pdf.getPage(0).getTrimBox();
    expect(box.width).toBeCloseTo(mmToPt(269.39), 1);
    expect(box.height).toBeCloseTo(mmToPt(117.43), 1);
  });

  it("paints a background out to the bleed, but not over the gap round a plastic cup", async () => {
    const pageOf = async (seamMode: string) => {
      const args = input(fakeRenderer());
      args.document.surfaces.BODY = {
        background: { kind: "color", color: "#c0392b" },
        elements: [],
      };
      const printRules = { printLayout: "FULL_WRAP", seamMode, seamGapMm: 10 };
      const bundle = await buildSubmissionBundle({ ...args, bleedMm: 3, printRules });
      const page = (await PDFDocument.load(bundle.PRINT_READY.bytes)).getPage(0);
      const streams = page.node.Contents() as PDFArray;
      return streams
        .asArray()
        .map((ref) => page.doc.context.lookup(ref) as PDFRawStream)
        .map((stream) => new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode()))
        .join("\n");
    };
    const lines = (content: string) => content.slice(0, content.indexOf("Do")).match(/ l$/gm) ?? [];
    expect(lines(await pageOf("GLUE"))).toHaveLength(3); // the page's whole box
    expect(lines(await pageOf("GAP")).length).toBeGreaterThan(100); // the band between the print's ends
  });

  it("reports preview, then print, then spec", async () => {
    const steps: BundleStep[] = [];

    await buildSubmissionBundle({
      ...input(fakeRenderer()),
      onStep: (step) => {
        if (steps.at(-1) !== step) steps.push(step);
      },
    });

    expect(steps).toEqual(["preview", "print", "spec"]);
  });

  it("prints a clear PET cup like any cup: no white ink and no cut line, the producer adds them", async () => {
    const renderer = fakeRenderer();
    const petCup = {
      ...cup12oz,
      model: { ...cup12oz.model, material: "pet-clear" },
    } as typeof cup12oz;

    const bundle = await buildSubmissionBundle(input(renderer, petCup));

    expect(renderer.printVector).toHaveBeenCalledWith(
      "BODY",
      expect.anything(),
      expect.any(Number),
    );
    const raw = new TextDecoder("latin1").decode(bundle.PRINT_READY.bytes);
    expect(raw).not.toContain("/CutContour");
    expect(raw).not.toContain("/White");
  });

  it("lets go of the print images even when a surface fails", async () => {
    const renderer = fakeRenderer();
    renderer.printSurface.mockRejectedValue(new Error("canvas"));

    await expect(buildSubmissionBundle(input(renderer))).rejects.toThrow("canvas");

    expect(renderer.release).toHaveBeenCalledTimes(1);
    expect(renderer.designBrief).not.toHaveBeenCalled();
  });
});
