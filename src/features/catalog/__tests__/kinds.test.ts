import { describe, expect, it } from "vitest";

import { groupByKind, kindIdOf } from "../kinds";

const goods = (sku: string, title: string) => ({ sku, title });
const BROWN_8 = goods("CUP-PAPER-8OZ-KRAFT", "Ly giấy 2 lớp 8oz · Ly 8oz kraft");
const WHITE_8 = goods("CUP-PAPER-8OZ-WHT", "Ly giấy 2 lớp 8oz · Ly 8oz trắng");
const WHITE_12 = goods("CUP-PAPER-12OZ-WHT", "Ly giấy 2 lớp 12oz");
const PET = goods("CUP-PET-500ML", "Ly nhựa PET 500ml");
const PP = goods("CUP-PP-700ML", "Ly nhựa PP mờ");
const BAG = goods("BAG-KRAFT-M", "Túi giấy kraft quai xoắn");
const LID = goods("LID-90MM-BLK", "Nắp ly 90 mm");

describe("kindIdOf (the BE sends no category, docs A12)", () => {
  it.each([
    [WHITE_8, "ly-giay"],
    [BROWN_8, "ly-giay"],
    [PET, "ly-nhua"],
    [PP, "ly-nhua"],
    [BAG, "tui-giay"],
    // Its name speaks of a cup, and it is none.
    [LID, "khac"],
    [goods("PAPER-A4-80", "Giấy in A4 định lượng 80"), "khac"],
  ])("reads $title as %s", (card, kind) => {
    expect(kindIdOf(card)).toBe(kind);
  });
});

describe("groupByKind", () => {
  it("puts cups before bags before the rest, and leaves out a kind there is none of", () => {
    expect(groupByKind([LID, BAG, WHITE_8], { bySizes: false }).map(({ name }) => name)).toEqual([
      "Ly giấy",
      "Túi giấy",
      "Khác",
    ]);
    expect(groupByKind([], { bySizes: true })).toEqual([]);
  });

  it("stands the small ones first, the white one before the brown one of its size", () => {
    const cards = [WHITE_12, BROWN_8, WHITE_8];
    expect(groupByKind(cards, { bySizes: true })[0]?.cards).toEqual([WHITE_8, BROWN_8, WHITE_12]);
  });

  it("keeps the order asked of the BE otherwise", () => {
    const cards = [WHITE_12, BROWN_8, WHITE_8];
    expect(groupByKind(cards, { bySizes: false })[0]?.cards).toEqual(cards);
  });
});
