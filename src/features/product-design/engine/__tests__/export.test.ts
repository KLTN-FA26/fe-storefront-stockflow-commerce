// @vitest-environment node
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFString,
  decodePDFRawStream,
} from "pdf-lib";
import { describe, expect, it } from "vitest";

import { emptyDocument } from "../document/factory";
import type { DesignDocument } from "../document/schema";
import { canonicalJson, documentChecksum } from "../export/checksum";
import { MAX_BAND_PIXELS, printBands } from "../export/print-bands";
import { pathBounds } from "../export/pdf-path";
import { ISO_COATED_V2, pdfxMetadata, type PrintProfiles } from "../export/pdfx";
import {
  buildPrintPdf,
  buildSheetPdf,
  GUIDES_LAYER_NAME,
  PAGE_MARGIN_MM,
  type PrintJob,
  type PrintPage,
} from "../export/print-pdf";
import { buildSpecSummary, specText } from "../export/summary";
import type { PathCmd } from "../geometry/types";
import { mmToPt } from "../geometry/units";
import type { PreflightReport } from "../preflight/types";
import { areaFramed, createSurfaces } from "../surfaces";
import { bagM, cup12oz, drawingEl, imageEl, LEAF_KEY, LIBRARY, PNG_1x1, textEl } from "./fixtures";

const rectPath: PathCmd[] = [
  { c: "M", x: 0, y: 0 },
  { c: "L", x: 260, y: 0 },
  { c: "L", x: 260, y: 280 },
  { c: "L", x: 0, y: 280 },
  { c: "Z" },
];

const passReport: PreflightReport = { result: "Pass", issues: [] };

/** Stand-ins for the ICC profiles: the builder embeds them as they are. */
const PROFILES: PrintProfiles = {
  output: { ...ISO_COATED_V2, icc: Uint8Array.from([1, 2, 3, 4]) },
  rgb: Uint8Array.from([5, 6, 7]),
};
const CREATED_AT = new Date("2026-11-18T03:04:05.678Z");
const DOCUMENT_ID = "0123456789abcdef0123456789abcdef";

/** A page as the tests write it: guides default to none. */
type PageInput = Omit<PrintPage, "guides"> & Partial<Pick<PrintPage, "guides">>;

/** A print job of `pages` with a fixed title, id, date and the stand-in profiles. */
const job = (pages: PageInput[], title = "Ly quán A"): PrintJob => ({
  title,
  documentId: DOCUMENT_ID,
  createdAt: CREATED_AT,
  profiles: PROFILES,
  pages: pages.map((page) => ({ guides: [], ...page })),
});

/** A bag document with a mix of visible and hidden elements on FRONT, and a few on BACK. */
function sampleDocument(): DesignDocument {
  const doc = { ...emptyDocument(bagM), library: LIBRARY };
  doc.surfaces.FRONT = {
    background: {
      kind: "pattern",
      drawing: LEAF_KEY,
      colors: ["#112233", "#445566"],
      scale: 40,
      rotationDeg: 0,
    },
    elements: [
      textEl("t1", {
        fontCode: "lobster",
        color: "#ff0000",
        outline: { color: "#0000ff", widthMm: 1 },
      }),
      textEl("t2", { fontCode: "be-vietnam-pro", color: "#FF0000" }),
      textEl("t3", { fontCode: "hidden-font", color: "#abcdef", hidden: true }),
      imageEl("i1"),
      drawingEl("d1", {
        strokes: [
          { mode: "draw", color: "#00FF00", sizeMm: 1, points: [[0, 0, 1]] },
          { mode: "erase", color: "#123456", sizeMm: 1, points: [[0, 0, 1]] },
        ],
      }),
    ],
  };
  doc.surfaces.BACK = { background: { kind: "color", color: "#FFFFFF" }, elements: [] };
  return doc;
}

/** 150 text elements in distinct colours and 200 preflight issues: far past the 4000-char budget. */
function bigDoc(result: PreflightReport["result"] = "Fail"): {
  doc: DesignDocument;
  report: PreflightReport;
} {
  const doc = emptyDocument(cup12oz);
  doc.surfaces.BODY = {
    background: { kind: "none" },
    elements: Array.from({ length: 150 }, (_, i) =>
      textEl(`t${i}`, {
        fontCode: i % 2 === 0 ? "lobster" : "be-vietnam-pro",
        color: `#${(i * 0x010203 + 0x101010).toString(16).padStart(6, "0")}`,
      }),
    ),
  };
  const report: PreflightReport = {
    result,
    issues: Array.from({ length: 200 }, (_, i) => ({
      ruleId: "CROSSES_SAFE_AREA" as const,
      level: "fail" as const,
      message: `Phần tử ${i} nằm sát mép vùng in`,
    })),
  };
  return { doc, report };
}

/** A bag with 200 distinctly coloured text elements on every face: the details alone pass 4000 chars. */
function hugeDoc(): DesignDocument {
  const doc = emptyDocument(bagM);
  Object.values(doc.surfaces).forEach((surface, face) => {
    surface.elements = Array.from({ length: 200 }, (_, i) =>
      textEl(`f${face}-${i}`, {
        color: `#${((face * 200 + i) * 0x010203 + 0x101010).toString(16).padStart(6, "0")}`,
      }),
    );
  });
  return doc;
}

describe("canonicalJson", () => {
  it("sorts object keys recursively, including integer-like keys, and keeps array order", () => {
    expect(canonicalJson({ b: [3, { y: 1, x: 2 }], a: null, 10: "ten", 9: "nine" })).toBe(
      '{"10":"ten","9":"nine","a":null,"b":[3,{"x":2,"y":1}]}',
    );
  });

  it("drops undefined properties like JSON does, so a stored and a fresh document agree", () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe(canonicalJson({ a: 1 }));
    expect(canonicalJson([undefined, 1])).toBe("[null,1]");
    expect(canonicalJson(undefined)).toBe("null");
  });
});

describe("documentChecksum", () => {
  it("hashes a document independent of key order", async () => {
    expect(await documentChecksum({ b: 1, a: 2 } as never)).toBe(
      await documentChecksum({ a: 2, b: 1 } as never),
    );
    expect(await documentChecksum(emptyDocument(bagM))).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is the SHA-256 of the canonical JSON", async () => {
    // sha256("{}")
    expect(await documentChecksum({} as never)).toBe(
      "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a",
    );
  });

  it("changes when the design changes", async () => {
    const a = sampleDocument();
    const b = sampleDocument();
    b.surfaces.FRONT!.elements.pop();
    expect(await documentChecksum(a)).not.toBe(await documentChecksum(b));
  });
});

describe("spec summary", () => {
  it("summarises within 4000 chars", () => {
    const { doc, report } = bigDoc();
    const text = specText(
      buildSpecSummary({
        name: "Ly quán A",
        template: cup12oz,
        document: doc,
        report,
        checksum: "ab".repeat(32),
      }),
    );
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text).toContain(cup12oz.sku);
    expect(text).toContain("Preflight: Fail");
  });

  const checksum = "ab".repeat(32);
  const sha = `SHA-256: ${checksum}`;

  it("cuts issue lines first, keeping every other line and marking the cut with a lone ellipsis", () => {
    const { doc, report } = bigDoc("Fail");
    const summary = buildSpecSummary({
      name: "Ly quán A",
      template: cup12oz,
      document: doc,
      report,
      checksum,
    });
    expect([summary.title, ...summary.lines].join("\n").length).toBeGreaterThan(4000);

    const lines = specText(summary).split("\n");
    expect(lines.join("\n").length).toBeLessThanOrEqual(4000);
    // Always kept: title, template, SKU, preflight result and the full checksum as the last line.
    expect(lines[0]).toBe("Ly quán A");
    expect(lines[1]).toBe(summary.lines[0]);
    expect(lines[2]).toBe(`SKU: ${cup12oz.sku}`);
    expect(lines).toContain("Preflight: Fail");
    expect(lines.at(-1)).toBe(sha);
    // The details were not touched: they come before the preflight line, unchanged.
    const preflight = lines.indexOf("Preflight: Fail");
    expect(lines.slice(1, preflight)).toEqual(summary.lines.slice(0, preflight - 1));
    // The leading issues survive, the trailing ones are gone, one `…` line sits where they were.
    const issues = lines.slice(preflight + 1, -1);
    expect(issues.at(-1)).toBe("…");
    expect(issues.slice(0, -1)).toEqual(
      summary.lines.slice(preflight, preflight + issues.length - 1),
    );
    expect(issues.length).toBeGreaterThan(2);
    expect(issues.length).toBeLessThan(200);
    expect(lines.filter((line) => line === "…")).toHaveLength(1);
  });

  it("cuts detail lines once the issues are gone, from the last (colours) back", () => {
    const summary = buildSpecSummary({
      name: "Túi quán B",
      template: bagM,
      document: hugeDoc(),
      report: bigDoc("Fail").report,
      checksum,
    });
    const text = specText(summary);
    const lines = text.split("\n");

    expect(text.length).toBeLessThanOrEqual(4000);
    expect(lines[0]).toBe("Túi quán B");
    expect(lines).toContain("Preflight: Fail");
    expect(lines.at(-1)).toBe(sha);
    // The colour line (thousands of chars on its own) is the first detail to go; areas stay.
    expect(lines.some((line) => line.startsWith("Màu sắc:"))).toBe(false);
    for (const area of bagM.printAreas) expect(text).toContain(`${area.name}: `);
    // Two cuts, two markers: one among the details, one in place of the issues.
    const preflight = lines.indexOf("Preflight: Fail");
    expect(lines.slice(1, preflight)).toContain("…");
    expect(lines.slice(preflight + 1, -1)).toEqual(["…"]);
  });

  it("leaves a summary that fits exactly as it was", () => {
    const summary = buildSpecSummary({
      name: "Túi quán B",
      template: bagM,
      document: sampleDocument(),
      report: passReport,
      checksum,
    });
    expect(specText(summary)).toBe([summary.title, ...summary.lines].join("\n"));
    expect(specText(summary)).not.toContain("…");
  });

  it("shortens the title, never the rest, when only the protected lines are left", () => {
    const summary = buildSpecSummary({
      name: "Ly ".repeat(2500),
      template: cup12oz,
      document: bigDoc().doc,
      report: bigDoc("Fail").report,
      checksum,
    });
    const text = specText(summary);
    const lines = text.split("\n");

    expect(text.length).toBeLessThanOrEqual(4000);
    expect(lines[0]!.endsWith("…")).toBe(true);
    expect(lines[0]!.startsWith("Ly Ly Ly")).toBe(true);
    expect(lines).toContain("Preflight: Fail");
    expect(lines.at(-1)).toBe(sha);
    expect(lines[2]).toBe(`SKU: ${cup12oz.sku}`);
  });

  it("keeps every line of a summary that does not mark any as trimmable", () => {
    const text = specText({ title: "Tiêu đề", lines: ["a".repeat(3000), "SHA-256: x"] });
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text.endsWith("SHA-256: x")).toBe(true);
    expect(text.startsWith("Tiêu")).toBe(true);
  });

  it("does not cut a text that fits", () => {
    const summary = { title: "Tiêu đề", lines: ["một", "hai"] };
    expect(specText(summary)).toBe("Tiêu đề\nmột\nhai");
  });

  it("never splits a surrogate pair when it cuts", () => {
    const text = specText({ title: "t", lines: ["😀".repeat(3000)] });
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text.endsWith("…")).toBe(true);
    // A lone surrogate would make the text invalid when sent to the backend.
    expect(text.isWellFormed()).toBe(true);
  });

  it("lists template, sku, areas, fonts, colours, preflight and checksum", () => {
    const report: PreflightReport = {
      result: "Fail",
      issues: [
        {
          ruleId: "DPI_BELOW_MIN",
          level: "fail",
          message: "Ảnh i1 chỉ đạt 250 DPI",
          surfaceCode: "FRONT",
          elementId: "i1",
        },
      ],
    };
    const summary = buildSpecSummary({
      name: "Túi quán B",
      template: bagM,
      document: sampleDocument(),
      report,
      checksum: "cd".repeat(32),
    });
    expect(summary.title).toBe("Túi quán B");
    expect(summary.lines).toEqual([
      "Mẫu: BAGM-4F – Túi kraft size M – in 4 mặt",
      "SKU: BAG-KRAFT-M",
      // Hidden elements are not printed, so they are not counted.
      "Mặt trước: 260 × 280 mm, 4 phần tử",
      "Mặt sau: 260 × 280 mm, 0 phần tử",
      "Hông trái: 120 × 280 mm, 0 phần tử",
      "Hông phải: 120 × 280 mm, 0 phần tử",
      "Phông chữ: be-vietnam-pro, lobster",
      "Màu sắc: #0000FF, #00FF00, #112233, #445566, #FF0000, #FFFFFF",
      "Preflight: Fail",
      "- Ảnh i1 chỉ đạt 250 DPI",
      `SHA-256: ${"cd".repeat(32)}`,
    ]);
  });

  it("states when there are no fonts or colours", () => {
    const summary = buildSpecSummary({
      name: "Trống",
      template: bagM,
      document: emptyDocument(bagM),
      report: passReport,
      checksum: "00".repeat(32),
    });
    expect(summary.lines).toContain("Phông chữ: không có");
    expect(summary.lines).toContain("Màu sắc: không có");
    expect(summary.lines).toContain("Preflight: Pass");
  });
});

/** The decoded content stream(s) of a page, as text. */
function pageContent(pdf: PDFDocument, index = 0): string {
  const contents = pdf.getPage(index).node.Contents();
  const streams =
    contents instanceof PDFArray
      ? contents.asArray().map((ref) => pdf.context.lookup(ref) as PDFRawStream)
      : [contents as PDFRawStream];
  return streams
    .map((stream) => Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1"))
    .join("\n");
}

type PdfOp = { op: string; args: number[] };

/** The path operators inside the guides layer (`/OC /OCGuides BDC` … `EMC`), as `{ op, args }`. */
function guideOperators(content: string): PdfOp[] {
  const start = content.indexOf("/OC /OCGuides BDC");
  expect(start).toBeGreaterThanOrEqual(0);
  return content
    .slice(start, content.indexOf("EMC", start))
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter((tokens) => ["m", "l", "c", "h"].includes(tokens.at(-1) ?? ""))
    .map((tokens) => ({ op: tokens.at(-1)!, args: tokens.slice(0, -1).map(Number) }));
}

/** A print-area line on a `widthMm × heightMm` page (default 100 × 100), as the PDF operators it produces. */
async function pathOperators(path: PathCmd[], widthMm = 100, heightMm = 100): Promise<PdfOp[]> {
  const bytes = await buildPrintPdf(
    job([
      {
        code: "FRONT",
        widthMm,
        heightMm,
        bands: [{ png: PNG_1x1, heightPx: 1 }],
        guides: [{ kind: "area", path }],
      },
    ]),
  );
  return guideOperators(pageContent(await PDFDocument.load(bytes)));
}

/** Flat mm → PDF pt on a page `heightMm` tall (y flips: PDF y grows upwards). */
const toPdf = (x: number, y: number, heightMm: number): [number, number] => [
  mmToPt(x),
  mmToPt(heightMm) - mmToPt(y),
];

function expectArgs(actual: number[], expected: number[]) {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((value, i) => expect(actual[i]).toBeCloseTo(value, 3));
}

const frontPage = (overrides: Partial<PageInput> = {}): PageInput => ({
  code: "FRONT",
  widthMm: 260,
  heightMm: 280,
  bands: [{ png: PNG_1x1, heightPx: 1 }],
  ...overrides,
});

describe("design file PDF (one page per print area, the page the area's size)", () => {
  it("trims the page to the print area, with a white margin round it and nothing for the press", async () => {
    const bytes = await buildPrintPdf(job([frontPage()]));
    const pdf = await PDFDocument.load(bytes);
    const page = pdf.getPage(0);
    const area = [0, 0, mmToPt(260), mmToPt(280)];
    // BE `PrintFileGeometry`: the trim is the area's size (±0.5 mm); no bleed.
    expectArgs(Object.values(page.getBleedBox()), area);
    expectArgs(Object.values(page.getTrimBox()), area);
    // The page is roomier: the margin all round, the area's own coordinates unmoved.
    const m = mmToPt(PAGE_MARGIN_MM);
    expectArgs(Object.values(page.getMediaBox()), [
      -m,
      -m,
      mmToPt(260) + 2 * m,
      mmToPt(280) + 2 * m,
    ]);
    // No die line, no white underlay: the producer builds those (docs 12 §3, owner decision 2026-12-01).
    const raw = Buffer.from(bytes).toString("latin1");
    expect(raw).not.toContain("/CutContour");
    expect(raw).not.toContain("/White");
  });

  it("FE-02 §A6: with the option's bleed, the BleedBox reaches past the TrimBox by it on every side, inside the MediaBox", async () => {
    const pdf = await PDFDocument.load(await buildPrintPdf(job([frontPage({ bleedMm: 3 })])));
    const page = pdf.getPage(0);
    const b = mmToPt(3);
    expectArgs(Object.values(page.getTrimBox()), [0, 0, mmToPt(260), mmToPt(280)]);
    expectArgs(Object.values(page.getBleedBox()), [
      -b,
      -b,
      mmToPt(260) + 2 * b,
      mmToPt(280) + 2 * b,
    ]);
    const media = page.getMediaBox();
    expect(media.x).toBeLessThanOrEqual(-b);
    expect(media.x + media.width).toBeGreaterThanOrEqual(mmToPt(260) + b);
  });

  it("grows the MediaBox when the bleed is wider than the white margin", async () => {
    const pdf = await PDFDocument.load(
      await buildPrintPdf(job([frontPage({ bleedMm: PAGE_MARGIN_MM + 4 })])),
    );
    const b = mmToPt(PAGE_MARGIN_MM + 4);
    expectArgs(Object.values(pdf.getPage(0).getMediaBox()), [
      -b,
      -b,
      mmToPt(260) + 2 * b,
      mmToPt(280) + 2 * b,
    ]);
  });

  it("writes one page per area, each with its own size and only its artwork", async () => {
    const pages: PageInput[] = [frontPage(), frontPage({ code: "LEFT", widthMm: 120 })];
    const pdf = await PDFDocument.load(await buildPrintPdf(job(pages)));
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(1).getTrimBox().width).toBeCloseTo(mmToPt(120), 2);
    for (const index of [0, 1]) {
      const resources = pdf.getPage(index).node.Resources()!;
      const xObjects = resources.lookup(PDFName.of("XObject"), PDFDict);
      expect(xObjects.keys()).toHaveLength(1); // the raster alone
    }
  });

  it("draws the product's line gray and dashed, the print area's red and solid, on the guides layer", async () => {
    const pdf = await PDFDocument.load(
      await buildPrintPdf(
        job([
          frontPage({
            guides: [
              { kind: "product", path: rectPath },
              { kind: "area", path: rectPath },
            ],
          }),
        ]),
      ),
    );
    const content = pageContent(pdf);
    const begin = content.indexOf("/OC /OCGuides BDC");
    const guides = content.slice(begin, content.indexOf("EMC", begin)).split("\n");
    expect(guides).toContain("0.5 w");
    expect(guides.filter((line) => line.endsWith(" K"))).toEqual(["0 0 0 0.5 K", "0 1 1 0 K"]);
    expect(guides.filter((line) => line.endsWith(" d"))).toEqual(["[ 4 2 ] 0 d", "[ ] 0 d"]);
    expect(guides.filter((line) => line === "S")).toHaveLength(2);
  });

  it("flips y into PDF space for a rect: the top-left corner is the top of the page", async () => {
    const ops = await pathOperators([
      { c: "M", x: 10, y: 20 },
      { c: "L", x: 30, y: 20 },
      { c: "Z" },
    ]);
    expectArgs(ops[0]!.args, toPdf(10, 20, 100));
    expectArgs(ops[1]!.args, toPdf(30, 20, 100));
    expect(ops[2]!.op).toBe("h");
  });

  it("approximates a 90° arc with one cubic Bézier", async () => {
    // Centre (50, 50), r 20, from angle 0 (+x) clockwise on screen to π/2 (+y, down).
    const ops = await pathOperators([
      { c: "A", cx: 50, cy: 50, r: 20, start: 0, end: Math.PI / 2, ccw: false },
    ]);
    const k = (4 / 3) * Math.tan(Math.PI / 8);
    expect(ops.map((o) => o.op)).toEqual(["m", "c"]);
    expectArgs(ops[0]!.args, toPdf(70, 50, 100));
    expectArgs(ops[1]!.args, [
      ...toPdf(70, 50 + k * 20, 100),
      ...toPdf(50 + k * 20, 70, 100),
      ...toPdf(50, 70, 100),
    ]);
  });

  it("goes counter-clockwise on screen for ccw, in segments of at most 90°", async () => {
    // 0 → π counter-clockwise visits the top of the circle (y = 30) before reaching (30, 50).
    const ops = await pathOperators([
      { c: "A", cx: 50, cy: 50, r: 20, start: 0, end: Math.PI, ccw: true },
    ]);
    expect(ops.map((o) => o.op)).toEqual(["m", "c", "c"]);
    const k = (4 / 3) * Math.tan(Math.PI / 8);
    expectArgs(ops[1]!.args, [
      ...toPdf(70, 50 - k * 20, 100),
      ...toPdf(50 + k * 20, 30, 100),
      ...toPdf(50, 30, 100),
    ]);
    expectArgs(ops[2]!.args.slice(4), toPdf(30, 50, 100));
  });

  it("wraps a clockwise sweep past 2π the way canvas does", async () => {
    // 3π/2 → π/2 clockwise is +π: (50, 30) → (70, 50) → (50, 70).
    const ops = await pathOperators([
      { c: "A", cx: 50, cy: 50, r: 20, start: 1.5 * Math.PI, end: 0.5 * Math.PI, ccw: false },
    ]);
    expect(ops.map((o) => o.op)).toEqual(["m", "c", "c"]);
    expectArgs(ops[0]!.args, toPdf(50, 30, 100));
    expectArgs(ops[1]!.args.slice(4), toPdf(70, 50, 100));
    expectArgs(ops[2]!.args.slice(4), toPdf(50, 70, 100));
  });

  it("draws a full circle for a sweep of 2π and four segments", async () => {
    const ops = await pathOperators([
      { c: "A", cx: 50, cy: 50, r: 20, start: 0, end: 2 * Math.PI, ccw: false },
    ]);
    expect(ops.map((o) => o.op)).toEqual(["m", "c", "c", "c", "c"]);
    expectArgs(ops[4]!.args.slice(4), toPdf(70, 50, 100));
  });

  it("joins an arc to the current point with a line, as canvas does", async () => {
    const ops = await pathOperators([
      { c: "M", x: 10, y: 10 },
      { c: "A", cx: 50, cy: 50, r: 20, start: 0, end: Math.PI / 2, ccw: false },
    ]);
    expect(ops.map((o) => o.op)).toEqual(["m", "l", "c"]);
    expectArgs(ops[1]!.args, toPdf(70, 50, 100));
  });

  it("traces the cup's band exactly on its own page: corners match the unrolled band, edge to edge", async () => {
    const surface = areaFramed(createSurfaces(cup12oz).byCode.BODY!);
    const { width, height } = surface.flatBounds;
    expect(width).toBeCloseTo(269.39, 2);
    expect(height).toBeCloseTo(117.43, 2);
    const ops = await pathOperators(surface.outline(), width, height);

    const [u0, u1] = surface.uRange;
    const [v0, v1] = surface.vRange;
    const corner = (u: number, v: number) => {
      const p = surface.toFlat(u, v);
      return toPdf(p.x, p.y, height);
    };

    expect(ops[0]!.op).toBe("m");
    expectArgs(ops[0]!.args, corner(u0, v0));
    const line = ops.find((o) => o.op === "l")!;
    expectArgs(line.args, corner(u1, v1));
    const curves = ops.filter((o) => o.op === "c");
    expectArgs(curves.at(-1)!.args.slice(4), corner(u0, v1));
    expect(ops.at(-1)!.op).toBe("h");

    // One segment per arc, every point on its circle about the apex, and the band fills the page:
    // nothing past its edges, its extremes on them.
    expect(curves).toHaveLength(2);
    const arcs = surface.outline().filter((cmd) => cmd.c === "A");
    const apex = toPdf(arcs[0]!.cx, arcs[0]!.cy, height);
    let from = [ops[0]!.args[0]!, ops[0]!.args[1]!] as const;
    const xs: number[] = [];
    const ys: number[] = [];
    for (const [i, curve] of ops.filter((o) => o.op !== "h").entries()) {
      if (curve.op === "l") {
        from = [curve.args[0]!, curve.args[1]!];
        continue;
      }
      if (curve.op !== "c") continue;
      const [x1, y1, x2, y2, x3, y3] = curve.args as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      const radius = mmToPt(arcs[curves.indexOf(curve)]!.r);
      for (let t = 0; t <= 1; t += 0.05) {
        const m = 1 - t;
        const x = m ** 3 * from[0] + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t ** 3 * x3;
        const y = m ** 3 * from[1] + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t ** 3 * y3;
        const drift = Math.abs(Math.hypot(x - apex[0], y - apex[1]) - radius);
        expect(drift, `curve ${i} at t=${t}`).toBeLessThan(radius * 2e-5);
        xs.push(x);
        ys.push(y);
      }
      from = [x3, y3];
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.01);
    expect(Math.max(...xs)).toBeLessThanOrEqual(mmToPt(width) + 0.01);
    expect(Math.max(...ys)).toBeCloseTo(mmToPt(height), 1); // the outer arc's top touches the page's top
  });

  it("refuses an empty page list rather than writing an unreadable PDF", async () => {
    await expect(buildPrintPdf(job([]))).rejects.toThrow(/at least one page/);
  });

  describe("a page drawn in bands (iOS canvas limit)", () => {
    /**
     * The `x y w h` of every image the page draws, in drawing order: pdf-lib translates, then
     * scales the unit image (`1 0 0 1 x y cm … w 0 0 h 0 0 cm … /Image Do`).
     */
    const imagePlacements = (content: string) =>
      [
        ...content.matchAll(
          /1 0 0 1 ([\d.e-]+) ([\d.e-]+) cm\s+(?:1 0 0 1 0 0 cm\s+)?([\d.e-]+) 0 0 ([\d.e-]+) 0 0 cm\s+(?:1 0 0 1 0 0 cm\s+)?\/[\w-]+ Do/g,
        ),
      ].map(([, x, y, w, h]) => [x, y, w, h].map(Number));

    it("stacks the bands from the top over the same page", async () => {
      const [widthMm, heightMm] = [279.4, 444]; // 3300 × 5244 px at 300 DPI, 17.3 MP
      const bands = [
        { png: PNG_1x1, heightPx: 2622 },
        { png: PNG_1x1, heightPx: 2622 },
      ];
      const page = (b: PrintPage["bands"]): PageInput => ({
        code: "FRONT",
        widthMm,
        heightMm,
        bands: b,
      });
      const banded = await PDFDocument.load(await buildPrintPdf(job([page(bands)])));
      const whole = await PDFDocument.load(
        await buildPrintPdf(job([page([{ png: PNG_1x1, heightPx: 5244 }])])),
      );

      expect(banded.getPage(0).getSize()).toEqual(whole.getPage(0).getSize());
      const [w, h] = [mmToPt(widthMm), mmToPt(heightMm)];
      const placements = imagePlacements(pageContent(banded));
      expect(placements).toHaveLength(2);
      expectArgs(placements[0]!, [0, h / 2, w, h / 2]); // the first band is the top half
      expectArgs(placements[1]!, [0, 0, w, h / 2]);
      expectArgs(imagePlacements(pageContent(whole))[0]!, [0, 0, w, h]);
    });

    it("draws every band over its own share only, so translucent ink at a join keeps its opacity", async () => {
      const pdf = await PDFDocument.load(
        await buildPrintPdf(
          job([
            {
              code: "FRONT",
              widthMm: 100,
              heightMm: 100,
              bands: [
                { png: PNG_1x1, heightPx: 2 },
                { png: PNG_1x1, heightPx: 2 },
              ],
            },
          ]),
        ),
      );
      const [w, h] = [mmToPt(100), mmToPt(100)];
      const [top, bottom] = imagePlacements(pageContent(pdf));
      // Edge to edge: a row painted by two bands would blend a 50 % ink twice, into 75 %.
      expectArgs(top!, [0, h / 2, w, h / 2]);
      expectArgs(bottom!, [0, 0, w, h / 2]);
      expect(top![1]).toBeCloseTo(bottom![1]! + bottom![3]!, 9);
    });

    it("gives each band its share of the page by its rows", async () => {
      const pdf = await PDFDocument.load(
        await buildPrintPdf(
          job([
            {
              code: "FRONT",
              widthMm: 100,
              heightMm: 100,
              bands: [
                { png: PNG_1x1, heightPx: 3 },
                { png: PNG_1x1, heightPx: 1 },
              ],
            },
          ]),
        ),
      );
      const h = mmToPt(100);
      const [top, bottom] = imagePlacements(pageContent(pdf));
      expectArgs(top!, [0, h / 4, mmToPt(100), (3 * h) / 4]);
      expectArgs(bottom!, [0, 0, mmToPt(100), h / 4]);
    });
  });
});

/** `object` as the raw stream it must be (pdf-lib's typed `lookup` takes no stream class). */
function rawStream(object: unknown): PDFRawStream {
  expect(object).toBeInstanceOf(PDFRawStream);
  return object as PDFRawStream;
}

describe("design file PDF/X-4", () => {
  const cup = areaFramed(createSurfaces(cup12oz).byCode.BODY!);
  const cupPage = (overrides: Partial<PageInput> = {}): PageInput => ({
    code: "BODY",
    widthMm: cup.flatBounds.width,
    heightMm: cup.flatBounds.height,
    bands: [{ png: PNG_1x1, heightPx: 1 }],
    guides: cup.guides(),
    ...overrides,
  });
  const load = async (pages: PageInput[] = [cupPage()], title?: string) => {
    const bytes = await buildPrintPdf(job(pages, title));
    // Loading must not stamp a new ModDate: the test reads the dates the file was written with.
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    return { raw: Buffer.from(bytes).toString("latin1"), pdf };
  };

  it("draws a vector page instead of its bands: its content, images, alphas and layers", async () => {
    const vector = {
      content: "/OC /VL0 BDC\nq\n/VGs0 gs\n/VIm0 Do\nQ\nEMC",
      images: [PNG_1x1],
      alphas: [0.5],
      forms: [],
      layers: ["1 · Ảnh / logo"],
    };
    const { pdf } = await load([cupPage({ bands: [], vector })]);
    const page = pdf.getPage(0).node;
    const resources = page.Resources()!;
    const sub = (key: string) => resources.lookup(PDFName.of(key), PDFDict);
    const image = rawStream(sub("XObject").lookup(PDFName.of("VIm0")));
    expect(image.dict.lookup(PDFName.of("ColorSpace"), PDFArray).lookup(0)).toBe(
      PDFName.of("ICCBased"),
    );
    const state = sub("ExtGState").lookup(PDFName.of("VGs0"), PDFDict);
    expect(state.get(PDFName.of("ca"))).toEqual(PDFNumber.of(0.5));
    // Nothing overprints: there is no white plate under the art.
    expect(state.get(PDFName.of("OP"))).toBeUndefined();
    expect(sub("ColorSpace").get(PDFName.of("VCs"))).toBeDefined();
    expect(sub("Properties").get(PDFName.of("VL0"))).toBeDefined();
    // The art is the page's first content stream: the guides come after it.
    const contents = page.Contents();
    expect(contents).toBeInstanceOf(PDFArray);
    const first = rawStream(pdf.context.lookup((contents as PDFArray).get(0)));
    expect(new TextDecoder().decode(decodePDFRawStream(first).decode())).toBe(vector.content);
  });

  it("refuses a page with neither bands nor vectors", async () => {
    await expect(load([cupPage({ bands: [] })])).rejects.toThrow(/needs its raster/);
  });

  it("declares PDF 1.6, the version PDF/X-4 is built on", async () => {
    const { raw } = await load();
    expect(raw.startsWith("%PDF-1.6")).toBe(true);
  });

  it("names the CMYK printing condition and embeds its profile as the OutputIntent", async () => {
    const { pdf } = await load();
    const intents = pdf.catalog.lookup(PDFName.of("OutputIntents"), PDFArray);
    expect(intents.size()).toBe(1);
    const intent = intents.lookup(0, PDFDict);
    const text = (key: string) => intent.lookup(PDFName.of(key), PDFString).decodeText();
    expect(intent.lookup(PDFName.of("S"))).toBe(PDFName.of("GTS_PDFX"));
    expect(text("OutputConditionIdentifier")).toBe("FOGRA39");
    expect(text("Info")).toBe("ISO Coated v2 (ECI)");
    expect(text("RegistryName")).toBe("http://www.color.org");
    const profile = rawStream(intent.lookup(PDFName.of("DestOutputProfile")));
    expect(profile.dict.lookup(PDFName.of("N"), PDFNumber).asNumber()).toBe(4);
    expect([...decodePDFRawStream(profile).decode()]).toEqual([1, 2, 3, 4]);
  });

  it("writes the XMP packet with the PDF/X version, and Info entries that agree with it", async () => {
    const { pdf } = await load([cupPage()], "Ly <quán> & A");
    const metadata = rawStream(pdf.catalog.lookup(PDFName.of("Metadata")));
    expect(metadata.dict.has(PDFName.of("Filter"))).toBe(false);
    const xmp = new TextDecoder().decode(metadata.getContents());
    expect(xmp).toContain("<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>");
    expect(xmp).toContain('<rdf:li xml:lang="x-default">Ly &#60;quán&#62; &#38; A</rdf:li>');
    expect(xmp).toContain("<xmp:CreateDate>2026-11-18T03:04:05Z</xmp:CreateDate>");
    expect(xmp).toContain("<xmp:ModifyDate>2026-11-18T03:04:05Z</xmp:ModifyDate>");
    expect(xmp).toContain("<pdf:Trapped>False</pdf:Trapped>");
    expect(xmp).toContain(
      "<xmpMM:DocumentID>uuid:01234567-89ab-cdef-0123-456789abcdef</xmpMM:DocumentID>",
    );
    expect(xmp).toContain("<xmpMM:VersionID>1</xmpMM:VersionID>");
    expect(xmp).toContain("<xmpMM:RenditionClass>default</xmpMM:RenditionClass>");

    expect(pdf.getTitle()).toBe("Ly <quán> & A");
    expect(pdf.getCreationDate()).toEqual(new Date("2026-11-18T03:04:05Z"));
    expect(pdf.getModificationDate()).toEqual(new Date("2026-11-18T03:04:05Z"));
    const info = pdf.context.lookup(pdf.context.trailerInfo.Info, PDFDict);
    expect(info.lookup(PDFName.of("Trapped"))).toBe(PDFName.of("False"));
    expect(xmp).toContain(`<pdf:Producer>${pdf.getProducer()}</pdf:Producer>`);
  });

  it("keeps the XMP packet well-formed: one packet, escaped title", () => {
    const xmp = pdfxMetadata({
      title: `"A" & 'B'`,
      documentId: DOCUMENT_ID,
      createdAt: CREATED_AT,
    });
    expect(xmp.match(/<\?xpacket /g)).toHaveLength(2);
    expect(xmp).toContain(">&#34;A&#34; &#38; &#39;B&#39;<");
  });

  it("sets the trailer /ID from the document id, and refuses an id that is not 32 hex digits", async () => {
    const { pdf } = await load();
    const id = pdf.context.trailerInfo.ID as PDFArray;
    expect(id.size()).toBe(2);
    for (const i of [0, 1]) expect(id.lookup(i, PDFHexString).asString()).toBe(DOCUMENT_ID);
    await expect(buildPrintPdf({ ...job([cupPage()]), documentId: "not-an-id" })).rejects.toThrow(
      /32-hex-digit/,
    );
  });

  it("tags every image with the sRGB profile (ICCBased), never DeviceRGB", async () => {
    const { pdf, raw } = await load([cupPage(), frontPage()]);
    expect(raw).not.toContain("/DeviceRGB");
    const spaces = [0, 1].map((index) => {
      const xObjects = pdf.getPage(index).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
      const [key] = xObjects.keys();
      return rawStream(xObjects.lookup(key!)).dict.lookup(PDFName.of("ColorSpace"), PDFArray);
    });
    for (const space of spaces) {
      expect(space.lookup(0)).toBe(PDFName.of("ICCBased"));
      const profile = space.lookup(1, PDFRawStream);
      expect(profile.dict.lookup(PDFName.of("N"), PDFNumber).asNumber()).toBe(3);
      expect([...decodePDFRawStream(profile).decode()]).toEqual([5, 6, 7]);
    }
    // One profile object, shared by every image.
    expect(spaces[0]!.get(1)).toBe(spaces[1]!.get(1));
  });

  // PDF/X-4 §6.2.4.3: no DeviceRGB beside a CMYK OutputIntent. The strip came out paler than the background it goes on
  // from, which is in the profile's space.
  it("paints the background's bleed in the artwork's own colour space, under the artwork and the guides", async () => {
    const vector = { content: "q Q", images: [], alphas: [], forms: [], layers: [] };
    const bleed = { bleedMm: 3, bleedFill: [0.8, 0.5, 0.3] } as const;
    for (const page of [cupPage(bleed), cupPage({ ...bleed, bands: [], vector })]) {
      const { pdf } = await load([page]);
      const node = pdf.getPage(0).node;
      const [first, ...rest] = (node.Contents() as PDFArray)
        .asArray()
        .map((ref) => decodePDFRawStream(rawStream(pdf.context.lookup(ref))).decode())
        .map((bytes) => new TextDecoder("latin1").decode(bytes));
      expect(first).toMatch(/^q\n\/VCs cs\n0\.8 0\.5 0\.3 sc\n/);
      expect([first, ...rest].join("\n")).not.toMatch(/ rg$/m);
      expect(first).not.toContain("BDC");
      expect(rest.at(-1)).toContain("/OCGuides BDC");
      const spaces = node.Resources()!.lookup(PDFName.of("ColorSpace"), PDFDict);
      expect(spaces.lookup(PDFName.of("VCs"), PDFArray).lookup(0)).toBe(PDFName.of("ICCBased"));
    }
  });

  it("boxes a cup page: the trim is the band's bounding box, as BE `CupGeometry.box`", async () => {
    const { pdf } = await load();
    const page = pdf.getPage(0);
    // The band sampled finely through the surface's own mapping fills the page edge to edge.
    const [u0, u1] = cup.uRange;
    const [v0, v1] = cup.vRange;
    const points = Array.from({ length: 4001 }, (_, i) => u0 + ((u1 - u0) * i) / 4000).flatMap(
      (u) => [cup.toFlat(u, v0), cup.toFlat(u, v1)],
    );
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    expect(Math.min(...xs)).toBeCloseTo(0, 2);
    expect(Math.min(...ys)).toBeCloseTo(0, 2);
    expect(Math.max(...xs)).toBeCloseTo(cup.flatBounds.width, 2);
    expect(Math.max(...ys)).toBeCloseTo(cup.flatBounds.height, 2);
    const bounds = pathBounds(cup.outline());
    expect(bounds.width).toBeCloseTo(cup.flatBounds.width, 3);
    for (const box of [page.getBleedBox(), page.getTrimBox()]) {
      expectArgs(
        [box.x, box.y, box.width, box.height],
        [0, 0, mmToPt(cup.flatBounds.width), mmToPt(cup.flatBounds.height)],
      );
    }
    // The page holds the cup's whole outline, which reaches past the band, with the margin round it.
    const media = page.getMediaBox();
    const product = cup.guides().find((guide) => guide.kind === "product")!;
    const outline = pathBounds(product.path);
    const m = mmToPt(PAGE_MARGIN_MM);
    expect(media.x).toBeCloseTo(mmToPt(Math.min(0, outline.x)) - m, 2);
    expect(media.width).toBeCloseTo(
      mmToPt(Math.max(cup.flatBounds.width, outline.x + outline.width) - Math.min(0, outline.x)) +
        2 * m,
      2,
    );
    expect(media.height).toBeGreaterThan(mmToPt(cup.flatBounds.height) + 2 * m);
  });

  it("puts the product's and the area's lines on their own layer, on by default so a viewer shows them", async () => {
    const { pdf } = await load();
    const properties = pdf.catalog.lookup(PDFName.of("OCProperties"), PDFDict);
    const layer = properties.lookup(PDFName.of("OCGs"), PDFArray).get(0);
    const ocg = pdf.context.lookup(layer, PDFDict);
    expect(ocg.lookup(PDFName.of("Type"))).toBe(PDFName.of("OCG"));
    expect(ocg.lookup(PDFName.of("Name"), PDFHexString).decodeText()).toBe(GUIDES_LAYER_NAME);
    const defaults = properties.lookup(PDFName.of("D"), PDFDict);
    expect(defaults.lookup(PDFName.of("Name"), PDFHexString).decodeText()).toBe("Mặc định");
    expect(defaults.has(PDFName.of("OFF"))).toBe(false);
    expect(defaults.has(PDFName.of("AS"))).toBe(false); // PDF/X-4 forbids auto-state

    const resources = pdf.getPage(0).node.Resources()!;
    expect(resources.lookup(PDFName.of("Properties"), PDFDict).get(PDFName.of("OCGuides"))).toBe(
      layer,
    );
    const content = pageContent(pdf);
    const begin = content.indexOf("/OC /OCGuides BDC");
    expect(begin).toBeGreaterThan(-1);
    expect(content.indexOf("EMC", begin)).toBeGreaterThan(begin);
  });

  it("writes no layer when no page has guides", async () => {
    const { pdf } = await load([cupPage({ guides: [] })]);
    expect(pdf.catalog.has(PDFName.of("OCProperties"))).toBe(false);
    expect(pageContent(pdf)).not.toContain("BDC");
  });
});

describe("printBands", () => {
  it("draws a page within the limit as one band", () => {
    expect(printBands(3000, 4000)).toEqual([{ y0Px: 0, heightPx: 4000 }]);
  });

  it("splits a page over 16 MP into even bands, edge to edge, no row drawn twice", () => {
    const bands = printBands(3300, 5244); // 17.3 MP
    expect(bands).toEqual([
      { y0Px: 0, heightPx: 2622 },
      { y0Px: 2622, heightPx: 2622 },
    ]);
    expect(bands.every(({ heightPx }) => 3300 * heightPx <= MAX_BAND_PIXELS)).toBe(true);
  });

  it("covers every row exactly once, whatever the size, each canvas within the limit", () => {
    for (const [width, height] of [
      [4000, 4001],
      [8192, 8192],
      [12_000, 9_999],
      [1, 50_000_000],
    ] as const) {
      const bands = printBands(width, height);
      let next = 0;
      for (const band of bands) {
        expect(Object.keys(band).toSorted()).toEqual(["heightPx", "y0Px"]);
        expect(band.y0Px).toBe(next);
        expect(width * band.heightPx).toBeLessThanOrEqual(MAX_BAND_PIXELS);
        next += band.heightPx;
      }
      expect(next).toBe(height);
    }
  });
});

describe("sheet PDF", () => {
  it("defaults to A4 and draws the PNG as an image", async () => {
    const pdf = await PDFDocument.load(await buildSheetPdf(PNG_1x1));
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect(width).toBeCloseTo(mmToPt(210), 2);
    expect(height).toBeCloseTo(mmToPt(297), 2);
    const xObjects = pdf.getPage(0).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
    expect(xObjects.keys()).toHaveLength(1);
  });

  it("takes a custom page size", async () => {
    const pdf = await PDFDocument.load(await buildSheetPdf(PNG_1x1, 148, 210));
    const { width, height } = pdf.getPage(0).getSize();
    expect(width).toBeCloseTo(mmToPt(148), 2);
    expect(height).toBeCloseTo(mmToPt(210), 2);
  });
});
