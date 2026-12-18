import { describe, expect, it } from "vitest";

import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";

import { cupView } from "../cup-view";
import { cup12oz } from "../engine/__tests__/fixtures";
import type { PrintOption } from "../print-option-schema";

const base = MOCK_PRINT_OPTIONS[0];
if (!base) throw new Error("expected a mock print option");
const option = (patch: Partial<PrintOption>): PrintOption => ({ ...base, ...patch });
const model = cup12oz.model;
if (model.kind !== "parametric-cup") throw new Error("expected a cup fixture");

/** The x extent of an SVG path made of M/L commands. */
function xSpan(d: string): number {
  const xs = [...d.matchAll(/[ML](-?[\d.]+) -?[\d.]+/g)].map((m) => Number(m[1]));
  return Math.max(...xs) - Math.min(...xs);
}

describe("cupView (SF-2 launcher cup)", () => {
  it("prints one patch in front for one side, narrower than a wrap", () => {
    const one = cupView(model, option({ printLayout: "ONE_SIDE", frameWidthMm: 60 }));
    const wrap = cupView(model, option({ printLayout: "FULL_WRAP", frameWidthMm: null }));
    expect(one.printed).toHaveLength(1);
    expect(wrap.printed).toHaveLength(1);
    expect(xSpan(one.printed[0] ?? "")).toBeLessThan(xSpan(wrap.printed[0] ?? ""));
  });

  it("two sides shows both side frames as far as each is on the near side", () => {
    const two = cupView(model, option({ printLayout: "TWO_SIDES", frameWidthMm: 60 }));
    expect(two.printed.length).toBeGreaterThanOrEqual(1);
    expect(two.printed.length).toBeLessThanOrEqual(2);
  });

  it("a wider cup draws a wider figure, a shorter frame a shorter patch", () => {
    const tall = cupView(model, option({ printLayout: "FULL_WRAP", frameWidthMm: null }));
    const short = cupView(
      model,
      option({ printLayout: "FULL_WRAP", frameWidthMm: null, frameHeightMm: 20 }),
    );
    const wide = cupView(
      { ...model, topDiameterMm: model.topDiameterMm + 20 },
      option({ printLayout: "FULL_WRAP" }),
    );
    expect(wide.box[2]).toBeGreaterThan(tall.box[2]);
    expect(short.printed[0]).not.toEqual(tall.printed[0]);
  });
});
