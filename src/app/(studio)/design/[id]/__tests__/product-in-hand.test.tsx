import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Product } from "@/features/hand-preview";
import type { LiveProduct } from "@/features/product-design/components/studio/use-live-product";

import { ProductInHand } from "../product-in-hand";

const shown = vi.hoisted(() => ({ product: undefined as unknown, folder: "" }));
vi.mock("@/features/hand-preview", () => ({
  HandPreviewDialog: ({ product, folder }: { product: Product; folder: string }) => {
    Object.assign(shown, { product, folder });
    return null;
  },
}));

const cup: LiveProduct["model"] = {
  kind: "parametric-cup",
  topDiameterMm: 90,
  bottomDiameterMm: 60,
  heightMm: 110,
  rimMm: 3,
  bandTopOffsetMm: 6,
  bandBottomOffsetMm: 8,
  material: "paper-white",
};
const bag: LiveProduct["model"] = {
  kind: "parametric-bag",
  widthMm: 260,
  heightMm: 320,
  gussetMm: 120,
  topFoldMm: 40,
  bottomMarginMm: 0,
  material: "kraft",
};
const box: LiveProduct["model"] = {
  kind: "parametric-box",
  widthMm: 200,
  depthMm: 150,
  heightMm: 80,
  material: "paper-white",
};

const hold = (model: LiveProduct["model"]) => {
  const product: LiveProduct = {
    title: "Món đang vẽ",
    model,
    turned: 0.4,
    build: vi.fn(),
    onPaint: vi.fn(),
  };
  render(<ProductInHand product={product} onClose={() => {}} />);
  return { product, held: shown.product as Product };
};

describe("the product being drawn, in the hand", () => {
  it.each([
    ["a cup", cup, { kind: "round", bottom: 30, top: 45, height: 110 }],
    ["a bag", bag, { kind: "square", width: 260, depth: 120, height: 320 }],
    ["a box", box, { kind: "square", width: 200, depth: 150, height: 80 }],
  ] as const)("has the true size of %s", (_, model, body) => {
    expect(hold(model).held.body).toEqual(body);
  });

  it("is built, painted and turned as the studio has it", () => {
    const { product, held } = hold(cup);

    expect(held).toMatchObject({ name: "Món đang vẽ", turned: 0.4 });
    expect(held.build).toBe(product.build);
    expect(held.onPaint).toBe(product.onPaint);
    expect(shown.folder).toBe("/hand-preview/");
  });
});
