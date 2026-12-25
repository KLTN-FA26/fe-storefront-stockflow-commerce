import { describe, expect, it } from "vitest";

import { bySize, goodsShare, goodsSize, goodsTitle, goodsWords, withFigures } from "./goods-words";

describe("goodsSize", () => {
  it.each([
    ["Ly giấy 2 lớp 8oz · Ly 8oz trắng", "", "8oz"],
    ["Ly giấy 6.5 OZ", "", "6.5oz"],
    ["Ly nhựa PET 500 ml", "", "500ml"],
    ["Hộp giấy mang đi size M", "", "M"],
    ["Túi giấy kraft cỡ L", "", "L"],
    ["Túi kraft nâu 20 x 30 x 10 cm", "", "20×30×10 cm"],
    // The name says none: the code does.
    ["Ly nhựa PP mờ", "CUP-PP-700ML", "700ml"],
    ["Túi giấy kraft quai xoắn", "BAG-KRAFT-M", "M"],
  ])("reads the size of %s %s", (title, sku, size) => {
    expect(goodsSize(title, sku)).toBe(size);
  });

  it("is null where neither says it: a lid's 90 mm is no volume, and a word that begins with M no letter", () => {
    expect(goodsSize("Ly giấy in logo theo yêu cầu", "CUP-CUSTOM-LOGO")).toBeNull();
    expect(goodsSize("Nắp ly 90 mm", "LID-90MM-BLK")).toBeNull();
    expect(goodsSize("Hộp cỡ Mini")).toBeNull();
  });
});

describe("goodsWords and goodsTitle", () => {
  it("says nothing twice: the variant's words the product already has are left out", () => {
    expect(goodsWords("Ly giấy 2 lớp 8oz · Ly 8oz trắng", "CUP-PAPER-8OZ-WHT")).toEqual({
      name: "Ly giấy 2 lớp",
      note: "trắng",
      size: "8oz",
    });
    expect(goodsTitle("Ly giấy 2 lớp 8oz · Ly 8oz trắng")).toBe("Ly giấy 2 lớp 8 oz trắng");
  });

  it("writes a letter as a size, unless the name speaks of its size already", () => {
    expect(goodsTitle("Hộp giấy mang đi size M")).toBe("Hộp giấy mang đi cỡ M");
    expect(goodsTitle("Túi giấy kraft quai xoắn", "BAG-KRAFT-L")).toBe(
      "Túi giấy kraft quai xoắn cỡ L",
    );
    expect(goodsTitle("Túi giấy kraft cỡ nhỏ", "BAG-KRAFT-S")).toBe("Túi giấy kraft cỡ nhỏ");
  });

  it("lets no line of a heading end between a figure and what it counts", () => {
    expect(withFigures("Ly giấy 2 lớp in logo 16 oz")).toBe(
      "Ly giấy 2\u00a0lớp in logo 16\u00a0oz",
    );
  });

  it("keeps a name that is nothing but a size", () => {
    expect(goodsWords("500ml").name).toBe("500ml");
  });
});

describe("bySize", () => {
  it("puts the small ones first across units, and what says no size last", () => {
    expect(["700ml", null, "8oz", "500ml", "16oz"].sort(bySize)).toEqual([
      "8oz",
      "16oz",
      "500ml",
      "700ml",
      null,
    ]);
    expect(["L", "S", "M"].sort(bySize)).toEqual(["S", "M", "L"]);
  });
});

describe("goodsShare", () => {
  it("makes the larger one the taller one, between the two shares it is given", () => {
    const [small, middle, large] = ["8oz", "500ml", "700ml"].map((size) =>
      goodsShare(size, 0.5, 0.9),
    );
    expect(small).toBeLessThan(middle!);
    expect(middle).toBeLessThan(large!);
    expect(goodsShare("1oz", 0.5, 0.9)).toBe(0.5);
    expect(goodsShare("2l", 0.5, 0.9)).toBe(0.9);
    expect(goodsShare("S")).toBeLessThan(goodsShare("L"));
    // A size of its sides cannot be ranked with the others: somewhere between.
    const flat = goodsShare("20×30×10 cm", 0.5, 0.9);
    expect(flat).toBeGreaterThan(0.5);
    expect(flat).toBeLessThan(0.9);
  });
});
