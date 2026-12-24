import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createGlyphOutliner } from "../components/studio/glyph-fonts";

import type { TextOutline } from "../engine/export/pdf-canvas";

/**
 * Oswald's Vietnamese subset as next/font serves it: one WOFF2 for weights 200–700. The numbers are
 * Chrome's own `measureText` at 1000 px (its ink box is rounded outwards to 1/64 of the size).
 */
const FILE = join(__dirname, "fonts/oswald-vietnamese.woff2");
const CHROME: [weight: number, text: string, ...box: number[]][] = [
  // weight, text, advance, left, right, ascent, descent
  [400, "Ơ", 539, 46.9, 500, 890.6, 15.6],
  [400, "Ế", 407, 62.5, 500, 1093.8, 0],
  [400, "ộ", 425, 31.3, 390.6, 796.9, 187.5],
  [400, "Ư", 543, 46.9, 562.5, 890.6, 15.6],
  [700, "Ơ", 586, 46.9, 546.9, 906.3, 15.6],
  [700, "Ế", 447, 46.9, 562.5, 1125, 0],
  [700, "ộ", 483, 31.3, 453.1, 828.1, 218.8],
  [700, "Ư", 588, 46.9, 609.4, 906.3, 15.6],
];
const STEP = 1000 / 64 + 2;

class FaceRule {
  constructor(readonly style: { getPropertyValue: (name: string) => string }) {}
}

const face: Record<string, string> = {
  "font-family": "Oswald",
  "font-style": "normal",
  "font-weight": "200 700",
  "unicode-range": "U+102-103, U+110-111, U+128-129, U+168-169, U+1A0-1A1, U+1AF-1B0, U+1EA0-1EF9",
  src: 'url("/oswald.woff2") format("woff2")',
};

function boxOf(outline: TextOutline) {
  const points = outline.commands.flatMap((cmd) =>
    cmd.c === "Z" ? [] : [[cmd.x, cmd.y] as const],
  );
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.max(...xs), -Math.min(...ys), Math.max(...ys)];
}

describe("createGlyphOutliner with a variable WOFF2", () => {
  beforeEach(() => {
    vi.stubGlobal("CSSFontFaceRule", FaceRule);
    const rule = new FaceRule({ getPropertyValue: (name) => face[name] ?? "" });
    vi.spyOn(document, "styleSheets", "get").mockReturnValue([
      { href: "http://localhost/fonts.css", cssRules: [rule] },
    ] as unknown as StyleSheetList);
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(readFileSync(FILE))));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("draws each weight as the browser does, marks included", async () => {
    const outline = await createGlyphOutliner([
      { family: "Oswald", bold: false, italic: false },
      { family: "Oswald", bold: true, italic: false },
    ]);
    for (const [weight, text, advance = 0, ...ink] of CHROME) {
      const drawn = outline(text, `${weight} 1000px Oswald`, 0);
      expect(drawn, `${text} ${weight}`).not.toBeNull();
      if (drawn === null) continue;
      expect(drawn.advance, `${text} ${weight}`).toBeCloseTo(advance, 0);
      boxOf(drawn).forEach((edge, i) => {
        expect(Math.abs(edge - (ink[i] ?? 0)), `${text} ${weight} edge ${i}`).toBeLessThan(STEP);
      });
    }
  });
});
