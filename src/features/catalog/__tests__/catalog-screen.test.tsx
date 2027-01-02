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

const kinds = () => screen.findByRole("group", { name: "Loại sản phẩm" });
const goodsOf = (kind: string) => screen.findByRole("list", { name: `Các cỡ ${kind}` });
const headings = () =>
  screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
const pressed = (group: HTMLElement) =>
  within(group)
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-pressed") === "true")
    .map((button) => button.textContent);

describe("CatalogScreen", () => {
  it("shows every variant at once under its kind, with no price and no stock (kltn-docs 13 BR-04, BR-11, BR-19)", async () => {
    const { container } = renderWithProviders(<CatalogScreen />);
    const group = await kinds();
    const open = container.querySelectorAll('a[href^="/catalog/variants/"]');
    expect(pressed(group)).toEqual([`${open.length}Tất cả`]);
    expect(headings()).toEqual(expect.arrayContaining(["Ly giấy trắng", "Ly nhựa PET", "Khác"]));
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
    // A variant has no stock (chốt lại 2026-12-02): none is said.
    expect(screen.queryByText(/Còn hàng|Sắp hết|Hết hàng/)).not.toBeInTheDocument();
  });

  it("gives each size a card under its whole name that leads to it, from small to large", async () => {
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=cup-kraft" });
    const links = within(await goodsOf("Ly giấy kraft")).getAllByRole("link", {
      name: /^Ly giấy/,
    });
    // A cup of another make comes after them.
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "Ly giấy kraft 12 oz",
      "Ly giấy kraft 16 oz",
      "Ly giấy 2 lớp 8 oz kraft",
    ]);
    expect(links[0]).toHaveAttribute("href", "/catalog/variants/cup-kraft-12oz");
    expect(headings()).toEqual(["Ly giấy kraft"]);
  });

  it("filters by a kind in the address and back to all, and asks for no list again", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<CatalogScreen />, { onUrlUpdate });
    await userEvent.click(within(await kinds()).getByRole("button", { name: /^Ly nhựa PET/ }));
    expect(headings()).toEqual(["Ly nhựa PET"]);
    expect(onUrlUpdate.mock.calls.at(-1)?.[0]).toMatchObject({
      queryString: "?kind=cup-pet",
      options: { history: "push" },
    });
    await userEvent.click(within(await kinds()).getByRole("button", { name: /^Tất cả/ }));
    expect(headings().length).toBeGreaterThan(1);
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe("");
    expect(paramsOf("/catalog/variants")).toEqual([
      { q: undefined, sort: undefined, page: 0, size: 200 },
    ]);
  });

  it("opens the kind of the size an older address names, and everything for a kind there is none of", async () => {
    const { unmount } = renderWithProviders(<CatalogScreen />, {
      searchParams: "?size=cup-paper-8oz-kraft",
    });
    await goodsOf("Ly giấy kraft");
    expect(headings()).toEqual(["Ly giấy kraft"]);
    unmount();

    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=ly-nhua&size=gone" });
    expect(pressed(await kinds())[0]).toMatch(/Tất cả$/);
  });

  it("says of a product of the public page that is not on sale here how to have it", async () => {
    renderWithProviders(<CatalogScreen />, { searchParams: "?kind=bowl-kraft" });
    expect(pressed(await kinds())).toEqual(["Tô giấy kraft 0"]);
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

  it("offers a design only on the goods that take one, and a quote on the others", async () => {
    renderWithProviders(
      <CardActionContext.Provider value={(slug) => <button type="button">Thiết kế {slug}</button>}>
        <CatalogScreen />
      </CardActionContext.Provider>,
      { searchParams: "?kind=cup-paper-white" },
    );
    const list = await goodsOf("Ly giấy trắng");
    await waitFor(() =>
      expect(
        within(list)
          .getAllByRole("button")
          .map((button) => button.textContent),
      ).toEqual(["Thiết kế cup-paper-8oz-wht"]),
    );
    expect(within(list).getAllByRole("link", { name: /^Hỏi báo giá/ })[0]).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/chat\/new\?kind=VARIANT&id=/),
    );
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
    expect(names.map((name) => name?.replace(/^\d+| \d+$/g, ""))).toEqual([
      "Tất cả",
      "Túi kraft nâu",
      "Túi kraft trắng",
    ]);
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
    expect(await kinds()).toBeInTheDocument();
  });

  it("tells the header's search box nothing", async () => {
    const header = renderHook(() => useCurrentSearch());
    renderWithProviders(<CatalogScreen />);
    await kinds();
    expect(header.result.current).toBeUndefined();
  });
});
