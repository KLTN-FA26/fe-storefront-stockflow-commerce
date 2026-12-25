import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { productAnchor } from "@/content/pages/products";

import { ProductShowcase } from "../product-showcase";
import { ShopNameProvider } from "../shop-name";
import { shelfProducts } from "../showcase/facts";
import { forget, triedPrint } from "../tried-print";

// The pictures are the graphics card's: looked at here is what is said and pressed, and what the stage is told.
const stage = vi.hoisted(() => ({
  begin: vi.fn(),
  wear: vi.fn(),
  choose: vi.fn(),
  item: vi.fn(),
  redraw: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("../showcase/stage", () => ({ WORDS: 0.27, mountStage: () => stage }));

const PRODUCTS = shelfProducts(null);
const FIRST = PRODUCTS[0]!;
const tab = (name: string) => screen.getByRole("tab", { name });
const told = () => document.querySelector("[aria-live]")?.textContent;

beforeAll(() => {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: () => Promise.resolve([]), ready: Promise.resolve() },
  });
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.clearAllMocks();
  forget();
  render(
    <ShopNameProvider>
      <ProductShowcase facts={null} />
    </ShopNameProvider>,
  );
});

describe("the products at the film's end", () => {
  it("names all six, and speaks of the one in front", () => {
    const list = screen.getByRole("tablist", { name: "6 loại ly và túi nhận in" });
    expect(within(list).getAllByRole("tab")).toHaveLength(6);
    expect(tab(FIRST.name)).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: FIRST.name })).toBeInTheDocument();
  });

  it("brings a product to the front when it is pressed itself", async () => {
    await userEvent.click(tab("Túi kraft nâu"));
    expect(tab("Túi kraft nâu")).toHaveAttribute("aria-selected", "true");
    expect(tab(FIRST.name)).toHaveAttribute("aria-selected", "false");
    expect(stage.choose).toHaveBeenLastCalledWith(4);
    // The tab itself is read out: nothing more is told.
    expect(told()).toBe("");
  });

  it("walks along the row with the keys of a tab list, one stop for the Tab key", async () => {
    tab(FIRST.name).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab(PRODUCTS[1]!.name)).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(tab(PRODUCTS[5]!.name)).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab(FIRST.name)).toHaveFocus();
    expect(screen.getAllByRole("tab").filter((each) => each.tabIndex === 0)).toHaveLength(1);
  });

  it("goes on with the arrows, and tells whose turn it is", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Sản phẩm sau" }));
    expect(told()).toBe(PRODUCTS[1]!.name);
    await userEvent.click(screen.getByRole("button", { name: "Sản phẩm trước" }));
    await userEvent.click(screen.getByRole("button", { name: "Sản phẩm trước" }));
    expect(told()).toBe(PRODUCTS[5]!.name);
  });

  it("offers the layouts the product is printed in, and has it wear the one that is pressed", async () => {
    const layouts = screen.getByRole("group", { name: "Bố cục in" });
    expect(
      within(layouts)
        .getAllByRole("button")
        .map((each) => each.textContent),
    ).toEqual(["Một mặt", "Quấn quanh thân"]);
    await userEvent.click(within(layouts).getByRole("button", { name: "Một mặt" }));
    expect(within(layouts).getByRole("button", { name: "Một mặt" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(stage.wear.mock.lastCall?.[0].layouts[0]).toBe("ONE_SIDE");
  });

  it("states no size the server has not given", () => {
    expect(screen.queryByText(/mm/)).not.toBeInTheDocument();
  });

  it("leads to the product's own place on the products page", async () => {
    for (const { code, name } of PRODUCTS) {
      await userEvent.click(tab(name));
      expect(screen.getByRole("link", { name: /^Xem chi tiết/ })).toHaveAttribute(
        "href",
        `/san-pham#${productAnchor(code)}`,
      );
    }
  });

  it("says what the one in front costs elsewhere, for as many pieces from product to product", async () => {
    await userEvent.click(screen.getByRole("radio", { name: "5.000 cái" }));
    await userEvent.click(tab("Ly nhựa PP"));
    expect(screen.getByText("Ly nhựa PP 360 ml, in 1 màu")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "5.000 cái" })).toBeChecked();
    expect(triedPrint()).toMatchObject({ product: "CUP_PP", quantity: 5000 });
  });
});
