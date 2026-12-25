import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { SearchScreen } from "../components/search-screen";
import { WindowNote, isWindowFull } from "../components/window-note";
import { bePage } from "./fixtures";

describe("the BE's window of 500 results (SCRUM-170)", () => {
  it("is full from 500 on: the BE counts no further", () => {
    expect([undefined, 0, 499, 500, 501].map(isWindowFull)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
  });

  it("names the 500 a search shows: the best matches, whatever their order", () => {
    render(<WindowNote query="hộp" sort="title" />);
    expect(screen.getByText(/500 kết quả khớp nhất/)).toHaveTextContent("thêm từ khóa");
  });

  it("names the 500 the whole catalogue shows by its order: the newest, or the first by name", () => {
    const { rerender } = render(<WindowNote sort="default" />);
    expect(screen.getByText(/500 sản phẩm mới nhất/)).toBeInTheDocument();
    rerender(<WindowNote sort="title" />);
    expect(screen.getByText(/500 sản phẩm đầu tiên theo tên/)).toBeInTheDocument();
    expect(screen.queryByText(/mới nhất/)).not.toBeInTheDocument();
  });
});

describe("the count of a search", () => {
  beforeEach(() => signIn());
  afterEach(() => {
    vi.restoreAllMocks();
    signOut();
  });

  it.each([
    [499, "499 sản phẩm phù hợp", false],
    [500, "500+ sản phẩm phù hợp", true],
  ])("of %i reads %s", async (totalElements, count, noted) => {
    vi.spyOn(api, "get").mockResolvedValue({ data: bePage({ totalElements, totalPages: 42 }) });
    renderWithProviders(<SearchScreen />, { searchParams: "?q=ly" });
    expect(await screen.findByText(count)).toBeInTheDocument();
    expect(screen.queryAllByText(/Chỉ hiện 500/)).toHaveLength(noted ? 1 : 0);
  });
});
