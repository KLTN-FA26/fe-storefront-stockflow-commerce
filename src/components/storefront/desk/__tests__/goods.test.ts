import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { goodsKind, goodsLook, type GoodsKind } from "../goods";

describe("the kind of goods a name speaks of", () => {
  it.each<[GoodsKind, string]>([
    ["whiteCup", "Ly giấy trắng 2 lớp 12 oz"],
    ["whiteCup", "Cốc giấy 8oz"],
    ["whiteCup", "Tô giấy 500ml"],
    ["kraftCup", "Ly giấy kraft 12oz"],
    ["kraftCup", "Cốc kraft 2 lớp"],
    ["clearCup", "Ly nhựa PET trong 500 ml"],
    ["clearCup", "Ly nhựa trong 500 ml"],
    ["milkyCup", "Ly nhựa PP 700ml"],
    ["kraftBag", "Túi giấy kraft nâu cỡ M"],
    ["whiteBag", "Túi giấy kraft trắng"],
    ["carton", "Hộp giấy mang đi"],
  ])("%s: %s", (kind, name) => {
    expect(goodsKind(name)).toBe(kind);
  });

  // A lid is named after the cup it fits, a carton of cups after the cups.
  it.each(["Nắp ly PET 98mm", "Khay giữ ly giấy", "Hộp ly giấy kraft"])(
    "%s: what a cup goes with is no cup",
    (name) => {
      expect(goodsKind(name)).toBe("carton");
    },
  );

  it("reads a SKU code where there is no name", () => {
    expect(goodsKind(null, undefined, "CUP-KRAFT-8OZ")).toBe("kraftCup");
    expect(goodsKind("", "CUP-PET-500")).toBe("clearCup");
    expect(goodsKind("BAG-WHITE-L")).toBe("whiteBag");
  });

  it("counts whole words only, however they are typed", () => {
    // "ly" in "Polyme", "pet" in "Petite", "tô" in "tông".
    expect(goodsKind("Màng polyme petite tông trầm")).toBe("carton");
    expect(goodsKind("TÚI GIẤY KRAFT")).toBe("kraftBag");
    // A name typed on a Mac keeps its marks as letters of their own.
    expect(goodsKind("Túi giấy trắng".normalize("NFD"))).toBe("whiteBag");
  });

  it("puts what it does not know in a carton, never in a cup nobody ordered", () => {
    expect(goodsKind("Ống hút giấy")).toBe("carton");
    expect(goodsKind(null, undefined)).toBe("carton");
  });
});

describe("the look of goods", () => {
  const NAMES = [
    "Ly giấy",
    "Ly kraft",
    "Ly nhựa PET",
    "Ly nhựa PP",
    "Túi kraft nâu",
    "Túi trắng",
    "Hộp giấy",
  ];

  it("is a photograph the site has, one for each kind", () => {
    const pictures = NAMES.map((name) => goodsLook(name).picture);
    expect(new Set(pictures).size).toBe(NAMES.length);
    for (const picture of pictures) {
      expect(existsSync(join(process.cwd(), "public", picture)), picture).toBe(true);
    }
  });
});
