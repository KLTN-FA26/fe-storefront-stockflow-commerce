import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CardActionContext } from "../card-action-context";
import { ProductCard, type ProductCardProps } from "../product-card";
import { ProductGrid, ProductGridSkeleton, rowsOf } from "../product-grid";

const CUP: ProductCardProps = {
  href: "/catalog/variants/ly-12oz",
  name: "Ly giấy 2 lớp",
  note: "trắng",
  size: "12oz",
  said: ["CUP-PAPER-12OZ-WHT", "Ly giấy 2 lớp 12oz"],
  askHref: "/chat/new?kind=VARIANT&id=ly-12oz",
};

const pictureOf = (card: HTMLElement) => card.querySelector("img")?.getAttribute("src") ?? "";

describe("ProductCard", () => {
  it("opens the variant's page and says what tells it from the next: name, size, words; no price, no stock (kltn-docs 13 BR-04, BR-11)", () => {
    render(<ProductCard {...CUP} />);
    const card = screen.getByRole("article");
    const link = within(card).getByRole("link", { name: /^12oz\s*Ly giấy 2 lớp, trắng$/ });
    expect(link).toHaveAttribute("href", "/catalog/variants/ly-12oz");
    expect(within(link).getByRole("heading", { name: "Ly giấy 2 lớp, trắng" })).toBeInTheDocument();
    expect(card).not.toHaveTextContent(/₫|Còn hàng|Sắp hết|Hết hàng/);
  });

  it("shows the media host's photograph as it is", () => {
    render(<ProductCard {...CUP} imageSrc="https://cdn.example.vn/p/ly.jpg" />);
    // Unoptimised: the BE's media host is not in next.config's remote patterns.
    expect(pictureOf(screen.getByRole("article"))).toBe("https://cdn.example.vn/p/ly.jpg");
  });

  it.each([undefined, "/logo.png", "https://placehold.co/800x600?text=LY-12OZ"])(
    "stands the bare product of its kind there when the picture is %s (sf-01)",
    (imageSrc) => {
      render(<ProductCard {...CUP} imageSrc={imageSrc} />);
      expect(decodeURIComponent(pictureOf(screen.getByRole("article")))).toContain(
        "/landing/A1-1.webp",
      );
    },
  );

  it("asks for a quote of this one, by its whole name", () => {
    render(<ProductCard {...CUP} />);
    expect(
      screen.getByRole("link", { name: "Hỏi báo giá Ly giấy 2 lớp 12oz trắng" }),
    ).toHaveAttribute("href", CUP.askHref);
  });

  it("takes its button from the page by the card's key, and asks for a quote where no page supplies one", () => {
    const { rerender } = render(
      <CardActionContext.Provider
        value={(key) => <button type="button">Thiết kế ngay {key}</button>}
      >
        <ProductCard {...CUP} actionKey="ly-12oz" />
      </CardActionContext.Provider>,
    );
    expect(screen.getByRole("button", { name: "Thiết kế ngay ly-12oz" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Hỏi báo giá/ })).not.toBeInTheDocument();
    rerender(<ProductCard {...CUP} actionKey="ly-12oz" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Hỏi báo giá/ })).toBeInTheDocument();
  });

  it("shows the code only where it is given one", () => {
    const { rerender } = render(<ProductCard {...CUP} />);
    expect(screen.queryByText(/^Mã hàng/)).not.toBeInTheDocument();
    rerender(<ProductCard {...CUP} sku="CUP-12-W" />);
    expect(screen.getByText("Mã hàng CUP-12-W")).toBeInTheDocument();
  });
});

describe("ProductGrid", () => {
  it("is a named list, one item per product", () => {
    render(
      <ProductGrid
        label="Ly giấy"
        products={[
          { ...CUP, id: "a" },
          { ...CUP, id: "b" },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Ly giấy" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("leaves no hole at the end of a row, however many there are", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(rowsOf)).toEqual([
      [],
      [1],
      [2],
      [3],
      [4],
      [3, 2],
      [3, 3],
      [4, 3],
      [4, 4],
    ]);
    for (let count = 6; count <= 60; count++) {
      const rows = rowsOf(count);
      expect(rows.reduce((sum, row) => sum + row, 0)).toBe(count);
      expect(rows.every((row) => row === 3 || row === 4)).toBe(true);
    }
  });

  it("says that it is loading, once", () => {
    render(<ProductGridSkeleton />);
    expect(screen.getAllByRole("status")).toEqual([
      screen.getByRole("status", { name: "Đang tải sản phẩm" }),
    ]);
  });
});
