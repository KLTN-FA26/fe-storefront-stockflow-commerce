import { describe, expect, it } from "vitest";

import { goodsPhoto } from "./goods-photo";

describe("goodsPhoto", () => {
  it("keeps the product's own photograph", () => {
    expect(goodsPhoto("https://cdn.example.vn/p/ly.jpg")).toBe("https://cdn.example.vn/p/ly.jpg");
  });

  it("has none for a placeholder service's box, the shop's logo or nothing at all", () => {
    expect(goodsPhoto("https://placehold.co/800x600?text=HOP-BANH-M")).toBeUndefined();
    expect(goodsPhoto("/logo.png")).toBeUndefined();
    expect(goodsPhoto(null)).toBeUndefined();
    expect(goodsPhoto(undefined)).toBeUndefined();
  });
});
