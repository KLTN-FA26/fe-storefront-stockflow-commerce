// @vitest-environment node
import { describe, expect, it } from "vitest";

import { drawBlankMap } from "../export/blank/draw";
import { blankSheets } from "../export/blank/model";
import type { BriefCtx } from "../export/brief/pen";
import { createSurfaces } from "../surfaces";
import type { FrameRules } from "../surfaces/print-frames";
import type { CupModel, CustomizationTemplate } from "../template/schema";
import { bagM, boxM, cup12oz, recordingCtx } from "./fixtures";

const sheetsOf = (template: CustomizationTemplate, rules: FrameRules | null = null) =>
  blankSheets(
    createSurfaces(template),
    { kind: template.model.kind, leastDpi: 300 },
    rules,
    (code) => template.printAreas.find((area) => area.code === code)!.name,
  );
const sizes = (sheets: ReturnType<typeof sheetsOf>) =>
  sheets.map(({ name, widthMm, heightMm }) => [name, widthMm, heightMm]);

/** How far round the 12 oz cup it is halfway down what prints: read off the cone, not off the drawing. */
const { topDiameterMm: rim, bottomDiameterMm: base, heightMm, ...band } = cup12oz.model as CupModel;
const slant = Math.hypot(heightMm, (rim - base) / 2);
const halfway = (band.bandTopOffsetMm + slant - band.bandBottomOffsetMm) / 2;
const round = Math.PI * (rim - ((rim - base) * halfway) / slant);
const bandHeight = slant - band.bandTopOffsetMm - band.bandBottomOffsetMm;

describe("blankSheets", () => {
  it("gives a box a page a face, each exactly as large as the face", () => {
    expect(sizes(sheetsOf(boxM))).toEqual([
      ["Mặt nắp", 200, 150],
      ["Mặt trước", 200, 80],
      ["Mặt sau", 200, 80],
      ["Mặt trái", 150, 80],
      ["Mặt phải", 150, 80],
      ["Mặt đáy", 200, 150],
    ]);
  });

  it("leaves out what the print choice leaves blank", () => {
    expect(sizes(sheetsOf(boxM, { printLayout: "ONE_SIDE" }))).toEqual([["Mặt nắp", 200, 150]]);
    expect(sheetsOf(bagM, { printLayout: "TWO_SIDES" }).map(({ code }) => code)).toEqual([
      "FRONT",
      "BACK",
    ]);
  });

  it("lays a cup's wall straight, as wide as the cup is round halfway down what prints", () => {
    const [wall, ...rest] = sheetsOf(cup12oz, {
      printLayout: "FULL_WRAP",
      seamMode: "GLUE",
      seamGapMm: 12,
      safeSideMm: 4,
    });
    expect(rest).toEqual([]);
    expect(wall!.widthMm).toBeCloseTo(round, 3);
    expect(wall!.heightMm).toBeCloseTo(bandHeight, 6);
    // Half the strip at each edge of the page, where the two edges meet on the cup.
    expect(wall!.seamMm).toBeCloseTo(6, 0);
    expect(wall!.seamMode).toBe("GLUE");
    // Words stay 4 mm clear of the strip, not of the page's edge.
    expect(wall!.safe.side).toBeCloseTo(6 + 4, 0);
  });

  it("gives a cup printed in frames a page a frame, by the names of the studio's two tabs", () => {
    const [one, ...none] = sheetsOf(cup12oz, { printLayout: "ONE_SIDE", frameWidthMm: 60 });
    expect(none).toEqual([]);
    expect(one!.widthMm).toBeCloseTo(60, 0);
    expect(one!.seamMm).toBe(0);
    const two = sheetsOf(cup12oz, { printLayout: "TWO_SIDES", frameWidthMm: 60 });
    expect(two.map(({ name }) => name)).toEqual(["Mặt trước", "Mặt sau"]);
  });
});

describe("the picture a page asks for", () => {
  const pictures = (sheets: ReturnType<typeof sheetsOf>) =>
    sheets.map(({ dpi, widthPx, heightPx }) => [dpi, widthPx, heightPx]);

  it("is as sharp as asked on a flat face, in whole pixels that are never too few", () => {
    const [lid, front] = pictures(sheetsOf(boxM));
    // 200 × 150 mm and 200 × 80 mm at 300 DPI: 2362.2 × 1771.7 and 2362.2 × 944.9.
    expect([lid, front]).toEqual([
      [300, 2363, 1772],
      [300, 2363, 945],
    ]);
  });

  it("is sharper round a cup, where it fans out towards the rim", () => {
    const [wall] = sheetsOf(cup12oz, { printLayout: "FULL_WRAP", seamMode: "GLUE", seamGapMm: 12 });
    // How much longer the wall is round at the top of what prints than halfway down, read off the cone.
    const widest = Math.PI * (rim - ((rim - base) * band.bandTopOffsetMm) / slant);
    expect(wall!.dpi).toBeGreaterThan((300 * widest) / round);
    expect(wall!.dpi).toBeLessThan(((300 * widest) / round) * 1.06);
    expect(wall!.dpi % 10).toBe(0);
    expect(wall!.widthPx).toBe(Math.ceil((wall!.widthMm / 25.4) * wall!.dpi));
  });
});

describe("drawBlankMap", () => {
  const style = { ink: "#1A1B18", guides: { product: "#5C5E58", area: "#D23B3B" } };
  const written = (calls: ReturnType<typeof recordingCtx>["calls"]) =>
    calls.flatMap(([name, text]) => (name === "fillText" ? [text] : []));

  it("says at how many DPI and of how many pixels each page's picture is to be", () => {
    const { ctx, calls } = recordingCtx({ glyphWidth: () => 1 });
    const map = {
      title: "Hộp bánh",
      choice: null,
      kind: boxM.model.kind,
      surfaces: createSurfaces(boxM),
      rules: null,
      sheets: sheetsOf(boxM),
      nameOf: (code: string) => code,
    };
    drawBlankMap(ctx as BriefCtx, map, style, "Phủ kín mặt in");
    expect(written(calls)).toEqual(
      expect.arrayContaining(["2363 × 1772 px", expect.stringContaining("300 DPI")]),
    );
  });

  it("writes a face's page under its size where the face is too narrow for both side by side", () => {
    const { ctx, calls } = recordingCtx({ glyphWidth: (text) => text.length * 1.3 });
    const map = {
      title: "Túi giấy",
      choice: null,
      kind: bagM.model.kind,
      surfaces: createSurfaces(bagM),
      rules: null,
      sheets: sheetsOf(bagM),
      nameOf: (code: string) => code,
    };
    drawBlankMap(ctx as BriefCtx, map, style, "Phủ kín mặt in");

    expect(written(calls)).toEqual(expect.arrayContaining(["260 × 280 mm · trang 2", "trang 5"]));
    expect(written(calls)).not.toContain("120 × 280 mm · trang 5");
  });
});
