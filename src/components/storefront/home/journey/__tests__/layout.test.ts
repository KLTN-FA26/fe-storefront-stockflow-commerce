import { describe, expect, it } from "vitest";

import { type Box, cupBody, layoutFor, PIECE_ASPECT } from "../layout";
import measured from "../papers.measured.json";
import { STAMPS, TOTAL } from "../papers";

/** The windows the page is looked at in, less the header over the stage. */
const HEADER = 108;
const WINDOWS = [
  [1480, 740],
  [1853, 780],
  [1440, 900],
  [1920, 1080],
] as const;

const meet = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe.each(WINDOWS)("the stage in a window of %i by %i", (width, tall) => {
  const height = tall - HEADER;
  const at = layoutFor(width, height);

  it("keeps the cup, the sheet, its measuring lines and the words off each other", () => {
    const things = Object.entries({
      words: at.words,
      cup: cupBody(at.flat),
      sheet: at.sheet,
      across: at.dims.across,
      upright: at.dims.upright,
    });
    for (const [index, [name, box]] of things.entries())
      for (const [other, second] of things.slice(index + 1))
        expect(meet(box, second), `${name} on ${other}`).toBe(false);
    for (const [name, box] of things.slice(1)) {
      expect(box.right, name).toBeLessThanOrEqual(width);
      expect(box.top, name).toBeGreaterThan(0);
      expect(box.bottom, name).toBeLessThan(height * 0.88);
    }
  });

  it("measures the sheet's own width and height", () => {
    const { sheet, dims } = at;
    expect([dims.across.left, dims.across.right]).toEqual([sheet.left, sheet.right]);
    expect([dims.upright.top, dims.upright.bottom]).toEqual([sheet.top, sheet.bottom]);
    expect((sheet.right - sheet.left) / (sheet.bottom - sheet.top)).toBeCloseTo(PIECE_ASPECT, 3);
  });

  it("stands the cup, the blanks and the aisle clear of the words", () => {
    expect(cupBody(at.design).left).toBeGreaterThan(at.words.right);
    expect(cupBody(at.hero).right).toBeLessThan(width);
    expect(at.stacks.left).toBeGreaterThan(at.words.right);
    expect(at.aisle.x * width).toBeGreaterThan(at.words.right);
  });
});

describe("the marks on the papers", () => {
  const covers = (mark: readonly number[], line: readonly number[]) =>
    mark[0]! <= line[0]! &&
    mark[1]! <= line[1]! &&
    mark[0]! + mark[2]! >= line[0]! + line[2]! &&
    mark[1]! + mark[3]! >= line[1]! + line[3]!;

  it("draws the highlighter over the total's words and figure, and over no other line", () => {
    const { label, figure } = measured.quote.total;
    expect(covers(TOTAL, label)).toBe(true);
    expect(covers(TOTAL, figure)).toBe(true);
    expect(TOTAL[3]).toBeLessThan(label[3]! * 1.5);
  });

  it("covers every line of a signature by its own stamp", () => {
    measured.signed.stamps.forEach((stamp, index) => {
      for (const line of stamp.lines) expect(covers(STAMPS[index]!, line)).toBe(true);
    });
  });
});
