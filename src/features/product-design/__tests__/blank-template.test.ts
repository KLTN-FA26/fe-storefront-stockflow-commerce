import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blankTemplatePdf, downloadBlankTemplate } from "../components/studio/blank-template";
import type { StudioServices } from "../components/studio/studio-context";
import { createEditor, createSurfaces, emptyDocument, type CustomizationTemplate } from "../engine";
import { boxM, cup12oz } from "../engine/__tests__/fixtures";
import type { PrintOption } from "../print-option-schema";
import { SCREEN_3 } from "./artwork-harness";

/** The studio's own files, read from `public` as the browser would fetch them. */
const served = vi.fn(async (url: string) => {
  const file = readFileSync(join(process.cwd(), "public", url));
  return new Response(new Uint8Array(file));
});
beforeEach(() => vi.stubGlobal("fetch", served));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  served.mockClear();
});

function servicesOf(template: CustomizationTemplate, option?: PrintOption) {
  const empty = emptyDocument(template);
  const print = option && {
    methodCode: option.methodCode,
    layout: option.printLayout,
    underbase: false,
    inks: [],
  };
  const document = print ? { ...empty, schemaVersion: 2 as const, print } : empty;
  return {
    template,
    surfaces: createSurfaces(template),
    editor: createEditor({ template, document }),
    printConfig: { printOptions: option ? [option] : [] },
    design: { name: "Hộp bánh Tết – cỡ M" },
  } as unknown as StudioServices;
}

const MM = 25.4 / 72;
async function read(pdf: Uint8Array) {
  const { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName } = await import("pdf-lib");
  const file = await PDFDocument.load(pdf);
  const pages = file.getPages().map((page) => {
    const { width, height } = page.getSize();
    return [width * MM, height * MM].map((value) => Math.round(value * 100) / 100);
  });
  const listed = file.catalog
    .lookupMaybe(PDFName.of("OCProperties"), PDFDict)
    ?.lookup(PDFName.of("OCGs"), PDFArray);
  const layers = Array.from({ length: listed?.size() ?? 0 }, (_, i) =>
    listed!.lookup(i, PDFDict).lookup(PDFName.of("Name"), PDFHexString).decodeText(),
  );
  return { pages, layers, title: file.getTitle() };
}

describe("the blank template", () => {
  // Parsing and subsetting two whole TrueType fonts takes a few seconds on a busy machine.
  vi.setConfig({ testTimeout: 30_000 });

  it("is the product laid flat, then a page exactly as large as each face, its guides a layer to hide", async () => {
    const { pages, layers, title } = await read(await blankTemplatePdf(servicesOf(boxM)));

    expect(pages).toEqual([
      [297, 210],
      [200, 150],
      [200, 80],
      [200, 80],
      [150, 80],
      [150, 80],
      [200, 150],
    ]);
    expect(layers).toHaveLength(6);
    expect(new Set(layers)).toEqual(new Set(["Hướng dẫn (ẩn trước khi xuất ảnh)"]));
    expect(title).toBe("Khuôn trống: Hộp bánh Tết – cỡ M");
  });

  it("follows the print choice of the design", async () => {
    const one = { ...SCREEN_3, printLayout: "ONE_SIDE", frameWidthMm: 60 };
    const { pages } = await read(await blankTemplatePdf(servicesOf(cup12oz, one)));
    expect(pages).toHaveLength(2);
    expect(pages[1]![0]).toBeCloseTo(60, 0);
  });

  it("comes down under the design's name, in letters every system takes", async () => {
    let saved = "";
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: () => "blob:template",
      revokeObjectURL: () => undefined,
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved = this.download;
    });
    await downloadBlankTemplate(servicesOf(boxM));
    expect(saved).toBe("khuon-trong-hop-banh-tet-co-m.pdf");
  });

  it("fails when its fonts cannot be read, rather than giving pages without words", async () => {
    served.mockImplementation(async () => new Response(null, { status: 404 }));
    await expect(blankTemplatePdf(servicesOf(boxM))).rejects.toThrow();
  });
});
