import { describe, expect, it } from "vitest";

import { productAnchor, PRODUCTS } from "@/content/pages/products";

import { groupByKind, kindAnchor, kindAt, kindIdOf, KINDS, sizesOf, usualOf } from "../kinds";

const goods = (sku: string, title: string) => ({ sku, title });
const BROWN_8 = goods("CUP-PAPER-8OZ-KRAFT", "Ly giấy 2 lớp 8oz · Ly 8oz kraft");
const WHITE_8 = goods("CUP-PAPER-8OZ-WHT", "Ly giấy 2 lớp 8oz · Ly 8oz trắng");
const WHITE_12 = goods("CUP-PAPER-12OZ-WHT", "Ly giấy 2 lớp 12oz");
const WHITE_16 = goods("CUP-PAPER-16OZ-WHT", "Ly giấy 2 lớp 16oz");
const PET = goods("CUP-PET-500ML", "Ly nhựa PET 500ml");
const PP = goods("CUP-PP-700ML", "Ly nhựa PP mờ");
const BAG = goods("BAG-KRAFT-M", "Túi giấy kraft quai xoắn");
const LID = goods("LID-90MM-BLK", "Nắp ly 90 mm");

describe("the kinds of goods", () => {
  it("are the products of the public page, each at the address its own place has there", () => {
    expect(KINDS.map(({ id }) => kindAnchor(id))).toEqual([
      ...PRODUCTS.items.map(({ code }) => productAnchor(code)),
      "khac",
    ]);
    for (const { id } of KINDS) expect(kindAt(kindAnchor(id))).toBe(id);
    expect(kindAt("ly-giay")).toBeNull();
  });
});

describe("kindIdOf (the BE sends no category, docs A12)", () => {
  it.each([
    [WHITE_8, "CUP_PAPER_WHITE"],
    [BROWN_8, "CUP_KRAFT"],
    [PET, "CUP_PET"],
    [PP, "CUP_PP"],
    [goods("TO-GIAY-750ML", "Tô giấy kraft in logo - 750 ml"), "BOWL_KRAFT"],
    [BAG, "BAG_KRAFT_BROWN"],
    [goods("BAG-WHITE-M", "Túi giấy trắng quai xoắn"), "BAG_KRAFT_WHITE"],
    [goods("HOP-BANH-M", "Hộp giấy đựng bánh in logo - cỡ M"), "BOX_WHITE"],
    // Its name speaks of a cup, and it is none.
    [LID, "OTHER"],
    [goods("PAPER-A4-80", "Giấy in A4 định lượng 80"), "OTHER"],
  ])("reads $title as %s", (card, kind) => {
    expect(kindIdOf(card)).toBe(kind);
  });
});

describe("groupByKind", () => {
  it("puts cups before bags before the rest, and leaves out a kind there is none of", () => {
    expect(groupByKind([LID, BAG, WHITE_8], { bySizes: false }).map(({ name }) => name)).toEqual([
      "Ly giấy trắng",
      "Túi kraft nâu",
      "Khác",
    ]);
    expect(groupByKind([], { bySizes: true })).toEqual([]);
  });

  it("stands the small ones first", () => {
    const cards = [WHITE_16, WHITE_8, WHITE_12];
    expect(groupByKind(cards, { bySizes: true })[0]?.cards).toEqual([WHITE_8, WHITE_12, WHITE_16]);
  });

  it("keeps the order asked of the BE otherwise", () => {
    const cards = [WHITE_16, WHITE_8, WHITE_12];
    expect(groupByKind(cards, { bySizes: false })[0]?.cards).toEqual(cards);
  });
});

describe("the sizes of one kind", () => {
  const cup = (millilitres: number, make = "") =>
    goods(`LY-NHUA-${millilitres}${make && "-X"}`, `Ly nhựa PP ${make}in logo - ${millilitres} ml`);

  it("go from small to large, those of another make after them with what is different about it", () => {
    const sizes = sizesOf([cup(700, "đáy bầu "), cup(700), cup(500, "đáy bầu "), cup(360)]);
    expect(sizes.map(({ size, make }) => [size, make])).toEqual([
      ["360ml", null],
      ["700ml", null],
      ["500ml", "đáy bầu"],
      ["700ml", "đáy bầu"],
    ]);
  });

  it("say nothing of a make they all have", () => {
    expect(sizesOf([WHITE_12, WHITE_16]).map(({ make }) => make)).toEqual([null, null]);
  });

  it("begin with the middle one of the common make", () => {
    const usual = (...cards: { sku: string; title: string }[]) => usualOf(sizesOf(cards))?.card;
    expect(usual(WHITE_8, WHITE_12, WHITE_16)).toBe(WHITE_12);
    const [small, middle, large] = [cup(360), cup(500), cup(700)] as const;
    expect(usual(small, middle, large, cup(500, "đáy bầu "), cup(700, "đáy bầu "))).toBe(middle);
    expect(usual()).toBeUndefined();
  });
});
