import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { forget, triedPrint, tryPrint } from "@/components/storefront/home/tried-print";
import { productAnchor, PRODUCTS } from "@/content/pages/products";

import { ProductPair } from "../pair";
import { PriceSum } from "../price-sum";
import { Shelf } from "../shelf";

vi.mock("next/navigation", () => ({ useRouter: () => ({ prefetch: vi.fn() }) }));
const session = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));

afterEach(() => {
  forget();
  session.signedIn = false;
});

const field = () => screen.getByRole("textbox", { name: "Tên thương hiệu" });
const inks = () => within(screen.getByRole("group", { name: /^Màu mực/ }));

describe("the shelf", () => {
  it("leads a visitor from every product to its own place on the page", () => {
    render(<Shelf />);
    for (const { code, name } of PRODUCTS.items)
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", `#${productAnchor(code)}`);
    expect(screen.queryByText(PRODUCTS.invitation)).not.toBeInTheDocument();
  });

  it("leads a customer to the product's sizes in the catalogue, and says so", () => {
    session.signedIn = true;
    render(<Shelf />);
    for (const { code, name } of PRODUCTS.items)
      expect(screen.getByRole("link", { name })).toHaveAttribute(
        "href",
        `/catalog?kind=${productAnchor(code)}`,
      );
    expect(screen.getByText(PRODUCTS.invitation)).toBeInTheDocument();
  });

  it("takes a name for all of them and picks the ink they are then printed in", async () => {
    render(<Shelf />);
    expect(inks().queryByRole("radio", { checked: true })).not.toBeInTheDocument();
    await userEvent.click(field());
    await userEvent.keyboard("Cà Phê Sáng");
    expect(triedPrint().name).toBe("Cà Phê Sáng");
    expect(inks().getByRole("radio", { checked: true })).toHaveAccessibleName("Đỏ mận");
    await userEvent.click(inks().getByRole("radio", { name: "Xanh thông" }));
    expect(triedPrint().ink).toBe("Xanh thông");
  });

  it("has the sample's name again when the field is left empty, or on Escape", async () => {
    tryPrint({ name: "Trà Hiên" });
    render(<Shelf />);
    await userEvent.clear(field());
    await userEvent.tab();
    expect(field()).toHaveValue("StockFlow");
    await userEvent.type(field(), "Quán Nhỏ{Escape}");
    expect(field()).toHaveValue("StockFlow");
  });

  it("answers to the first ink too, which is the one every print starts with", async () => {
    render(<Shelf />);
    await userEvent.click(inks().getByRole("radio", { name: "Đỏ mận" }));
    expect(inks().getByRole("radio", { name: "Đỏ mận" })).toBeChecked();
  });
});

describe("a pair of products", () => {
  it("says in each quote button which product it asks for", () => {
    render(<ProductPair products={PRODUCTS.items.slice(2, 4)} facts={null} />);
    for (const name of ["Ly nhựa PET", "Ly nhựa PP"])
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Yêu cầu báo giá: ly nhựa PET" })).toHaveAttribute(
      "href",
      "/mo-tai-khoan?san-pham=cup-pet",
    );
    expect(screen.getByRole("link", { name: "Yêu cầu báo giá: ly nhựa PP" })).toBeInTheDocument();
  });

  it("offers a customer the sizes of each instead", () => {
    session.signedIn = true;
    render(<ProductPair products={PRODUCTS.items.slice(4, 6)} facts={null} />);
    expect(screen.queryByRole("link", { name: /^Yêu cầu báo giá/ })).not.toBeInTheDocument();
    for (const [name, kind] of [
      ["Chọn kích thước: tô giấy kraft", "bowl-kraft"],
      ["Chọn kích thước: hộp bánh", "box-white"],
    ] as const)
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/catalog?kind=${kind}`);
  });
});

describe("the price", () => {
  it("is read as one sum", () => {
    render(<PriceSum />);
    const terms = screen.getAllByRole("listitem").map((term) => term.textContent);
    expect(terms).toHaveLength(PRODUCTS.price.terms.length);
    expect(terms.join(" ")).toMatch(
      /^Tổng cộng thanh toán \W?bằng số thùng \W?nhân đơn giá mỗi thùng.* \W?cộng thuế GTGT/,
    );
  });

  it("sends only a customer to the catalogue, which a visitor cannot open", () => {
    const { unmount } = render(<PriceSum />);
    expect(screen.queryByRole("link", { name: /Danh.mục/ })).not.toBeInTheDocument();
    unmount();
    session.signedIn = true;
    render(<PriceSum />);
    expect(screen.getByRole("link", { name: /Danh.mục/ })).toHaveAttribute("href", "/catalog");
  });
});
