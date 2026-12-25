import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { TONES } from "@/constants/tones";

import { goodsGround, goodsKind, goodsLook, type GoodsKind } from "../goods";

describe("the kind of goods a name speaks of", () => {
  it.each<[GoodsKind, string]>([
    ["whiteCup", "Ly giấy trắng 2 lớp 12 oz"],
    ["whiteCup", "Cốc giấy 8oz"],
    ["kraftCup", "Ly giấy kraft 12oz"],
    ["kraftCup", "Cốc kraft 2 lớp"],
    ["clearCup", "Ly nhựa PET trong 500 ml"],
    ["clearCup", "Ly nhựa trong 500 ml"],
    ["milkyCup", "Ly nhựa PP 700ml"],
    ["milkyCup", "Ly nhựa đáy bầu 500 ml"],
    ["bowl", "Tô giấy 500ml"],
    ["bowl", "Tô giấy kraft in logo - 750 ml"],
    ["cakeBox", "Hộp giấy đựng bánh in logo - cỡ M"],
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
    expect(goodsKind("TUI-TRANG-M")).toBe("whiteBag");
    expect(goodsKind("TO-GIAY-750ML")).toBe("bowl");
    expect(goodsKind("HOP-BANH-S")).toBe("cakeBox");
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
    "Tô giấy",
    "Hộp bánh",
    "Hộp giấy",
  ];

  it("is a photograph the site has, one for each kind", () => {
    const pictures = NAMES.map((name) => goodsLook(name).picture);
    expect(new Set(pictures).size).toBe(NAMES.length);
    for (const picture of pictures) {
      expect(existsSync(join(process.cwd(), "public", picture)), picture).toBe(true);
    }
  });

  it("stands a printed clear cup on a light ground: dark inks are read through it", () => {
    const cup = goodsLook("Ly nhựa PET 16 oz");
    expect(goodsGround(cup, false)).toBe(cup.tone);
    expect(TONES[goodsGround(cup, false)].words).toBe("paper");
    expect(TONES[goodsGround(cup, true)].words).toBe("ink");
    // What hides its ground keeps it, printed or not.
    const bag = goodsLook("Túi giấy kraft nâu");
    expect(goodsGround(bag, true)).toBe(goodsGround(bag, false));
  });
});
