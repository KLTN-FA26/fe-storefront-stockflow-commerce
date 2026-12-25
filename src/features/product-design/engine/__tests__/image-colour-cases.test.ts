import { describe, expect, it } from "vitest";

import { migrateDocument } from "../document/factory";
import { applyImageMeasurement, type MeasuredImage } from "../document/image-inks";
import { countColours, hasContinuousImage, normalizeInks } from "../document/inks";
import { MAX_INKS } from "../document/schema";
import type { PreflightPrintOption } from "../preflight/rules/print-option";
import { VARIANT_OK } from "../preflight/rules/variant";
import { runPreflight } from "../preflight/run";
import { createSurfaces } from "../surfaces";
import type { CustomizationTemplate } from "../template/schema";
import { bagM, sizer } from "./fixtures";
import cases from "./image-colour-cases.json";

// docs 12 BR-05 (settled 2026-12-24): the studio must count what the server will. `image-colour-cases.json` is the
// BE's own table (`src/test/resources/design/image-colour-cases.json`, `LayoutInksTest`), copied word for word: change
// it there first.

type Case = (typeof cases)[number];

/** Rules only the server answers: it reads the files itself at submission. */
const SERVER_ONLY = new Set(["COLOR_COUNT_UNCERTAIN"]);
const WHITE = new Set(["paper-white", "kraft-white"]);

const placed = (name: string) => ({
  name,
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { u: 60, v: 60, rotationDeg: 0, scale: 1 },
});

function layoutOf({ listed, texts, images }: Case) {
  return migrateDocument({
    schemaVersion: 2,
    templateCode: bagM.code,
    sku: bagM.sku,
    print: {
      methodCode: "M",
      layout: "L",
      underbase: false,
      inks: listed.map((hex) => ({ hex })),
    },
    surfaces: {
      FRONT: {
        background: { kind: "none" },
        elements: [
          ...texts.map((color, i) => ({
            id: `text-${i}`,
            ...placed("Chữ"),
            type: "text",
            content: "FLORIA",
            fontCode: "roboto",
            sizePt: 14,
            color,
            align: "center",
            bold: false,
            italic: false,
            letterSpacingEm: 0,
            lineHeight: 1.2,
          })),
          ...images.map((image, i) => ({
            id: `image-${i}`,
            ...placed("logo.png"),
            type: "image",
            assetId: `asset-${i}`,
            naturalWidthPx: 1536,
            naturalHeightPx: 1024,
            widthMm: 40,
            heightMm: 27,
            flipX: false,
            flipY: false,
            tone: image.declaredTone,
            inks: image.declaredInks,
          })),
        ],
      },
    },
  });
}

describe("the colours of a design's images, counted as the server counts them", () => {
  it.each(cases.map((row) => [row.name, row] as const))("%s", (_name, row) => {
    const whiteStock = WHITE.has(row.material);
    const { policy, ...method } = row.method;
    const option: PreflightPrintOption = {
      ...method,
      methodCode: "M",
      printLayout: "L",
      whiteUnderbase: false,
      overLimitPolicy: policy,
    };
    const template: CustomizationTemplate = {
      ...bagM,
      stock: { code: row.material, name: "Chất liệu thử", tone: whiteStock ? "WHITE" : "OTHER" },
    };

    // Written twice: a second reading of the same images changes nothing.
    let document = normalizeInks(layoutOf(row));
    for (const _round of [1, 2]) {
      const before = document;
      row.images.forEach((image, i) => {
        if (!image.read) return;
        const measured = { ...image, tone: image.tone as MeasuredImage["tone"] };
        document = applyImageMeasurement(document, "FRONT", `image-${i}`, measured, {
          whiteStock,
          whiteInk: method.whiteInk,
        });
      });
      if (_round === 2) expect(document).toBe(before);
    }

    const { print } = document;
    if (!print) throw new Error("the layout has a print block");
    const count = countColours(print, option, whiteStock, hasContinuousImage(document));
    expect(count.colours).toBe(row.colours);
    expect(print.inks.length).toBeLessThanOrEqual(MAX_INKS);

    const report = runPreflight({
      document,
      template,
      surfaces: createSurfaces(template),
      sizer,
      assets: {},
      fontStatus: {},
      variant: { ...VARIANT_OK, printOptions: [option] },
    });
    const colourRules = report.issues
      .filter(({ ruleId }) =>
        ["COLOR_COUNT_EXCEEDED", "TONE_NOT_ALLOWED", "WHITE_NOT_AVAILABLE"].includes(ruleId),
      )
      .map(({ ruleId, level }) => `${ruleId} ${level}`);
    const level = policy === "REVIEW" ? "note" : "fail";
    expect(colourRules).toEqual(
      row.rules.filter((rule) => !SERVER_ONLY.has(rule)).map((rule) => `${rule} ${level}`),
    );
  });
});
