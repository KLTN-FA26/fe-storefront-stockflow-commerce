import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import {
  createMockCatalog,
  seedMockCatalog,
  type MockProduct,
} from "@/lib/api/mock-fixtures/catalog";
import { fakeBackend } from "@/test/fake-backend";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { VariantDetailScreen } from "../components/variant-detail-screen";
import type { CatalogVariantDetail } from "../types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

/** The white 8oz cup: the first variant of the first mock product. */
const WHITE = "cup-paper-8oz-wht";
const WHITE_ID = "7c1f0a00-0000-4000-8000-000000000a00";
/** A variant's page is titled by its name ("product · variant" when the name does not start with the product's). */
const WHITE_TITLE = "Ly giấy 2 lớp 8oz · Ly 8oz trắng";

function backend(seed: MockProduct[] = seedMockCatalog()) {
  fakeBackend({ catalog: createMockCatalog(seed) });
}

beforeEach(() => {
  push.mockReset();
  signIn();
  backend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/** The panel is ready once the product heading and the Sales chat are there. */
const ready = async (title: string) => {
  await screen.findByRole("heading", { name: title });
  return screen.findByRole("link", { name: "Chat với Sale" });
};

describe("VariantDetailScreen — a variant's page, no price, no stock (kltn-docs 13 §4.4, BR-04, BR-11, BR-19)", () => {
  it("shows the variant under its own name and sends the customer to Sales about the variant", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await ready(WHITE_TITLE)).toHaveAttribute(
      "href",
      `/chat/new?kind=VARIANT&id=${WHITE_ID}`,
    );
    expect(screen.getByText("CUP-PAPER-8OZ-WHT").parentElement).toHaveTextContent(
      "SKU: CUP-PAPER-8OZ-WHT",
    );
    expect(screen.queryByText(/Còn hàng|Sắp hết|Hết hàng/)).not.toBeInTheDocument();
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
    // The description sits under the pictures, in its own section.
    expect(screen.getByRole("region", { name: "Mô tả" })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/catalog/variants/${WHITE}`, expect.anything());
    expect(api.get).toHaveBeenCalledWith(`/catalog/variants/${WHITE}/gallery`, expect.anything());
    expect(api.get).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/catalog\/products/),
      expect.anything(),
    );
  });

  it("holds a placeholder, not the drawing of the product's kind, while its pictures are on their way", async () => {
    const answer = vi.mocked(api.get).getMockImplementation();
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url.endsWith("/gallery")) await held;
      return answer?.(url, config) as never;
    });
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await ready(WHITE_TITLE);
    expect(screen.getByRole("status", { name: "Đang tải ảnh sản phẩm" })).toBeInTheDocument();
    expect(screen.queryByText("Chưa có ảnh sản phẩm")).not.toBeInTheDocument();
    release();
    expect(await screen.findByRole("button", { name: "Xem ảnh 1" })).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Đang tải ảnh sản phẩm" })).not.toBeInTheDocument();
  });

  it("offers no picker between a product's variants: each variant is a product of its own", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await ready(WHITE_TITLE);
    expect(screen.queryByRole("button", { name: "Kraft" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Màu" })).not.toBeInTheDocument();
  });

  it("shows brand, attributes and the variant's own description, else its product's; no category", async () => {
    const { unmount } = renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    await ready(WHITE_TITLE);
    expect(screen.getAllByText("StockFlow Pack").length).toBeGreaterThan(0);
    const facts = screen.getByRole("region", { name: "Thông số sản phẩm" });
    expect(facts).toHaveTextContent("Chất liệu");
    expect(facts).toHaveTextContent("2 lớp");
    expect(facts).not.toHaveTextContent("Danh mục");
    // The white cup has no description of its own: the product's shows.
    expect(screen.getByText("hai lớp").tagName).toBe("STRONG");
    unmount();

    renderWithProviders(<VariantDetailScreen slug="cup-paper-8oz-kraft" />);
    await ready("Ly giấy 2 lớp 8oz · Ly 8oz kraft");
    expect(screen.getByText("kraft")).toBeInTheDocument();
    expect(screen.queryByText("hai lớp")).not.toBeInTheDocument();
  });

  it("renders the BE description as cleaned HTML: formatting kept, script and handlers dropped", async () => {
    const real = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      const result = (await real(url, config)) as { data: Record<string, unknown> };
      if (url !== `/catalog/variants/${WHITE}`) return result;
      const hostile =
        '<p onclick="alert(1)">Ly <strong>bền</strong></p><script>alert(2)</script>' +
        '<img src="javascript:alert(3)" onerror="alert(4)"><a href="javascript:alert(5)">xem</a>';
      return { data: { ...result.data, descriptionHtml: hostile } };
    });
    const { container } = renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await screen.findByText("bền")).toBeInTheDocument();
    expect(screen.getByText("bền").tagName).toBe("STRONG");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onclick], [onerror]")).toBeNull();
    expect(container.querySelector("img[src^='javascript']")).toBeNull();
    expect(container.querySelector("a[href^='javascript']")).toBeNull();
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
    expect(await screen.findByText(/Mã tra cứu: corr-9/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: WHITE_TITLE })).toBeInTheDocument(),
    );
  });
});

describe("a variant no longer on the storefront (kltn-docs 13 Q8)", () => {
  it("says it is no longer available and offers its product's other variants", async () => {
    const seed = seedMockCatalog();
    seed[0]!.variants[0]!.unlisted = true;
    backend(seed);
    renderWithProviders(<VariantDetailScreen slug={WHITE} />);
    expect(await screen.findByText("Sản phẩm không còn khả dụng")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem các sản phẩm khác" })).toHaveAttribute(
      "href",
      "/catalog",
    );
    expect(await screen.findByRole("link", { name: /Ly 8oz kraft/ })).toHaveAttribute(
      "href",
      "/catalog/variants/cup-paper-8oz-kraft",
    );
    expect(api.get).not.toHaveBeenCalledWith(
      `/catalog/variants/${WHITE}/gallery`,
      expect.anything(),
    );
  });

  it("offers nothing when no variant of its product is left, or the slug is unknown", async () => {
    renderWithProviders(<VariantDetailScreen slug="khong-ton-tai" />);
    expect(await screen.findByText("Sản phẩm không còn khả dụng")).toBeInTheDocument();
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/catalog/variants/khong-ton-tai/alternatives",
        expect.anything(),
      ),
    );
    expect(screen.queryByText("Quy cách khác của sản phẩm này")).not.toBeInTheDocument();
  });
});

/** The variant page composes the design feature's entry through this prop (catalog never imports design). */
const renderEntry = (variant: CatalogVariantDetail) => <p>{`design entry for ${variant.slug}`}</p>;

describe("VariantDetailScreen design entry (kltn-docs 12, 13 §4)", () => {
  it("renders the design entry of a customizable product's variant, beside Sales", async () => {
    renderWithProviders(<VariantDetailScreen slug={WHITE} renderDesignEntry={renderEntry} />);
    await ready(WHITE_TITLE);
    expect(screen.getByText(`design entry for ${WHITE}`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thêm vào giỏ/ })).not.toBeInTheDocument();
  });

  it("renders no design entry for a standard product", async () => {
    renderWithProviders(
      <VariantDetailScreen slug="box-takeaway-m" renderDesignEntry={renderEntry} />,
    );
    await screen.findByRole("link", { name: "Chat với Sale" });
    expect(screen.queryByText(/design entry for/)).not.toBeInTheDocument();
  });
});
