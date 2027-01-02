import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GoodsPhotosProvider } from "@/components/storefront/desk/goods-photos";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";

import { photoOfGoods } from "../goods-photos";

const photo = (name: string) => `https://cdn.example.vn/${name}.png`;
const CARDS = [
  { sku: "LY-12", title: "Ly nhựa PET - 12 oz", primaryImageUrl: photo("12") },
  { sku: "LY-16", title: "Ly nhựa PET - 16 oz", primaryImageUrl: photo("16") },
  { sku: "LY-16-D", title: "Ly nhựa PET - 16 oz - đục", primaryImageUrl: photo("16d") },
  { sku: "TO-750", title: "Tô kraft - 750 ml", primaryImageUrl: "https://placehold.co/8?text=TO" },
];

describe("the catalogue's photograph of goods in a deal", () => {
  it("is that of the variant the customer's own SKU was made from", () => {
    const said = ["Mẫu Tết", "Ly nhựa PET", "Ly nhựa PET - 16 oz - Công ty Mây", "LYP16-TSM"];
    expect(photoOfGoods(CARDS, said)).toBe(photo("16"));
    expect(photoOfGoods(CARDS, ["Ly nhựa PET - 16 oz - đục - Công ty Mây"])).toBe(photo("16d"));
    expect(photoOfGoods(CARDS, [null, "LY-12"])).toBe(photo("12"));
  });

  it("is none where the size is not told, or the catalogue has only a placeholder", () => {
    expect(photoOfGoods(CARDS, ["Ly nhựa PET", undefined])).toBeUndefined();
    expect(photoOfGoods(CARDS, ["Tô kraft - 750 ml"])).toBeUndefined();
  });
});

describe("GoodsPicture", () => {
  const shown = (pending: boolean, src?: string) => {
    const { container, unmount } = render(
      <GoodsPhotosProvider value={{ pending, photoOf: (said) => photoOfGoods(CARDS, said) }}>
        <GoodsPicture said={["LY-16"]} src={src} sizes="64px" />
      </GoodsPhotosProvider>,
    );
    const found = container.querySelector("img")?.getAttribute("src");
    unmount();
    return found;
  };

  it("shows the customer's design first, then the catalogue's photograph, and no guess before it is read", () => {
    expect(shown(false, photo("design"))).toBe(photo("design"));
    expect(shown(true, photo("design"))).toBe(photo("design"));
    expect(shown(false)).toBe(photo("16"));
    expect(shown(true)).toBeUndefined();
  });
});
