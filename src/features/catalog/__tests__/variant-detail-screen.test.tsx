import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { seedMockCatalog } from "@/lib/api/mock-fixtures/catalog";
import { withFigures } from "@/lib/catalog/goods-words";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { VariantDetailScreen } from "../components/variant-detail-screen";
import { catalogBackend } from "./backend";

import type { VariantPrint } from "../components/print-terms";
import type { CatalogVariantDetail } from "../types";
import type { ReactNode } from "react";

/** The white 8oz cup: the first variant of the first mock product. */
const WHITE = "cup-paper-8oz-wht";
const WHITE_ID = "7c1f0a00-0000-4000-8000-000000000a00";
const WHITE_NAME = "Ly giấy 2 lớp 8 oz trắng";

beforeEach(() => {
  signIn();
  catalogBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const named = (name: string) => screen.findByRole("heading", { level: 1, name: withFigures(name) });

/** Answers one address another way, the others as they were. */
function answer(url: string, change: (data: Record<string, unknown>) => unknown) {
  const real = vi.mocked(api.get).getMockImplementation()!;
  vi.mocked(api.get).mockImplementation(async (asked, config) => {
    const result = (await real(asked, config)) as { data: Record<string, unknown> };
    return (asked === url ? { data: await change(result.data) } : result) as never;
  });
}

describe("VariantDetailScreen: a variant's page, no price, no stock (kltn-docs 13 §4.4, BR-04, BR-11, BR-19)", () => {
  it("shows the variant under its own name and leads to a chat about this variant", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await named(WHITE_NAME)).toBeInTheDocument();
    expect(screen.getByText("Mã hàng CUP-PAPER-8OZ-WHT")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hỏi báo giá" })).toHaveAttribute(
      "href",
      `/chat/new?kind=VARIANT&id=${WHITE_ID}`,
    );
    expect(screen.queryByText(/Còn hàng|Sắp hết|Hết hàng/)).not.toBeInTheDocument();
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/catalog/variants/${WHITE}`, expect.anything());
    expect(api.get).toHaveBeenCalledWith(`/catalog/variants/${WHITE}/gallery`, expect.anything());
    expect(api.get).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/catalog\/products/),
      expect.anything(),
    );
  });

  it("goes back to its own place among the goods of its kind", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await named(WHITE_NAME);
    expect(screen.getByRole("link", { name: "Ly giấy trắng" })).toHaveAttribute(
      "href",
      `/catalog?kind=cup-paper-white&size=${WHITE}`,
    );
  });

  it("holds the place, not another picture, while its photographs are on their way", async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    answer(`/catalog/variants/${WHITE}/gallery`, async () => {
      await held;
      return {
        images: ["front", "back"].map((side, sortOrder) => ({
          id: `7c1f0a00-0000-4000-8000-00000000010${sortOrder}`,
          url: `https://cdn.example.vn/p/${side}.jpg`,
          sortOrder,
          primary: sortOrder === 0,
        })),
      };
    });
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await named(WHITE_NAME);
    expect(screen.getByRole("status", { name: "Đang tải ảnh sản phẩm" })).toBeInTheDocument();
    release();
    expect(await screen.findByRole("button", { name: "Xem ảnh 1" })).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Đang tải ảnh sản phẩm" })).not.toBeInTheDocument();
  });

  it("offers the product's other variants beside its name, each a page of its own", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await named(WHITE_NAME);
    const colours = screen.getByRole("navigation", { name: "Màu" });
    expect(within(colours).getByRole("link", { name: "Trắng" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(colours).getByRole("link", { name: "Kraft" })).toHaveAttribute(
      "href",
      "/catalog/variants/cup-paper-8oz-kraft",
    );
  });

  it("offers no pick for a product with one variant", async () => {
    renderWithProviders(<VariantDetailScreen slug="cup-pet-500ml" />);
    await named("Ly nhựa PET 500 ml");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("shows brand, attributes and the variant's own description, else its product's; no category", async () => {
    const { unmount } = renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await named(WHITE_NAME);
    const facts = screen.getByRole("region", { name: "Mô tả" });
    expect(
      within(facts)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["Thương hiệu"]);
    expect(
      within(facts)
        .getAllByRole("definition")
        .map((value) => value.textContent),
    ).toEqual(["StockFlow Pack"]);
    // Of paper, two layers: its name says so already.
    // The white cup has no description of its own: the product's shows, in a part of the page of its own.
    expect(within(screen.getByRole("region", { name: "Mô tả" })).getByText("hai lớp").tagName).toBe(
      "STRONG",
    );
    unmount();

    renderWithProviders(<VariantDetailScreen slug="cup-paper-8oz-kraft" />);
    await named("Ly giấy 2 lớp 8 oz kraft");
    expect(screen.queryByText("hai lớp")).not.toBeInTheDocument();
  });

  it("renders the BE description as cleaned HTML: formatting kept, script and handlers dropped", async () => {
    answer(`/catalog/variants/${WHITE}`, (data) => ({
      ...data,
      descriptionHtml:
        '<p onclick="alert(1)">Ly <strong>bền</strong></p><script>alert(2)</script>' +
        '<img src="javascript:alert(3)" onerror="alert(4)"><a href="javascript:alert(5)">xem</a>',
    }));
    const { container } = renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect((await screen.findByText("bền")).tagName).toBe("STRONG");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onclick], [onerror]")).toBeNull();
    expect(container.querySelector("img[src^='javascript']")).toBeNull();
    expect(container.querySelector("a[href^='javascript']")).toBeNull();
  });

  it("shows the market's price for goods that have one, and nothing of it for the others", async () => {
    const { unmount } = renderWithProviders(<VariantDetailScreen slug="cup-pet-500ml" />);
    expect(
      await screen.findByRole("region", { name: "Giá tham khảo thị trường" }),
    ).toHaveTextContent("Đây không phải giá của chúng tôi.");
    unmount();
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await named(WHITE_NAME);
    expect(
      screen.queryByRole("region", { name: "Giá tham khảo thị trường" }),
    ).not.toBeInTheDocument();
  });

  it("shows other goods to go on to, without its own product's", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    const others = await screen.findByRole("list", { name: "Sản phẩm khác" });
    const titles = within(others)
      .getAllByRole("heading")
      .map((heading) => heading.textContent);
    expect(titles).toHaveLength(3);
    expect(
      within(others)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
        .filter((href) => href?.startsWith("/catalog/variants/cup-paper-8oz")),
    ).toEqual([]);
  });

  it("asks a visitor to sign in and calls nothing", async () => {
    signOut();
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await screen.findByText("Đăng nhập để xem sản phẩm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      `/login?next=%2Fcatalog%2Fvariants%2F${WHITE}`,
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it("reports a server error with the correlation id and a retry", async () => {
    vi.mocked(api.get).mockRejectedValueOnce(
      new ApiError(429, "RATE_LIMITED", "Too many requests", undefined, "corr-9"),
    );
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Mã tra cứu: corr-9/);
    await userEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
    expect(await named(WHITE_NAME)).toBeInTheDocument();
  });
});

describe("a variant no longer on the storefront (kltn-docs 13 Q8)", () => {
  it("says it is no longer available and offers its product's other variants", async () => {
    vi.restoreAllMocks();
    const seed = seedMockCatalog();
    seed[0]!.variants[0]!.unlisted = true;
    catalogBackend({ seed });
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await named("Sản phẩm không còn khả dụng")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem các sản phẩm khác" })).toHaveAttribute(
      "href",
      "/catalog",
    );
    const others = await screen.findByRole("region", { name: "Quy cách khác của sản phẩm này" });
    expect(
      within(others).getByRole("link", { name: /^8oz\s*Ly giấy 2 lớp, kraft$/ }),
    ).toHaveAttribute("href", "/catalog/variants/cup-paper-8oz-kraft");
    expect(api.get).not.toHaveBeenCalledWith(
      `/catalog/variants/${WHITE}/gallery`,
      expect.anything(),
    );
  });

  it("offers the kinds of goods when no variant of its product is left, or the slug is unknown", async () => {
    renderWithProviders(<VariantDetailScreen slug="khong-ton-tai" />);
    expect(await named("Sản phẩm không còn khả dụng")).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "Xem theo loại" })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      "/catalog/variants/khong-ton-tai/alternatives",
      expect.anything(),
    );
    expect(screen.queryByText("Quy cách khác của sản phẩm này")).not.toBeInTheDocument();
  });
});

/** The variant page composes the design feature's entry and the print facts through props: catalog imports neither. */
const renderEntry = (variant: CatalogVariantDetail) => <p>{`design entry for ${variant.slug}`}</p>;
const PRINT: VariantPrint = {
  terms: [
    { code: "SCREEN", name: "In lụa", quantity: "Từ 1.000 cái", days: "Khoảng 5 ngày làm việc" },
    { code: "FLEXO", name: "In flexo", quantity: null, days: null },
  ],
  least: 1000,
  note: "Số liệu tham khảo.",
};
const withPrint = (_: CatalogVariantDetail, draw: (print: VariantPrint) => ReactNode) =>
  draw(PRINT);

describe("what the page composes into it (kltn-docs 12, 13 §4)", () => {
  it("puts the design feature's own actions there for a customizable product, in place of the chat link", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} renderDesignEntry={renderEntry} />);
    await named(WHITE_NAME);
    expect(screen.getByText(`design entry for ${WHITE}`)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Hỏi báo giá" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thêm vào giỏ/ })).not.toBeInTheDocument();
  });

  it("says by which methods it is printed and the least worth printing", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} withPrint={withPrint} />);
    await named(WHITE_NAME);
    expect(screen.getByText(/^Nên đặt từ 1\.000 cái\./)).toBeInTheDocument();
    const methods = within(screen.getByRole("region", { name: "Công nghệ in" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    // How many to order is told for each only because the two differ in it.
    expect(methods).toEqual(["In lụa, nên đặt từ 1.000 cái, khoảng 5 ngày làm việc", "In flexo"]);
    expect(screen.getByRole("link", { name: "So sánh các công nghệ in" })).toHaveAttribute(
      "href",
      "/phuong-phap-in",
    );
  });

  it("asks for neither on a standard product: no design, no printing", async () => {
    renderWithProviders(
      <VariantDetailScreen
        slug="box-takeaway-m"
        renderDesignEntry={renderEntry}
        withPrint={withPrint}
      />,
    );
    expect(await screen.findByRole("link", { name: "Hỏi báo giá" })).toBeInTheDocument();
    expect(screen.queryByText(/design entry for/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Nên đặt từ/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Công nghệ in" })).not.toBeInTheDocument();
  });
});
