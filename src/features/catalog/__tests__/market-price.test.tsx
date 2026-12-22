import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MarketReferencePrice } from "../components/market-reference-price";
import { marketArticleOf, marketPriceOf } from "../market-price";

const variant = (
  title: string,
  attributes: { name: string; text: string; code?: string }[] = [],
) => ({
  title,
  productName: title,
  attributes: attributes.map((a) => ({ code: a.code ?? a.name, ...a })),
});

describe("marketArticleOf (constants/market-reference-prices.ts)", () => {
  it.each([
    ["Ly giấy 12oz logo xanh", { kind: "PAPER_CUP", oz: 12 }],
    ["Ly giấy 6.5oz", { kind: "PAPER_CUP", oz: 6.5 }],
    ["Ly nhựa PET 500ml", { kind: "PET_CUP", ml: 500 }],
    ["Ly nhựa PET 16oz", { kind: "PET_CUP", ml: 500 }],
    ["Ly nhựa PP 700ml", { kind: "PP_CUP", ml: 700 }],
    ["Túi kraft nâu 20 x 30 x 10 cm", { kind: "KRAFT_BAG_BROWN", sizeCm: "20x30x10" }],
  ])("reads %s", (title, article) => {
    expect(marketArticleOf(variant(title))).toEqual(article);
  });

  it.each([
    "Ly giấy kraft 16oz",
    "Ly giấy 2 lớp 12oz",
    "Túi kraft trắng 22x31x8",
    "Túi kraft size M – in 4 mặt",
    "Ly giấy in logo theo yêu cầu",
    "Túi canvas tự nhiên",
  ])("has no row for %s", (title) => {
    expect(marketPriceOf(variant(title))).toBeNull();
  });

  it("takes the size from an attribute when the title has none", () => {
    expect(marketArticleOf(variant("Ly nhựa PP", [{ name: "Dung tích", text: "360 ml" }]))).toEqual(
      {
        kind: "PP_CUP",
        ml: 360,
      },
    );
  });

  it("keeps only cells with two or more sources: PET has no 10.000 row", () => {
    expect(marketPriceOf(variant("Ly nhựa PET 360ml"))?.tiers.map((t) => t.quantity)).toEqual([
      1000, 5000,
    ]);
  });
});

describe("MarketReferencePrice", () => {
  it("says the prices are other printers', not this company's, and who prices the order", () => {
    render(<MarketReferencePrice variant={variant("Ly giấy 12oz logo xanh")} />);
    expect(screen.getByRole("heading", { name: "Giá tham khảo thị trường" })).toBeInTheDocument();
    expect(screen.getByText(/Giá các nhà in khác công bố/)).toHaveTextContent(
      "Không phải giá của chúng tôi: giá của đơn do Sale báo theo thiết kế và số lượng.",
    );
    expect(screen.getByRole("cell", { name: "730–1.400 đ" })).toBeInTheDocument();
  });

  it("keeps PET and PP in capitals inside the sentence", () => {
    render(<MarketReferencePrice variant={variant("Ly nhựa PET 500ml")} />);
    expect(screen.getByText(/Giá các nhà in khác công bố/)).toHaveTextContent(
      "cho ly nhựa PET 500ml (16oz) đã in logo",
    );
  });

  it("draws nothing for a product without a market range", () => {
    const { container } = render(<MarketReferencePrice variant={variant("Ly giấy kraft 16oz")} />);
    expect(container).toBeEmptyDOMElement();
  });
});
