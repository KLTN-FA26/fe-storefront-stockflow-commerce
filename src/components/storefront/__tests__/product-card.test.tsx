import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CardActionContext, ProductCard } from "../product-card";
import { ProductGrid } from "../product-grid";

describe("ProductCard", () => {
  it("shows the media host's image as is, never a price nor a stock badge (kltn-docs 13 BR-04, BR-11)", () => {
    render(
      <ProductCard
        href="/catalog/ly"
        name="Ly giấy"
        imageSrc="https://cdn.example.vn/p/ly.jpg"
        imageAlt="Ly trắng"
      />,
    );
    const image = screen.getByRole("img", { name: "Ly trắng" });
    // Unoptimised: the BE's media host is not in next.config's remote patterns.
    expect(image.getAttribute("src")).toBe("https://cdn.example.vn/p/ly.jpg");
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Còn hàng|Sắp hết|Hết hàng/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ly giấy/ })).toHaveAttribute("href", "/catalog/ly");
  });

  it("opens the variant page from 'Xem chi tiết' and shows the page's own button by the card's key", () => {
    render(
      <CardActionContext.Provider
        value={(key) => <button type="button">Thiết kế ngay {key}</button>}
      >
        <ProductCard
          href="/catalog/variants/ly-12oz"
          name="Ly giấy"
          sku="LY-12OZ"
          badge="Thiết kế được"
          actionKey="ly-12oz"
        />
      </CardActionContext.Provider>,
    );
    expect(screen.getByRole("link", { name: "Xem chi tiết" })).toHaveAttribute(
      "href",
      "/catalog/variants/ly-12oz",
    );
    expect(screen.getByRole("button", { name: "Thiết kế ngay ly-12oz" })).toBeInTheDocument();
    expect(screen.getByText("LY-12OZ").parentElement).toHaveTextContent("SKU: LY-12OZ");
    expect(screen.getByText("Thiết kế được")).toBeInTheDocument();
  });

  it("has no second button without a page that supplies one", () => {
    render(<ProductCard href="/catalog/ly" name="Ly giấy" actionKey="ly" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("draws its kind instead of a broken picture when there is none", () => {
    render(<ProductCard href="/catalog/ly" name="Ly giấy" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa có ảnh sản phẩm")).toBeInTheDocument();
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
  });

  it("treats a placehold.co box with the SKU on it as no picture (sf-01)", () => {
    render(
      <ProductCard
        href="/catalog/hop"
        name="Hộp giấy đựng bánh in logo"
        imageSrc="https://placehold.co/800x600?text=HOP-BANH-M"
      />,
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa có ảnh sản phẩm")).toBeInTheDocument();
  });
});

describe("ProductGrid", () => {
  it("is a list, one item per product", () => {
    render(
      <ProductGrid
        products={[
          { id: "a", href: "/a", name: "A" },
          { id: "b", href: "/b", name: "B" },
        ]}
      />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
