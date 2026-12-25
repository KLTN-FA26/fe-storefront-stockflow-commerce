import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import OrderPageError from "@/app/(account)/account/orders/[id]/error";
import OrderNotFound from "@/app/(account)/account/orders/[id]/not-found";
import OrdersError from "@/app/(account)/account/orders/error";
import QuotePageError from "@/app/(account)/account/quotes/[id]/error";
import QuoteNotFound from "@/app/(account)/account/quotes/[id]/not-found";
import QuotesError from "@/app/(account)/account/quotes/error";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

const refused = new ApiError(403, "FORBIDDEN", "Missing permission: sales-orders:READ");

describe("when a list, or one paper of it, could not be drawn", () => {
  it.each([
    ["the orders", OrdersError, "Đơn hàng"],
    ["an order", OrderPageError, "Đơn hàng"],
    ["the quotes", QuotesError, "Báo giá"],
    ["a quote", QuotePageError, "Báo giá"],
  ])("%s: says so in our words, and tries again", async (_, Page, title) => {
    const retry = vi.fn();
    renderWithProviders(<Page error={refused} retry={retry} />);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole("alert")).not.toHaveTextContent(/Missing permission/);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  // A link, not router.back(): opened from a bookmark or a new tab there is no "back".
  it.each([
    ["an order", OrderPageError, "Đơn hàng", "/account/orders"],
    ["a quote", QuotePageError, "Báo giá", "/account/quotes"],
  ])("%s: the way back to its list stays", (_, Page, list, href) => {
    renderWithProviders(<Page error={refused} retry={vi.fn()} />);
    expect(screen.getByRole("link", { name: list })).toHaveAttribute("href", href);
  });
});

describe("when there is no such paper", () => {
  it("WF-02 FE-3: reads right for a wrong id and for an order being redrawn, with the chat", () => {
    renderWithProviders(<OrderNotFound />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Chưa xem được đơn hàng này",
    );
    expect(screen.getByText(/đang lập lại hợp đồng cho đơn này/)).toBeInTheDocument();
    expect(screen.queryByText(/không tồn tại/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute("href", "/chat/new");
    expect(screen.getByRole("link", { name: "Xem các đơn hàng" })).toHaveAttribute(
      "href",
      "/account/orders",
    );
  });

  it("does not tell a quote not sent yet from another customer's", () => {
    renderWithProviders(<QuoteNotFound />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Không tìm thấy báo giá");
    expect(screen.getByText(/báo giá chưa được gửi, hoặc báo giá không thuộc/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem các báo giá" })).toHaveAttribute(
      "href",
      "/account/quotes",
    );
  });
});
