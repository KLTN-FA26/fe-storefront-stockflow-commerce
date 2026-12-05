import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { BankTransferHistory } from "./bank-transfer-history";

const recorded = {
  id: "ba000000-0000-4000-8000-000000000001",
  transactionAt: "2026-12-03T03:15:00Z",
  amount: 250_000,
  content: "HD-01 DOT 1",
  bankReference: "FT123456",
  status: "RECORDED",
  receiptNumber: "PT-001",
  installmentSeq: 1,
  installmentName: "Đặt cọc",
  contractNumber: "HD-01",
  orderNumber: "SO-01",
  matchedInstallments: [],
};
// One transfer recorded against two installments.
const split = {
  ...recorded,
  id: "ba000000-0000-4000-8000-000000000002",
  content: "HD-02 DOT 2",
  receiptNumber: "PT-002",
  matchedInstallments: [1, 2].map((seq) => ({
    installmentId: `1a000000-0000-4000-8000-00000000000${seq}`,
    installmentSeq: seq,
    installmentName: "Đặt cọc",
    contractNumber: `HD-0${seq}`,
    orderId: `0b000000-0000-4000-8000-00000000000${seq}`,
    orderNumber: `SO-0${seq}`,
    customerId: "ca000000-0000-4000-8000-000000000001",
  })),
};
const pageOf = (items: unknown[], page = 0, totalPages = 1) => ({
  items,
  page,
  size: 10,
  totalElements: items.length * totalPages,
  totalPages,
  hasNext: page + 1 < totalPages,
  hasPrevious: page > 0,
});

function backend(items = [recorded, split], allowed = true, totalPages = 1) {
  return vi.spyOn(api, "get").mockImplementation(async (url, config) => {
    if (url === "/identity/me/permissions")
      return {
        data: {
          roles: ["CUSTOMER"],
          permissions: allowed ? ["payment-installments:READ"] : [],
          dataScope: "OWN",
        },
      };
    if (url === "/installments/me/bank-transactions")
      return {
        data: pageOf(
          items,
          (config?.params as { page?: number } | undefined)?.page ?? 0,
          totalPages,
        ),
      };
    throw new Error(`unexpected GET ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("K10 bank transfer history", () => {
  it("renders rows, Vietnam time, the recorded chip and each receipt", async () => {
    backend();
    renderWithProviders(<BankTransferHistory />);
    const table = await screen.findByRole("table", { name: "Lịch sử chuyển khoản" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getAllByText("03/12/2026 10:15")).toHaveLength(2);
    expect(within(table).getAllByText("FT123456", { selector: "td" })).toHaveLength(2);
    const chips = within(table).getAllByText("Đã ghi nhận");
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip).toHaveAttribute("data-tone", "positive");
    expect(screen.getByText("PT-001")).toBeInTheDocument();
    expect(screen.getByText("PT-002")).toBeInTheDocument();
    expect(screen.getByText("HD-02 DOT 2")).toHaveAttribute("title", "HD-02 DOT 2");
    expect(screen.getByText("HD-02 DOT 2")).toHaveClass("truncate");
    expect(screen.getByText("Đợt 2 · HD-02 · SO-02")).toBeInTheDocument();
    expect(within(table).getAllByText(/250.000/)[0]).toHaveClass("text-right");
  });

  it("renders the short empty state", async () => {
    backend([]);
    renderWithProviders(<BankTransferHistory />);
    expect(await screen.findByText("Chưa có")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("sends order and installment filters to the own endpoint", async () => {
    const get = backend();
    renderWithProviders(<BankTransferHistory orderId="order-id" installmentId="installment-id" />);
    await screen.findByRole("table");
    expect(get).toHaveBeenCalledWith("/installments/me/bank-transactions", {
      params: { page: 0, size: 5, orderId: "order-id", installmentId: "installment-id" },
      signal: expect.anything(),
    });
  });

  it("pages using the URL and zero-based API parameters", async () => {
    const get = backend([recorded], true, 2);
    const onUrlUpdate = vi.fn();
    renderWithProviders(<BankTransferHistory />, { onUrlUpdate });
    await screen.findByRole("table");
    await userEvent.setup().click(screen.getByRole("button", { name: "Trang sau" }));
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith("/installments/me/bank-transactions", {
        params: { page: 1, size: 10 },
        signal: expect.anything(),
      }),
    );
    expect(onUrlUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ queryString: "?ckTrang=2" }),
    );
  });

  it("does not fetch or show history without permission", async () => {
    const get = backend([], false);
    const { container } = renderWithProviders(<BankTransferHistory />);
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(get).not.toHaveBeenCalledWith("/installments/me/bank-transactions", expect.anything());
    expect(container).toBeEmptyDOMElement();
  });
});
