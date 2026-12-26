import { describe, expect, it } from "vitest";

import type { ProductModel } from "../engine";
import { cup12oz } from "../engine/__tests__/fixtures";
import { familyOf, productNoun } from "../product-family";

const cup = (topDiameterMm: number, heightMm: number) =>
  ({ ...cup12oz.model, topDiameterMm, heightMm }) as ProductModel;
const bag = (widthMm: number, heightMm: number): ProductModel => ({
  kind: "parametric-bag",
  widthMm,
  gussetMm: 110,
  heightMm,
  topFoldMm: 0,
  bottomMarginMm: 0,
  material: "kraft-brown",
});
const box: ProductModel = {
  kind: "parametric-box",
  widthMm: 200,
  depthMm: 150,
  heightMm: 80,
  material: "kraft-white",
};

describe("what the customer calls the product", () => {
  it.each<[string, ProductModel, string]>([
    ["a 12oz cup", cup(90, 110), "ly"],
    ["the widest cup, 1 litre", cup(102, 142), "ly"],
    ["a 750 ml bowl", cup(150, 70), "tô"],
    ["the deepest bowl, 1 litre", cup(144, 77), "tô"],
    ["a cake box", box, "hộp"],
    ["a cake box laid out as a bag, from before a box had a lid to print on", bag(240, 75), "hộp"],
    ["a bag wider than it is high", bag(320, 220), "túi"],
  ])("%s", (_, model, noun) => expect(productNoun(model)).toBe(noun));

  it("has a word for a model no studio opens yet", () => {
    const model: ProductModel = { kind: "gltf", url: "/a.glb", surfaces: [] };
    expect(familyOf(model)).toBeNull();
    expect(productNoun(model)).toBe("sản phẩm");
  });
});
