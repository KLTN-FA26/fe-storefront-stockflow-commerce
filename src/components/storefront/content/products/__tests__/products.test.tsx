import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { productAnchor, PRODUCTS } from "@/content/pages/products";

import { ProductsPage } from "../../products-page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ prefetch: vi.fn() }),
  usePathname: () => "/san-pham",
}));
const session = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));

afterEach(() => {
  session.signedIn = false;
});

describe("the products page", () => {
  it("introduces each product once, at its own place", () => {
    const { container } = render(<ProductsPage catalogue={<p>Danh mục thật</p>} />);
    for (const { code, name, text } of PRODUCTS.items) {
      const place = container.querySelector(`#${productAnchor(code)}`);
      expect(place).toContainElement(screen.getByRole("heading", { level: 2, name }));
      expect(place).toHaveTextContent(text);
    }
  });

  it("offers a visitor a quote, and nothing of the catalogue (kltn-docs 13 BR-02)", () => {
    const { container } = render(<ProductsPage catalogue={<p>Danh mục thật</p>} />);
    expect(screen.getByRole("link", { name: "Yêu cầu báo giá: ly nhựa PET" })).toHaveAttribute(
      "href",
      "/mo-tai-khoan?san-pham=cup-pet",
    );
    expect(container.querySelector('a[href^="/catalog"]')).toBeNull();
  });

  it("shows a customer the products of the back end in place of ours", () => {
    session.signedIn = true;
    render(<ProductsPage catalogue={<p>Danh mục thật</p>} />);
    expect(screen.getByText("Danh mục thật")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Yêu cầu báo giá:/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Ly nhựa PET" })).toBeNull();
  });
});
