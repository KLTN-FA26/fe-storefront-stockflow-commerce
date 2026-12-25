import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { CreditLine } from "./credit-line";

const CUSTOMER_ID = "5a1f6f0e-3c36-4e0e-9a43-2b0f0d6a1c33";
/** BE CreditPositionResponse as GET /orders/credit-position/me sends it (NON_NULL). */
const position = (over: Record<string, unknown> = {}) => ({
  customerId: CUSTOMER_ID,
  creditLimit: 50_000_000,
  creditTermDays: 30,
  exposure: 12_000_000,
  availableCredit: 38_000_000,
  currency: "VND",
  hasOverdue: false,
  overdueAmount: 0,
  ...over,
});
/** A customer the shop has given no credit: the BE leaves its three figures out. */
const noCredit = (over: Record<string, unknown>) => {
  const { creditLimit: _l, creditTermDays: _d, availableCredit: _a, ...rest } = position(over);
  return rest;
};
/** The position at GET /orders/credit-position/me. */
const answer = (data: unknown) => vi.spyOn(api, "get").mockResolvedValue({ data });

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("CreditLine (account page, SFCREDIT; kltn-docs 15 §4.3)", () => {
  it("shows what is left, what is owed, the limit and the days to pay", async () => {
    answer(position());
    renderWithProviders(<CreditLine />);

    expect(await screen.findByRole("heading", { name: "Công nợ" })).toBeInTheDocument();
    expect(screen.getByText("Còn dùng được").nextElementSibling).toHaveTextContent(/38\.000\.000/);
    expect(screen.getByText(/^Đang nợ/)).toHaveTextContent(/12\.000\.000/);
    expect(screen.getByText(/^Hạn mức/)).toHaveTextContent(/50\.000\.000/);
    expect(screen.getByRole("img", { name: "Đã dùng 24% hạn mức" })).toBeInTheDocument();
    expect(screen.getByText(/Trả trong 30 ngày sau khi giao hàng/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/orders/credit-position/me", expect.anything());
  });

  it("warns while an installment is overdue, with the amount and the oldest due day", async () => {
    answer(
      position({
        creditLimit: 1_000_000,
        exposure: 1_000_000,
        availableCredit: 0,
        hasOverdue: true,
        overdueAmount: 400_000,
        oldestOverdueDueDate: "2026-10-01",
      }),
    );
    renderWithProviders(<CreditLine />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Trong công nợ có 400\.000.* quá hạn từ 01\/10\/2026\./);
    // No internal step (who approves) is told to the customer, and the way to pay is one tap away.
    expect(alert).not.toHaveTextContent(/kế toán/);
    expect(alert).toHaveTextContent("Hợp đồng mới được gửi sau khi khoản này được thanh toán.");
    expect(screen.getByRole("link", { name: "Chuyển khoản" })).toHaveAttribute(
      "href",
      "/account/payments",
    );
  });

  it("says the part paid on signing is not in what is owed, next to an exposure of 0 (sf-03)", async () => {
    answer(
      position({
        exposure: 0,
        availableCredit: 50_000_000,
        hasOverdue: true,
        overdueAmount: 7_048_620,
        oldestOverdueDueDate: "2026-11-17",
      }),
    );
    renderWithProviders(<CreditLine />);

    expect(await screen.findByText(/^Đang nợ/)).toHaveTextContent(/Đang nợ 0/);
    expect(screen.getByText(/không gồm đợt trả khi ký hợp đồng/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/7\.048\.620/);
  });

  it("tells a customer with neither credit nor anything owed that they have none (handoff A3)", async () => {
    answer(noCredit({ exposure: 0 }));
    renderWithProviders(<CreditLine />);

    expect(await screen.findByText("Quý khách chưa có hạn mức công nợ.")).toBeInTheDocument();
    expect(screen.queryByText(/Đang nợ/)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows what a customer without credit still owes, without a limit or a zero-limit warning", async () => {
    answer(noCredit({ exposure: 250_000 }));
    renderWithProviders(<CreditLine />);

    expect((await screen.findByText("Đang nợ")).nextElementSibling).toHaveTextContent(/250\.000/);
    expect(screen.getByText("Quý khách chưa có hạn mức công nợ.")).toBeInTheDocument();
    expect(screen.queryByText("Còn dùng được")).not.toBeInTheDocument();
    expect(screen.queryByText("Hạn mức công nợ của Quý khách là 0 ₫.")).not.toBeInTheDocument();
  });

  it("says every contract paying after delivery is reviewed first when the limit is zero", async () => {
    answer(position({ creditLimit: 0, availableCredit: 0, exposure: 0 }));
    renderWithProviders(<CreditLine />);

    expect(await screen.findByText("Hạn mức công nợ của Quý khách là 0 ₫.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).not.toHaveTextContent(/kế toán|nhân viên/);
  });

  it("shows nothing while the position cannot be loaded", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(403, "FORBIDDEN", "Không có quyền"));
    const { container } = renderWithProviders(<CreditLine />);

    await vi.waitFor(() => expect(api.get).toHaveBeenCalled());
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("shows nothing on a contract error rather than wrong figures", async () => {
    answer(position({ exposure: "lots" }));
    const { container } = renderWithProviders(<CreditLine />);

    await vi.waitFor(() => expect(api.get).toHaveBeenCalled());
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
