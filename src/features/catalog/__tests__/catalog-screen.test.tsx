import { renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

const kinds = () => screen.findByRole("group", { name: "Loại sản phẩm" });
const sizes = () => screen.findByRole("group", { name: "Kích thước" });
const picked = (name: string) => screen.findByRole("heading", { level: 2, name });
const pressed = (group: HTMLElement) =>
  within(group)
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-pressed") === "true")
    .map((button) => button.textContent);

describe("CatalogScreen", () => {
  it("stands the sizes of one kind side by side, one of them picked, with no price and no stock (kltn-docs 13 BR-04, BR-11, BR-19)", async () => {
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=cup-kraft" });

    expect(await picked("Ly giấy kraft 12 oz")).toBeInTheDocument();
    const row = await sizes();
    // From small to large; a cup of another make comes after them, with what is different about it.
    expect(
      within(row)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["12 oz", "16 oz", "8 oz2 lớp"]);
    expect(pressed(row)).toEqual(["12 oz"]);
    expect(screen.getByRole("link", { name: "Xem chi tiết" })).toHaveAttribute(
      "href",
      "/catalog/variants/cup-kraft-12oz",
    );
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
    // A variant has no stock (chốt lại 2026-12-02): none is said.
    expect(screen.queryByText(/Còn hàng|Sắp hết|Hết hàng/)).not.toBeInTheDocument();
  });

  it("reads the whole list once and the picked size, not the others", async () => {
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=cup-kraft" });
    await picked("Ly giấy kraft 12 oz");
    expect(paramsOf("/catalog/variants")).toEqual([
      { q: undefined, sort: undefined, page: 0, size: 200 },
    ]);
    const asked = vi.mocked(api.get).mock.calls.map(([url]) => url);
    expect(new Set(asked)).toEqual(
      new Set([
        "/catalog/variants",
        "/catalog/designable-products",
        "/catalog/variants/cup-kraft-12oz",
      ]),
    );
  });

  it("picks another size in the address, and what is said and done is of that one", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=cup-kraft", onUrlUpdate });
    await userEvent.click(within(await sizes()).getByRole("button", { name: "16 oz" }));

    expect(await picked("Ly giấy kraft 16 oz")).toBeInTheDocument();
    expect(pressed(await sizes())).toEqual(["16 oz"]);
    expect(screen.getByRole("link", { name: "Xem chi tiết" })).toHaveAttribute(
      "href",
      "/catalog/variants/cup-kraft-16oz",
    );
    // The way back leads out of the kind, not through every size looked at.
    expect(onUrlUpdate.mock.calls.at(-1)?.[0]).toMatchObject({
      queryString: "?kind=cup-kraft&size=cup-kraft-16oz",
      options: { history: "replace" },
    });
  });

  it("goes to another kind from its tab, in the address, and asks for no list again", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<CatalogScreen />, {
      searchParams: "?kind=cup-kraft&size=cup-kraft-16oz",
      onUrlUpdate,
    });
    await userEvent.click(within(await kinds()).getByRole("button", { name: "Ly nhựa PET" }));

    expect(await picked("Ly nhựa PET 500 ml")).toBeInTheDocument();
    expect(pressed(await kinds())).toEqual(["Ly nhựa PET"]);
    expect(onUrlUpdate.mock.calls.at(-1)?.[0]).toMatchObject({
      queryString: "?kind=cup-pet",
      options: { history: "push" },
    });
    expect(paramsOf("/catalog/variants")).toHaveLength(1);
  });

  it("opens the kind of the size its address names, and the first kind for one there is none of", async () => {
    const { unmount } = renderWithProviders(<CatalogScreen />, {
      searchParams: "?size=cup-paper-8oz-kraft",
    });
    expect(await picked("Ly giấy kraft 8 oz 2 lớp")).toBeInTheDocument();
    unmount();

    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=ly-nhua&size=gone" });
    expect(await screen.findByRole("heading", { level: 2 })).toHaveTextContent(/^Ly giấy trắng/);
    expect(pressed(await kinds())).toEqual(["Ly giấy trắng"]);
  });

  it("says of a product of the public page that is not on sale here how to have it", async () => {
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=bowl-kraft" });
    expect(await picked("Tô giấy kraft")).toBeInTheDocument();
    expect(pressed(await kinds())).toEqual(["Tô giấy kraft"]);
    expect(screen.queryByRole("group", { name: "Kích thước" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute("href", "/chat");
  });

  it("lists what is none of those products by itself", async () => {
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=khac" });
    const others = await screen.findByRole("list", { name: "Khác" });
    expect(within(others).getAllByRole("listitem")).toHaveLength(5);
    expect(within(others).getByRole("link", { name: "Nắp ly 90 mm" })).toHaveAttribute(
      "href",
      "/catalog/variants/lid-90mm-blk",
    );
  });

  it("offers a design only on the goods that take one, and a quote on all of them", async () => {
    const design = (slug: string) => <button type="button">Thiết kế {slug}</button>;
    const { unmount } = renderWithProviders(<CatalogScreen renderDesign={design} />, {
      searchParams: "?size=cup-paper-8oz-wht",
    });
    expect(
      await screen.findByRole("button", { name: "Thiết kế cup-paper-8oz-wht" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hỏi báo giá" })).toHaveAttribute(
      "href",
      "/chat/new?kind=VARIANT&id=7c1f0a00-0000-4000-8000-000000000a00",
    );
    unmount();

    renderWithProviders(<CatalogScreen renderDesign={design} />, {
      searchParams: "?size=cup-pet-500ml",
    });
    await picked("Ly nhựa PET 500 ml");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^Thiết kế/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "Hỏi báo giá" })).toBeInTheDocument();
  });

  it("says the least worth printing of a kind, once the print configuration is there", async () => {
    const least = () => screen.queryByText("Nên đặt từ")?.nextElementSibling?.textContent;
    const { unmount } = renderWithProviders(<CatalogScreen />, { searchParams: "?kind=cup-pet" });
    await screen.findByText(/Ly nhựa PET trong suốt/);
    expect(least()).toBeUndefined();
    unmount();

    renderWithProviders(<CatalogScreen print={{ least: { CUP_PET: 1000 } }} />, {
      searchParams: "?kind=cup-pet",
    });
    await waitFor(() => expect(least()).toBe("1.000 cái"));
  });

  it("asks a visitor to sign in, calls nothing and brings them back to the same place", async () => {
    signOut();
    renderWithProviders(<CatalogScreen />, {
      searchParams: "?size=cup-pet-500ml&kind=cup-pet",
    });
    expect(await screen.findByText("Đăng nhập để xem sản phẩm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      "/login?next=%2Fcatalog%3Fkind%3Dcup-pet%26size%3Dcup-pet-500ml",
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

  it("offers no tab for a kind there is none of, unless its address was asked for", async () => {
    vi.restoreAllMocks();
    catalogBackend({ seed: seedMockCatalog().filter(({ title }) => title.startsWith("Túi")) });
    renderWithProviders(<CatalogScreen />);
    const names = within(await kinds())
      .getAllByRole("button")
      .map((button) => button.textContent);
    expect(names).toEqual(["Túi kraft nâu", "Túi kraft trắng"]);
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
    expect(await sizes()).toBeInTheDocument();
  });

  it("tells the header's search box nothing", async () => {
    const header = renderHook(() => useCurrentSearch());
    renderWithProviders(<CatalogScreen />);
    await sizes();
    expect(header.result.current).toBeUndefined();
  });
});
