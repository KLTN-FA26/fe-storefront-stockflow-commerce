import { render, screen, within } from "@testing-library/react";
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
  const show = (title: string) =>
    render(<MarketReferencePrice row={marketPriceOf(variant(title))!} />);

  it("gives the range for each quantity and says the prices are other printers', not this company's", () => {
    show("Ly giấy 12oz logo xanh");
    const region = screen.getByRole("region", { name: "Giá tham khảo thị trường" });
    expect(
      within(region)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["1.000 cái", "5.000 cái", "10.000 cái"]);
    expect(within(region).getAllByRole("definition")[0]).toHaveTextContent(
      "730 đến 1.400 đ mỗi cái",
    );
    expect(region).toHaveTextContent(
      "Giá các nhà in khác công bố cho ly giấy 12oz đã in logo, đọc ngày 22/12/2026. Đây không phải giá của chúng tôi.",
    );
  });

  it("keeps PET and PP in capitals inside the sentence", () => {
    show("Ly nhựa PET 500ml");
    expect(screen.getByText(/Giá các nhà in khác công bố/)).toHaveTextContent(
      "cho ly nhựa PET 500ml (16oz) đã in logo",
    );
  });
});
