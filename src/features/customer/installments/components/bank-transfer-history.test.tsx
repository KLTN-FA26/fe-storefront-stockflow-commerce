import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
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

const unfold = async (name: string) =>
  userEvent.setup().click(await screen.findByRole("button", { name, expanded: false }));

describe("K10 bank transfer history", () => {
  it("says how many there are, and unfolds each one's time in Vietnam, what it paid and its receipt", async () => {
    backend();
    renderWithProviders(<BankTransferHistory />);
    await unfold("Lịch sử chuyển khoản (2)");
    const list = screen.getByRole("list", { name: "Lịch sử chuyển khoản" });
    const [first, second] = [...list.children].map((row) => within(row as HTMLElement));
    expect(list.children).toHaveLength(2);
    expect(first!.getByText("03/12/2026 10:15")).toBeInTheDocument();
    expect(first!.getByText(/250\.000/)).toBeInTheDocument();
    expect(first!.getByText("Đợt 1 · Đặt cọc · Đơn SO-01")).toBeInTheDocument();
    expect(first!.getByText("HD-01 DOT 1 · FT123456")).toBeInTheDocument();
    expect(first!.getByText("Phiếu thu PT-001")).toBeInTheDocument();
    // One transfer that settled two installments names both.
    expect(second!.getByText("Đợt 1 · Đặt cọc · Đơn SO-01")).toBeInTheDocument();
    expect(second!.getByText("Đợt 2 · Đặt cọc · Đơn SO-02")).toBeInTheDocument();
  });

  it("calls a fee by its name alone: no contract lists an installment 21", async () => {
    const fee = { ...recorded, installmentSeq: 21, installmentName: "Cancellation fee" };
    const moved = { ...split.matchedInstallments[0]!, installmentSeq: 22 };
    backend([
      fee,
      {
        ...split,
        matchedInstallments: [
          { ...moved, installmentName: "Phụ phí đổi địa điểm giao" },
          // The rest of an installment goes by the number of the one it was cut from.
          { ...moved, installmentSeq: 41, installmentName: "Đặt cọc - phần còn lại" },
        ],
      },
    ]);
    renderWithProviders(<BankTransferHistory />);
    await unfold("Lịch sử chuyển khoản (2)");
    expect(screen.getByText("Phí hủy đơn · Đơn SO-01")).toBeInTheDocument();
    expect(screen.getByText("Phụ phí đổi địa điểm giao · Đơn SO-01")).toBeInTheDocument();
    expect(screen.getByText("Đợt 1 · Đặt cọc - phần còn lại · Đơn SO-01")).toBeInTheDocument();
    expect(screen.queryByText(/Đợt 2/)).not.toBeInTheDocument();
  });

  it("is not there while it holds nothing", async () => {
    const get = backend([]);
    const { container } = renderWithProviders(<BankTransferHistory />);
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith("/installments/me/bank-transactions", expect.anything()),
    );
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("pages using the URL and zero-based API parameters", async () => {
    const get = backend([recorded], true, 2);
    const onUrlUpdate = vi.fn();
    renderWithProviders(<BankTransferHistory />, { onUrlUpdate });
    await unfold("Lịch sử chuyển khoản (2)");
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

  it("is unfolded for an address that names one of its pages", async () => {
    backend([recorded], true, 2);
    renderWithProviders(<BankTransferHistory />, { searchParams: "?ckTrang=2" });
    expect(await screen.findByRole("list", { name: "Lịch sử chuyển khoản" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeEnabled();
  });

  it("offers to read it again when it could not be read", async () => {
    const answer = backend([recorded]).getMockImplementation()!;
    let down = true;
    vi.spyOn(api, "get").mockImplementation(async (url, config) => {
      if (url === "/installments/me/bank-transactions" && down)
        throw new ApiError(400, "BAD_REQUEST", "down");
      return answer(url, config);
    });
    renderWithProviders(<BankTransferHistory />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Chưa tải được lịch sử chuyển khoản",
    );
    down = false;
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByRole("button", { name: "Lịch sử chuyển khoản (1)" }),
    ).toBeInTheDocument();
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
