// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { emptyDocument } from "../document/factory";
import { buildBriefPdf } from "../export/brief-pdf";
import { drawBriefPage } from "../export/brief/draw";
import { briefPages } from "../export/brief/layout";
import { buildDesignBrief } from "../export/brief/model";
import type { BriefCtx } from "../export/brief/pen";
import { createPdfCanvas, type TextSetter } from "../export/pdf-canvas";
import { createSurfaces } from "../surfaces";
import { cup12oz, FONTS, sizer, textEl } from "./fixtures";

// The design brief written as text (TECHNICAL_SPEC): a printer selects, copies and searches it.

const FLIP = [1, 0, 0, -1, 0, 100] as const;
const noOutlines = () => null;
/** Every run set in `/F` as its char codes, 2 px a letter at the font string's size. */
const setter: TextSetter = (text, font) =>
  text.includes("?")
    ? null
    : {
        name: font.includes("700") ? "Fb" : "F",
        hex: `<${[...text].map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("")}>`,
        advance: [...text].length * 2,
      };

describe("createPdfCanvas with a text setter", () => {
  it("writes filled text as text in the setter's font, upright, at the font string's size", () => {
    const pdf = createPdfCanvas(FLIP, noOutlines, "art", setter);
    pdf.ctx.fillStyle = "#FF0000";
    pdf.ctx.font = "700 4px sans-serif";
    pdf.ctx.fillText("Ab", 10, 20);
    const art = pdf.finish();
    expect(art.unsupported).toBeUndefined();
    expect(art.content.split("\n")).toEqual([
      "q",
      "/VGs0 gs",
      "/VCs cs",
      "1 0 0 sc",
      "BT",
      "/Fb 4 Tf",
      // The canvas's y down flipped twice: the glyphs stand upright at (10, 100 - 20).
      "1 0 0 1 10 80 Tm",
      "<00410062> Tj",
      "ET",
      "Q",
    ]);
    expect(pdf.ctx.measureText("Abc").width).toBe(6);
  });

  it("falls back to outlines for a run the setter cannot set, and says so when there are none", () => {
    const pdf = createPdfCanvas(FLIP, noOutlines, "art", setter);
    pdf.ctx.fillText("Is it?", 0, 0);
    expect(pdf.finish().unsupported).toMatch(/without outlines/);
  });

  it("strokes dashed lines with their dashes", () => {
    const pdf = createPdfCanvas([2, 0, 0, -2, 0, 100], noOutlines);
    const ctx = pdf.ctx as BriefCtx;
    ctx.setLineDash?.([1.5, 1]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    expect(pdf.finish().content).toContain("[3 2] 0 d");
  });
});

const fontFile = (name: string) =>
  new Uint8Array(readFileSync(join(process.cwd(), "public/print/fonts", name)));
const SRGB = new Uint8Array(readFileSync(join(process.cwd(), "public/print/icc/sRGB2014.icc")));

/** Every content stream of the PDF, inflated, in order. */
function contents(pdf: Uint8Array): string {
  const bytes = Buffer.from(pdf);
  const text = bytes.toString("latin1");
  const out: string[] = [];
  const pattern = /\/FlateDecode[^]*?stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const start = match.index + match[0].length;
    const end = text.indexOf("endstream", start);
    try {
      out.push(inflateSync(bytes.subarray(start, end)).toString("latin1"));
    } catch {
      // A font program or an image: not a content stream.
    }
  }
  return out.join("\n");
}

describe("buildBriefPdf", () => {
  it("writes every page of the brief with its text in Noto Sans, embedded as subsets", async () => {
    const doc = emptyDocument(cup12oz);
    doc.surfaces.BODY = {
      background: { kind: "color", color: "#F3E7D3" },
      elements: [textEl("name", { content: "Cà Phê Mộc An", color: "#5B3A1E", bold: true })],
    };
    const brief = buildDesignBrief({
      title: "Ly quán Mộc An",
      template: cup12oz,
      surfaces: createSurfaces(cup12oz),
      document: doc,
      report: { result: "Pass", issues: [] },
      sizer,
      fonts: FONTS,
      version: 2,
      exportedAt: "09:00 20/12/2026",
      checksum: "ab".repeat(32),
    });
    const pages = briefPages(brief);
    const style = { ink: "#1A1B18", guides: { product: "#5C5E58", area: "#D23B3B" } };
    const k = 72 / 25.4;

    const pdf = await buildBriefPdf(
      { regular: fontFile("NotoSans-Regular.ttf"), bold: fontFile("NotoSans-Bold.ttf") },
      SRGB,
      297,
      210,
      async (text) => {
        // A precomposed Vietnamese letter stays one glyph, so it reads back as itself ("Địa", not "Đia").
        expect(text("ị", "400 3px sans-serif")?.hex).toMatch(/^<[0-9A-F]{4}>$/i);
        return pages.map((_, index) => {
          const recorder = createPdfCanvas([k, 0, 0, -k, 0, 210 * k], noOutlines, "art", text);
          drawBriefPage(recorder.ctx as BriefCtx, brief, pages, index, 1, style, {
            art: () => undefined,
          });
          const art = recorder.finish();
          expect(art.unsupported).toBeUndefined();
          return { content: art.content, images: [], alphas: art.alphas, layers: art.layers };
        });
      },
    );

    expect(pdf).not.toBeNull();
    const { PDFDocument } = await import("pdf-lib");
    const read = await PDFDocument.load(pdf!);
    expect(read.getPageCount()).toBe(pages.length);
    expect(read.getPage(0).getSize().width).toBeCloseTo(297 * k, 3);
    const raw = Buffer.from(pdf!).toString("latin1");
    // Two Type 0 fonts over TrueType subsets, with a ToUnicode map each: the text reads back as Vietnamese.
    expect(raw.match(/\/Subtype \/Type0/g)).toHaveLength(2);
    expect(raw.match(/\/ToUnicode/g)).toHaveLength(2);
    const streams = contents(pdf!);
    expect(streams).toMatch(/\/VFb [\d.]+ Tf/);
    expect(streams).toMatch(/\/VFr [\d.]+ Tf/);
    expect(streams).toMatch(/<[0-9A-F]+> Tj/i);
    // Parsing and subsetting two whole TrueType fonts takes a few seconds on a busy machine.
  }, 30_000);
});
