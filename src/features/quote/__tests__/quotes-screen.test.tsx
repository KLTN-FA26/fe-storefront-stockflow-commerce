import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { QuotesScreen } from "../components/quotes-screen";
import { bePage, beQuoteRow, quoteId } from "./fixtures";

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const rowOf = async (number: string) =>
  (await screen.findByRole("link", { name: new RegExp(`Xem báo giá ${number}$`) })).closest(
    "article",
  )!;

describe("QuotesScreen", () => {
  it("lists the quotes with the Vietnamese status, revision, validity and a link", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        beQuoteRow,
        {
          ...beQuoteRow,
          id: "5a1e0000-0000-4000-8000-000000000004",
          quoteNumber: "QT-2",
          status: "CONVERTED",
          revision: 2,
        },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const card = await rowOf("QT-20261120-9001");
    expect(within(card).getByText("Chờ Quý khách trả lời")).toBeInTheDocument();
    expect(within(card).getByText(/^QT-20261120-9001 · 20\/11\/2099/)).toBeInTheDocument();
    // The first revision is the quote itself; a later one says so.
    expect(within(card).queryByText(/Bản sửa số/)).not.toBeInTheDocument();
    expect(within(await rowOf("QT-2")).getByText("Bản sửa số 2")).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: /Xem báo giá QT-20261120-9001$/ }),
    ).toHaveAttribute("href", `/account/quotes/${quoteId}`);
    expect(screen.getByText("Đã tạo đơn")).toBeInTheDocument();
    expect(screen.queryByText("SENT")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      "/quotes",
      expect.objectContaining({ params: { page: 0, size: 10 } }),
    );
  });

  it("tells rows apart: what is quoted, its total with VAT, and a SENT quote about to expire", async () => {
    const soon = new Date(Date.now() + 2 * 86_400_000).toISOString();
    vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        {
          ...beQuoteRow,
          validUntil: soon,
          total: 76140000,
          lineCount: 3,
          firstItemName: "Ly cà phê Nhà Mình",
        },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const card = await rowOf("QT-20261120-9001");
    expect(within(card).getByRole("heading")).toHaveTextContent(
      "Ly cà phê Nhà Mình và 2 mặt hàng khác",
    );
    expect(within(card).getByText(/76\.140\.000/)).toBeInTheDocument();
    expect(within(card).getByText(/Còn [12] ngày/)).toBeInTheDocument();
  });

  it("links a quote turned into an order to that order, and says where to follow it (sf-04)", async () => {
    const orderId = "0c0e0000-0000-4000-8000-000000000001";
    vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        {
          ...beQuoteRow,
          status: "CONVERTED",
          convertedOrderId: orderId,
          convertedOrderNumber: "SO-20261121-700057",
        },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const card = await rowOf("QT-20261120-9001");
    expect(within(card).getByRole("link", { name: "Xem đơn SO-20261121-700057" })).toHaveAttribute(
      "href",
      `/account/orders/${orderId}`,
    );
    expect(within(card).getByText("Theo dõi ở trang đơn")).toBeInTheDocument();
    expect(within(card).queryByText(/lập hợp đồng/)).not.toBeInTheDocument();
  });

  it("says where a converted quote's order stands once the BE sends its status (sf-04)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        {
          ...beQuoteRow,
          status: "CONVERTED",
          convertedOrderId: "0c0e0000-0000-4000-8000-000000000001",
          convertedOrderNumber: "SO-20261121-700057",
          convertedOrderStatus: "CANCELLED",
        },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const card = await rowOf("QT-20261120-9001");
    expect(within(card).getByText("Đơn đã hủy")).toBeInTheDocument();
  });

  // On the way of an order every quote is at the first stage: a number would have them all look the same.
  it("tells where a quote stands by its state alone, without a step", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: bePage([beQuoteRow]) });
    renderWithProviders(<QuotesScreen />);
    const card = within(await rowOf("QT-20261120-9001"));
    expect(card.queryByText(/^Bước/)).not.toBeInTheDocument();
    expect(card.queryByRole("img", { name: /bước/i })).not.toBeInTheDocument();
  });

  it("leaves the expiry chip off a quote far from its deadline or not waiting on the customer", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: bePage([beQuoteRow]) });
    renderWithProviders(<QuotesScreen />);
    const card = await rowOf("QT-20261120-9001");
    expect(within(card).queryByText(/Còn \d+ ngày/)).not.toBeInTheDocument();
    expect(within(card).getByText(/Hiệu lực đến 04\/12\/2099/)).toBeInTheDocument();
  });

  it("sends the status filter of the URL, 0-based page, and says when nothing matches", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: bePage([]) });
    const user = userEvent.setup();
    renderWithProviders(<QuotesScreen />, { searchParams: "?status=EXPIRED&page=2" });

    expect(await screen.findByText("Không có báo giá nào ở mục này")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      "/quotes",
      expect.objectContaining({ params: { page: 1, size: 10, status: "EXPIRED" } }),
    );
    await user.click(screen.getByRole("button", { name: "Xem tất cả báo giá" }));
    expect(get).toHaveBeenLastCalledWith(
      "/quotes",
      expect.objectContaining({ params: { page: 0, size: 10 } }),
    );
  });

  it("filters with two buttons, all of them and those waiting on the customer, by the words of the orders list", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: bePage([beQuoteRow]) });
    const user = userEvent.setup();
    renderWithProviders(<QuotesScreen />);

    const group = await screen.findByRole("group", { name: "Lọc báo giá" });
    expect(within(group).getByRole("button", { name: "Tất cả" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("combobox", { name: "Lọc theo trạng thái" })).not.toBeInTheDocument();

    await user.click(within(group).getByRole("button", { name: "Chờ Quý khách" }));
    expect(within(group).getByRole("button", { name: "Chờ Quý khách" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        "/quotes",
        expect.objectContaining({ params: { page: 0, size: 10, status: "SENT" } }),
      ),
    );

    // Back to all: its list is already cached, so what shows is the filter, not a new request.
    await user.click(within(group).getByRole("button", { name: "Tất cả" }));
    await waitFor(() =>
      expect(within(group).getByRole("button", { name: "Tất cả" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(within(group).getByRole("button", { name: "Chờ Quý khách" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("says there is no quote yet when the customer has none", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: bePage([]) });
    renderWithProviders(<QuotesScreen />);
    expect(await screen.findByText("Quý khách chưa có báo giá nào")).toBeInTheDocument();
  });

  it("shows a load error with a retry", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(400, "UNSUPPORTED_PARAMETER", "bad page"));
    renderWithProviders(<QuotesScreen />);
    expect(await screen.findByText("Chưa tải được danh sách báo giá")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});

it("shows project names and filters through projectId in the URL and API", async () => {
  const projectId = "5a1e3300-0000-4000-8000-000000000001";
  const get = vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/design-projects"
        ? bePage([{ id: projectId, name: "Bộ ly" }])
        : bePage([{ ...beQuoteRow, projectId, projectName: "Bộ ly" }]),
  }));
  const user = userEvent.setup();
  renderWithProviders(<QuotesScreen />);
  await screen.findByText(/Dự án: Bộ ly$/);
  await user.click(screen.getByLabelText("Dự án"));
  await user.click(await screen.findByRole("option", { name: "Bộ ly" }));
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith(
      "/quotes",
      expect.objectContaining({
        params: { page: 0, size: 10, projectId },
      }),
    ),
  );
});
