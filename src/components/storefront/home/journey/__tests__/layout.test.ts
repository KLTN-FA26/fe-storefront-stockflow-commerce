import { describe, expect, it } from "vitest";

import { FLAT } from "../band-scene";
import { type Box, CUP_PICTURE, cupBody, layoutFor, PIECE_ASPECT, PIECE_SPREAD } from "../layout";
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
  /** The cup and the flat piece with its line's name over it. */
  const group: Box = {
    left: cup.left,
    right: at.sheet.right,
    top: at.dims.across.top,
    bottom: cup.bottom,
  };

  it("keeps the words and the measuring lines off everything, and all of it in the picture", () => {
    const { words, sheet } = at;
    const { across, upright } = at.dims;
    for (const [box, second] of [
      [words, cup],
      [words, sheet],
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

  it("stands the cup before the flat piece's empty corner only", () => {
    const across = at.sheet.right - at.sheet.left;
    expect(cup.right).toBeGreaterThan(at.sheet.left);
    expect((cup.right - at.sheet.left) / across).toBeLessThan(0.18);
  });

  it("draws the cup and the flat piece at one scale, the piece clear of the table", () => {
    const across = at.sheet.right - at.sheet.left;
    expect(across / (cup.right - cup.left)).toBeCloseTo(PIECE_SPREAD, 3);
    expect(PIECE_SPREAD).toBeCloseTo(
      FLAT.width / ((CUP_PICTURE.right - CUP_PICTURE.left) * 800),
      2,
    );
    expect(cup.bottom - at.sheet.bottom).toBeGreaterThan(height * 0.08);
  });

  it("hangs the two of them in the middle of what the words leave free, level with the words", () => {
    expect(group.left - at.words.right).toBeCloseTo(width - group.right, 0);
    expect((group.top + group.bottom) / 2 / height).toBeCloseTo(0.476, 2);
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
