// @vitest-environment node
import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
} from "pdf-lib";
import { describe, expect, it } from "vitest";

import type { LibraryDrawing, SurfaceContent } from "../document/schema";
import { createPdfCanvas, type RecordMode } from "../export/pdf-canvas";
import { ISO_COATED_V2 } from "../export/pdfx";
import { buildPrintPdf } from "../export/print-pdf";
import { compose } from "../render/compose";
import { execute, type RenderEnv } from "../render/execute";
import { areaFramed, createSurfaces } from "../surfaces";
import type { PrintSurface } from "../surfaces/types";
import { bagM, fakeMeasure, FONTS, LEAF, LEAF_KEY, LIBRARY, shapeEl, sizer } from "./fixtures";

const K = 72 / 25.4;
const front = areaFramed(createSurfaces(bagM).byCode.FRONT!);

const env: RenderEnv = {
  pxPerMm: 1,
  chrome: { product: "", area: "", shade: "", placeholder: "" },
  image: () => undefined,
  createLayer: () => {
    throw new Error("the print file rasters nothing of a library drawing");
  },
};

const patterned = (over: Partial<SurfaceContent> = {}): SurfaceContent => ({
  background: {
    kind: "pattern",
    drawing: LEAF_KEY,
    colors: ["#1F4D3A", "#C98D4E"],
    scale: 40,
    rotationDeg: 0,
  },
  elements: [],
  ...over,
});

function record(
  content: SurfaceContent,
  {
    mode = "art",
    surface = front,
    library = LIBRARY,
  }: {
    mode?: RecordMode;
    surface?: PrintSurface;
    library?: typeof LIBRARY;
  } = {},
) {
  const base = [K, 0, 0, -K, 0, surface.flatBounds.height * K] as const;
  const recorder = createPdfCanvas(base, () => null, mode);
  const ops = compose({
    surface,
    content,
    library,
    target: "print",
    sizer,
    fonts: FONTS,
    measure: fakeMeasure,
  });
  execute(ops, recorder.ctx, env);
  return recorder.finish();
}
const count = (content: string, pattern: RegExp) => content.match(pattern)?.length ?? 0;

const pageOf = (art: ReturnType<typeof record>, surface = front) => ({
  code: "FRONT" as const,
  widthMm: surface.flatBounds.width,
  heightMm: surface.flatBounds.height,
  bands: [],
  guides: [],
  vector: {
    content: art.content,
    images: [],
    alphas: art.alphas,
    layers: art.layers,
    forms: art.forms,
  },
});
const pdfOf = (art: ReturnType<typeof record>, surface = front) =>
  buildPrintPdf({
    title: "Túi",
    documentId: "0123456789abcdef0123456789abcdef",
    createdAt: new Date("2026-12-23T00:00:00Z"),
    profiles: {
      output: { ...ISO_COATED_V2, icc: Uint8Array.from([1, 2, 3, 4]) },
      rgb: Uint8Array.from([5, 6, 7]),
    },
    pages: [pageOf(art, surface)],
  });

describe("a pattern in the print file", () => {
  it("writes its tile once and places it with a matrix", () => {
    const art = record(patterned());
    expect(art.unsupported).toBeUndefined();
    expect(art.images).toEqual([]);
    expect(art.forms).toHaveLength(1);
    const [form] = art.forms;
    expect(form!.group).toBe(false);
    // The 40 × 30 mm tile and 0.3 mm on every side, in its own mm; the page is only in the matrices.
    expect(form!.bbox).toEqual([-20.3, -15.3, 20.3, 15.3]);
    expect(form!.content).toContain("-20 -15 m");
    expect(count(form!.content, /^f\*$/gm)).toBe(1); // the hole of the ring stays open
    // The ground of the tile and the eight pieces of it that show in the 0.3 mm around.
    expect(count(form!.content, /^f$/gm)).toBe(9);
    const places = count(art.content, /\/VFm0 Do/g);
    const cells = (front.flatBounds.width / 40) * (front.flatBounds.height / 30);
    expect(places).toBeGreaterThanOrEqual(Math.floor(cells));
    expect(count(art.content, / cm$/gm)).toBe(places);
    expect(count(art.content, / m$/gm)).toBeLessThan(5); // no tile written out on the page
  });

  it("prints in white under the colours in an underlay, shapes and bases too", () => {
    const content = patterned({
      elements: [
        shapeEl("s", { base: { shape: "circle", color: "#D9D9D9" } }),
        shapeEl("faded", { opacity: 0.5 }),
      ],
    });
    const art = record(content, { mode: "underlay" });
    expect(art.unsupported).toBeUndefined();
    expect(art.forms).toHaveLength(2);
    for (const { content: drawn } of art.forms) {
      expect(drawn).toContain("/VWh cs\n1 sc");
      expect(drawn).not.toContain("/VCs");
    }
    // The opaque shape: its base and its two outlines, straight on the page.
    expect(count(art.content, /\/VWh cs/g)).toBe(3);
  });
});

describe("a library shape in the print file", () => {
  it("is outlines, the even-odd ones filled as such", () => {
    const art = record({ background: { kind: "none" }, elements: [shapeEl("s")] });
    expect(art.unsupported).toBeUndefined();
    expect(art.forms).toEqual([]);
    expect(count(art.content, /^f\*$/gm)).toBe(1);
  });

  it("fades as one: its outlines in a transparency group, the opacity on the group", async () => {
    const art = record({
      background: { kind: "none" },
      elements: [shapeEl("s", { opacity: 0.4 })],
    });
    expect(art.unsupported).toBeUndefined();
    expect(art.forms).toHaveLength(1);
    expect(art.forms[0]!.group).toBe(true);
    const state = art.alphas.indexOf(0.4);
    expect(art.content).toMatch(new RegExp(`/VGs${state} gs\\n[^\\n]+ cm\\n/VFm0 Do`));
    expect(art.forms[0]!.content).not.toContain(`/VGs${state} gs`);

    const pdf = await PDFDocument.load(await pdfOf(art));
    const page = pdf.getPage(0).node;
    const form = page
      .Resources()!
      .lookup(PDFName.of("XObject"), PDFDict)
      .lookup(PDFName.of("VFm0")) as PDFRawStream;
    expect(form.dict.lookup(PDFName.of("Subtype"))).toBe(PDFName.of("Form"));
    const bbox = form.dict.lookup(PDFName.of("BBox"), PDFArray);
    expect(bbox.asArray().map((v) => (v as PDFNumber).asNumber())).toEqual(art.forms[0]!.bbox);
    expect(form.dict.lookup(PDFName.of("Group"), PDFDict).lookup(PDFName.of("S"))).toBe(
      PDFName.of("Transparency"),
    );
    // A form names its own resources: it does not read the page's.
    const own = form.dict.lookup(PDFName.of("Resources"), PDFDict);
    expect(own.lookup(PDFName.of("ColorSpace"), PDFDict).has(PDFName.of("VCs"))).toBe(true);
    expect(own.lookup(PDFName.of("ExtGState"), PDFDict).keys().length).toBe(art.alphas.length);
    expect(new TextDecoder().decode(decodePDFRawStream(form).decode())).toBe(art.forms[0]!.content);
  });
});

describe("the size of the print file", () => {
  it("stays small for the finest repeat of the most detailed drawing on a large face", async () => {
    // A 320 × 400 mm face, 15 mm tiles, 60 000 characters of outline: some 570 repeats.
    const surface: PrintSurface = {
      ...front,
      flatBounds: { x: 0, y: 0, width: 320, height: 400 },
      areaBounds: { x: 0, y: 0, width: 320, height: 400 },
    };
    let d = "M 0 0";
    for (let i = 1; d.length < 59_900; i++)
      d += ` L ${((i * 137.7) % 1000).toFixed(1)} ${((i * 311.3) % 1000).toFixed(1)}`;
    const dense: LibraryDrawing = {
      ...LEAF,
      height: 1000,
      shapes: [{ slot: 0, rule: "nonzero", d: `${d} Z` }],
    };
    const content = patterned({
      background: {
        kind: "pattern",
        drawing: LEAF_KEY,
        colors: ["#1F4D3A"],
        scale: 15,
        rotationDeg: 30,
      },
    });
    const art = record(content, { surface, library: { [LEAF_KEY]: dense } });
    const bytes = await pdfOf(art, surface);
    expect(bytes.length).toBeLessThan(2_000_000);
  });
});
