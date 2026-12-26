import type { ProductModel } from "./engine";

/** What a product is to a customer, whatever figures its model is built from. */
export type ProductFamily = "cup" | "bowl" | "box" | "bag";

/** A bowl is a cup much wider than it is high. */
const BOWL_SHAPE = 0.75;

/** Null for a model no studio opens yet (`gltf`). */
export function familyOf(model: ProductModel): ProductFamily | null {
  switch (model.kind) {
    case "parametric-cup":
      return model.heightMm < BOWL_SHAPE * model.topDiameterMm ? "bowl" : "cup";
    case "parametric-box":
      return "box";
    case "parametric-bag":
      // The boxes from before a box had a lid to print on were laid out as low, wide bags.
      return model.heightMm < model.widthMm / 2 ? "box" : "bag";
    case "gltf":
      return null;
  }
}

const NOUNS: Readonly<Record<ProductFamily, string>> = {
  cup: "ly",
  bowl: "tô",
  box: "hộp",
  bag: "túi",
};

/** What the customer calls the product being designed. */
export function productNoun(model: ProductModel): string {
  const family = familyOf(model);
  return family ? NOUNS[family] : "sản phẩm";
}
