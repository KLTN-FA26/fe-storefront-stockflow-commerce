import { renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { seedMockCatalog } from "@/lib/api/mock-fixtures/catalog";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { SearchScreen } from "../components/search-screen";
import { useCurrentSearch } from "../current-search-store";
import { catalogBackend, paramsOf } from "./backend";

import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";

const PROMPT = /Gõ tên hoặc mã hàng vào ô tìm phía trên/;
const PET_CUP = /^500ml\s*Ly nhựa PET, trong$/;

beforeEach(() => {
  signIn();
  catalogBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const card = (name: RegExp) => screen.findByRole("link", { name });
const title = (name: string) => screen.findByRole("heading", { level: 1, name });

describe("SearchScreen (SCRUM-469)", () => {
  it.each(["", "?q=%20%20"])("asks for a text instead of listing everything (%s)", async (q) => {
    renderWithProviders(<SearchScreen />, { searchParams: q });
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem tất cả sản phẩm" })).toHaveAttribute(
      "href",
      "/catalog",
    );
    const kinds = screen.getByRole("navigation", { name: "Xem theo loại" });
    expect(within(kinds).getByRole("link", { name: "Ly nhựa PET" })).toHaveAttribute(
      "href",
      "/catalog?kind=cup-pet",
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it("lists what matches and says how many, the best match first", async () => {
    renderWithProviders(<SearchScreen />, { searchParams: "?q=pet" });
    expect(await card(PET_CUP)).toHaveAttribute("href", "/catalog/variants/cup-pet-500ml");
    expect(await title("Kết quả cho “pet”")).toBeInTheDocument();
    expect(screen.getByText("1 sản phẩm phù hợp")).toHaveAttribute("aria-live", "polite");
    // Relevance is what the BE does by itself with a text.
    expect(paramsOf("/catalog/variants")).toEqual([
      { q: "pet", sort: undefined, page: 0, size: 12 },
    ]);
  });

  it("goes on to the kinds under a hit or two, and sorts nothing where there is one", async () => {
    renderWithProviders(<SearchScreen />, { searchParams: "?q=pet" });
    await card(PET_CUP);
    expect(screen.getByRole("navigation", { name: "Xem theo loại" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem tất cả sản phẩm" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Sắp xếp theo" })).not.toBeInTheDocument();
  });

  it("lists lids and boxes we have no picture of in lines, not behind a carton", async () => {
    renderWithProviders(<SearchScreen />, { searchParams: "?q=ly" });
    const plain = await screen.findByRole("list", { name: "Sản phẩm, chưa có hình" });
    expect(within(plain).getByRole("link", { name: "Nắp ly 90 mm" })).toHaveAttribute(
      "href",
      "/catalog/variants/lid-90mm-blk",
    );
    expect(plain.querySelector("img")).toBeNull();
    expect(screen.getByRole("region", { name: "Phụ kiện và hàng khác" })).toContainElement(plain);
    expect(screen.queryByRole("navigation", { name: "Xem theo loại" })).not.toBeInTheDocument();
  });

  it("explains an empty result, shows the kinds instead, and clearing it goes back to the prompt", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<SearchScreen />, { searchParams: "?q=zzzz", onUrlUpdate });
    expect(await title("Không tìm thấy “zzzz”")).toBeInTheDocument();
    expect(screen.getByText(/0 sản phẩm phù hợp/)).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Xem theo loại" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Sắp xếp theo" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Xóa tìm kiếm" }));
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("q")).toBeNull();
  });

  describe("with more than one page of results", () => {
    // Twice as many cups as fit in a page.
    const cups = Array.from({ length: 24 }, (_, index) => ({
      ...structuredClone(seedMockCatalog()[0]!),
      productId: `7c1f0a00-0000-4000-8000-${String(index).padStart(12, "0")}`,
      title: `Ly thử ${index + 1}`,
      variants: [{ sku: `LY-THU-${index + 1}`, stock: 1 }],
    }));

    beforeEach(() => {
      vi.restoreAllMocks();
      catalogBackend({ seed: cups });
    });

    it("moves to the next one through the address and asks the BE for page 1 (0-based)", async () => {
      const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
      renderWithProviders(<SearchScreen />, { searchParams: "?q=thử", onUrlUpdate });
      expect(await screen.findByText("Trang 1 / 2")).toBeInTheDocument();
      expect(screen.getAllByRole("listitem")).toHaveLength(12);

      await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
      expect(await screen.findByText("Trang 2 / 2")).toBeInTheDocument();
      expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("page")).toBe("2");
      expect(paramsOf("/catalog/variants").at(-1)).toMatchObject({ q: "thử", page: 1, size: 12 });
    });

    it("brings an out-of-range ?page back to the last one", async () => {
      const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
      renderWithProviders(<SearchScreen />, { searchParams: "?q=thử&page=9", onUrlUpdate });
      expect(await screen.findByText("Trang 2 / 2")).toBeInTheDocument();
      expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("page")).toBe("2");
    });

    it("reads a ?page that is none as the first", async () => {
      renderWithProviders(<SearchScreen />, { searchParams: "?q=thử&page=-3" });
      expect(await screen.findByText("Trang 1 / 2")).toBeInTheDocument();
      expect(paramsOf("/catalog/variants").every((params) => params?.page === 0)).toBe(true);
    });
  });

  it("tells the header box what it shows, and forgets it when left", async () => {
    const header = renderHook(() => useCurrentSearch());
    const { unmount } = renderWithProviders(<SearchScreen />, {
      searchParams: "?q=pet&sort=title",
    });
    await waitFor(() => expect(header.result.current).toEqual({ q: "pet", sort: "title" }));
    unmount();
    await waitFor(() => expect(header.result.current).toBeUndefined());
  });

  it("tells the header, and asks the BE for, only a sort it accepts", async () => {
    const header = renderHook(() => useCurrentSearch());
    renderWithProviders(<SearchScreen />, { searchParams: "?q=pet&sort=price" });
    await waitFor(() => expect(header.result.current).toEqual({ q: "pet", sort: undefined }));
    await card(PET_CUP);
    expect(paramsOf("/catalog/variants")).toEqual([expect.objectContaining({ sort: undefined })]);
  });

  it("signs a visitor in and brings them back to the same page of the same search", async () => {
    signOut();
    renderWithProviders(<SearchScreen />, {
      searchParams: "?q=h%E1%BB%99p%20pizza&sort=title&page=3",
    });
    const href = screen.getByRole("link", { name: "Đăng nhập" }).getAttribute("href") ?? "";
    const next = new URL(href, "http://shop.test").searchParams.get("next");
    expect(new URL(next ?? "", "http://shop.test")).toMatchObject({
      pathname: "/search",
      search: "?q=h%E1%BB%99p+pizza&sort=title&page=3",
    });
    expect(api.get).not.toHaveBeenCalled();
  });

  it("reports a failed search with the correlation id, and a retry that recovers", async () => {
    vi.mocked(api.get).mockRejectedValueOnce(
      new ApiError(429, "RATE_LIMITED", "Too many requests", undefined, "corr-2"),
    );
    renderWithProviders(<SearchScreen />, { searchParams: "?q=pet" });
    expect(await screen.findByRole("alert")).toHaveTextContent(/Mã tra cứu: corr-2/);
    // The cover does not go on saying that it searches.
    expect(screen.queryByText("Đang tìm...")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
    expect(await card(PET_CUP)).toBeInTheDocument();
  });
});
