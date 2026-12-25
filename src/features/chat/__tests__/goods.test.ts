import { describe, expect, it } from "vitest";

import { goodNameOf, goodsAmong, goodsNameOf } from "../goods";

const cup = { src: "/cup.webp", said: ["Ly trà trái cây", "Ly nhựa PET", null, "LY-PET-16"] };
const bag = { src: null, said: [null, "Túi mang đi cỡ vừa", null, "TUI-M"] };

describe("what goods are called", () => {
  it("is the design's name, else the product's", () => {
    expect(goodNameOf(cup)).toBe("Ly trà trái cây");
    expect(goodNameOf(bag)).toBe("Túi mang đi cỡ vừa");
    expect(goodNameOf({ said: [null, " "] })).toBeNull();
    expect(goodNameOf(undefined)).toBeNull();
  });

  it("names the first of several and counts the others", () => {
    expect(goodsNameOf([cup])).toBe("Ly trà trái cây");
    // The tail does not break: a count alone at the start of a line reads as part of the next thing.
    expect(goodsNameOf([cup, bag, bag])).toBe(
      "Ly trà trái cây và\u00a02\u00a0mặt\u00a0hàng\u00a0khác",
    );
    expect(goodsNameOf([])).toBeNull();
  });
});

describe("the goods a paper names", () => {
  it("are the order's own, found by their code or by their name", () => {
    expect(goodsAmong([cup, bag], [{ sku: "TUI-M" }])).toEqual([bag]);
    expect(goodsAmong([cup, bag], [{ sku: "OLD-CODE", name: "Ly trà trái cây" }])).toEqual([cup]);
  });

  it("are told by the paper's own words when the order does not know them", () => {
    expect(goodsAmong([cup], [{ sku: "THUNG-3", name: "Thùng carton 3 lớp" }])).toEqual([
      { src: null, said: ["Thùng carton 3 lớp", "THUNG-3"] },
    ]);
  });
});
