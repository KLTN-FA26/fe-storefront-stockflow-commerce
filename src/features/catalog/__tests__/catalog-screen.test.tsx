import { renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CardActionContext } from "@/components/storefront/card-action-context";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { seedMockCatalog } from "@/lib/api/mock-fixtures/catalog";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { CatalogScreen } from "../components/catalog-screen";
import { useCurrentSearch } from "../current-search-store";
import { catalogBackend, paramsOf } from "./backend";

import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";

beforeEach(() => {
  signIn();
  catalogBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const WHITE_CUP = /^8oz\s*Ly giấy 2 lớp, trắng$/;
const card = (name: RegExp) => screen.findByRole("link", { name });
const kind = (name: string) => screen.findByRole("region", { name });
const namesIn = (region: HTMLElement) =>
  within(region)
    .getAllByRole("listitem")
    .map((item) => within(item).getAllByRole("link")[0]!.textContent);

describe("CatalogScreen", () => {
  it("lists every variant under its kind, each its own page, with no price and no stock (kltn-docs 13 BR-04, BR-11, BR-19)", async () => {
    renderWithProviders(<CatalogScreen />);

    expect(await card(WHITE_CUP)).toHaveAttribute("href", "/catalog/variants/cup-paper-8oz-wht");
    const counts = ["Ly giấy", "Ly nhựa", "Túi giấy", "Khác"].map(
      (name) => within(screen.getByRole("region", { name })).getAllByRole("listitem").length,
    );
    expect(counts).toEqual([6, 3, 4, 5]);
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
    // A variant has no stock (chốt lại 2026-12-02): no card carries an indicator.
    expect(screen.queryByText(/Còn hàng|Sắp hết|Hết hàng/)).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /Phân trang/ })).not.toBeInTheDocument();
  });

  it("makes one call for all of them: no stock, no price, no detail, no gallery", async () => {
    renderWithProviders(<CatalogScreen />);
    await card(WHITE_CUP);
    expect(paramsOf("/catalog/variants")).toEqual([
      { q: undefined, sort: undefined, page: 0, size: 200 },
    ]);
    const asked = vi.mocked(api.get).mock.calls.map(([url]) => url);
    expect(new Set(asked)).toEqual(new Set(["/catalog/variants", "/catalog/designable-products"]));
  });

  it("stands the smaller ones first within a kind", async () => {
    renderWithProviders(<CatalogScreen />);
    expect(namesIn(await kind("Ly giấy")).map((name) => /^\d+oz/.exec(name ?? "")?.[0])).toEqual([
      "8oz",
      "8oz",
      "12oz",
      "12oz",
      "16oz",
      undefined,
    ]);
  });

  it("opens one kind from its tab, in the address, and all of them again", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<CatalogScreen />, { onUrlUpdate });
    await kind("Ly giấy");
    await userEvent.click(screen.getByRole("button", { name: "Ly nhựa 3" }));

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Ly giấy" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("region", { name: "Ly nhựa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ly nhựa 3" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe("?kind=ly-nhua");
    // The goods are all here already: a kind asks for nothing.
    expect(paramsOf("/catalog/variants")).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Tất cả 18" }));
    expect(await kind("Ly giấy")).toBeInTheDocument();
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe("");
  });

  it("opens the kind its address names, and all of them for one there is none of", async () => {
    const { unmount } = renderWithProviders(<CatalogScreen />, { searchParams: "?kind=tui-giay" });
    expect(await kind("Túi giấy")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Ly giấy" })).not.toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    catalogBackend({ seed: seedMockCatalog().filter(({ title }) => title.startsWith("Ly giấy")) });
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=tui-giay" });
    expect(await kind("Ly giấy")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Túi giấy/ })).not.toBeInTheDocument();
  });

  it("asks the BE for an order it knows, and keeps it as it came", async () => {
    const { unmount } = renderWithProviders(<CatalogScreen />, { searchParams: "?sort=title" });
    await card(WHITE_CUP);
    expect(paramsOf("/catalog/variants")).toEqual([expect.objectContaining({ sort: "title" })]);
    const names = namesIn(screen.getByRole("region", { name: "Túi giấy" }));
    expect(names.at(-1)).toContain("Túi giấy trắng quai xoắn");
    unmount();

    // Whatever else the address says, the BE is not sent what it would refuse.
    for (const sort of ["price", "relevance"]) {
      vi.mocked(api.get).mockClear();
      const view = renderWithProviders(<CatalogScreen />, { searchParams: `?sort=${sort}` });
      await card(WHITE_CUP);
      expect(paramsOf("/catalog/variants")).toEqual([expect.objectContaining({ sort: undefined })]);
      view.unmount();
    }
  });

  it("offers a design only on the goods that take one, and asks for a quote on the others", async () => {
    renderWithProviders(
      <CardActionContext.Provider value={(slug) => <button type="button">Thiết kế {slug}</button>}>
        <CatalogScreen />
      </CardActionContext.Provider>,
    );
    await card(WHITE_CUP);
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: /^Thiết kế / }).map((b) => b.textContent),
      ).toEqual(["Thiết kế cup-paper-8oz-wht"]),
    );
    expect(screen.getAllByRole("link", { name: /^Hỏi báo giá/ })).toHaveLength(17);
  });

  it("says how each kind is printed and the least worth printing, once the print configuration is there", async () => {
    const { unmount } = renderWithProviders(<CatalogScreen />);
    await card(WHITE_CUP);
    expect(screen.queryByText(/Nên đặt từ/)).not.toBeInTheDocument();
    unmount();
    renderWithProviders(
      <CatalogScreen print={{ least: 1000, methods: { "ly-giay": ["In lụa", "In offset"] } }} />,
    );
    expect(await kind("Ly giấy")).toHaveTextContent("In lụa, in offset");
    expect(await kind("Ly nhựa")).not.toHaveTextContent("In lụa");
    expect(screen.getByText(/Nên đặt từ 1\.000 cái\./)).toBeInTheDocument();
  });

  it("asks a visitor to sign in, calls nothing and brings them back to the same list", async () => {
    signOut();
    renderWithProviders(<CatalogScreen />, { searchParams: "?sort=title&kind=ly-nhua" });
    expect(await screen.findByText("Đăng nhập để xem sản phẩm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      "/login?next=%2Fcatalog%3Fkind%3Dly-nhua%26sort%3Dtitle",
    );
    expect(screen.getByRole("link", { name: "Gửi yêu cầu mở tài khoản" })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("says the catalogue is empty when it is", async () => {
    vi.restoreAllMocks();
    catalogBackend({ seed: [] });
    renderWithProviders(<CatalogScreen />);
    expect(await screen.findByText("Chưa có sản phẩm nào")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Loại sản phẩm" })).not.toBeInTheDocument();
  });

  it("reports a failed list with the correlation id, and a retry that recovers", async () => {
    // A 4xx is not retried by the query, so the failure shows at once.
    vi.mocked(api.get).mockRejectedValueOnce(
      new ApiError(429, "RATE_LIMITED", "Too many requests", undefined, "corr-1"),
    );
    renderWithProviders(<CatalogScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/Mã tra cứu: corr-1/);
    expect(screen.queryByText("Too many requests")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
    expect(await card(WHITE_CUP)).toBeInTheDocument();
  });

  it("tells the header's search box nothing", async () => {
    const header = renderHook(() => useCurrentSearch());
    renderWithProviders(<CatalogScreen />);
    await card(WHITE_CUP);
    expect(header.result.current).toBeUndefined();
  });
});
