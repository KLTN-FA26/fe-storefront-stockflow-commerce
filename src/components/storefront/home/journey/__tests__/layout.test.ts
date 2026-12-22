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

  const cup = cupBody(at.flat);
  it("keeps the words and the measuring lines off everything, and all of it in the picture", () => {
    const { words, sheet } = at;
    const { across, upright } = at.dims;
    for (const [box, second] of [
      [words, cup],
      [words, sheet],
      [cup, sheet],
      [across, cup],
      [across, sheet],
      [upright, sheet],
    ] as const)
      expect(meet(box, second)).toBe(false);
    for (const box of [cup, sheet, across, upright]) {
      expect(box.right).toBeLessThanOrEqual(width);
      expect(box.top).toBeGreaterThan(0);
      expect(box.bottom).toBeLessThan(height * 0.88);
    }
  });

  it("ends the flat piece on the page's right margin, with the same air on both sides of the cup", () => {
    expect(width - at.sheet.right).toBeCloseTo((width - at.column) / 2 + 40, 6);
    const [before, after] = [cup.left - at.words.right, at.sheet.left - cup.right];
    expect(before).toBeCloseTo(after, 6);
    expect(before).toBeGreaterThan(50);
  });

  it("stands the cup, the larger thing, and the flat piece level with the words", () => {
    expect((cup.top + cup.bottom) / 2).toBeCloseTo(height / 2, 6);
    expect((at.sheet.top + at.sheet.bottom) / 2).toBeCloseTo(height / 2, 6);
    expect(cup.bottom - cup.top).toBeGreaterThan(1.5 * (at.sheet.bottom - at.sheet.top));
  });

  it("hardly moves the cup when the flat piece comes out from behind it", () => {
    const alone = cupBody(at.design);
    expect((cup.right - cup.left) / (alone.right - alone.left)).toBeGreaterThan(0.74);
    expect((alone.left + alone.right - cup.left - cup.right) / 2).toBeLessThan(width * 0.135);
  });

  it("measures the sheet's own width and height", () => {
    const { sheet, dims } = at;
    expect([dims.across.left, dims.across.right]).toEqual([sheet.left, sheet.right]);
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
