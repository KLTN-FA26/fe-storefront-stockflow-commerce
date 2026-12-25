import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BACKEND_FINAL_LABELS as FINAL } from "@/constants/backend-final-round";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { beOrderInstallments } from "@/lib/installments/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderPaymentCard } from "../components/order-payment-card";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

const orderWith = (over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({ ...beOrder, ...over });

const transfer = {
  installmentId: "6c7d8e9f-0000-4000-8000-000000000002",
  contractNumber: "HD-20261108-000007-1",
  orderNumber: "SO-20260907-000431",
  seq: 2,
  name: "Thanh toán sau giao",
  bankName: "Vietcombank",
  accountNumber: "0071000888999",
  accountName: "CONG TY TNHH STOCKFLOW",
  amountDue: 354_900,
  currency: "VND",
  reference: "HD-20261108-000007-1 DOT2",
  dueDate: "2026-10-01",
};

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("OrderPaymentCard", () => {
  it("lists the contract's installments with what each still owes", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: beOrderInstallments() });
    renderWithProviders(<OrderPaymentCard order={orderWith()} />);

    const list = await screen.findByRole("list", { name: "Các đợt thanh toán" });
    expect(get).toHaveBeenCalledWith(`/installments/me/orders/${orderId}`, expect.anything());
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText("Đợt 1 · Đặt cọc")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Đã thanh toán", { selector: "span" })).toBeInTheDocument();
    // Overdue is a flag: the DUE installment past its day reads "Quá hạn".
    expect(within(rows[1]!).getByText("Quá hạn")).toBeInTheDocument();
    expect(screen.getByText("Còn phải thanh toán").nextElementSibling).toHaveTextContent(
      /354\.900/,
    );
  });

  it("opens the installment due now with its transfer details, and only owing ones have any (SF-UX-29)", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockImplementation(async (url: string) =>
        url.endsWith("/transfer-instructions")
          ? { data: transfer }
          : { data: beOrderInstallments() },
      );
    const user = userEvent.setup();
    renderWithProviders(<OrderPaymentCard order={orderWith()} />);

    // The overdue installment 2 is open from the start; the paid deposit has no toggle at all.
    expect(await screen.findByText("HD-20261108-000007-1 DOT2")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      `/installments/me/${transfer.installmentId}/transfer-instructions`,
      expect.anything(),
    );
    const toggles = screen.getAllByRole("button", { name: /thông tin chuyển khoản/ });
    expect(toggles).toHaveLength(1);
    expect(toggles[0]).toHaveAttribute("aria-expanded", "true");

    await user.click(toggles[0]!);
    expect(screen.queryByText("HD-20261108-000007-1 DOT2")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Xem thông tin chuyển khoản/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("keeps an installment not due yet closed", async () => {
    const plan = beOrderInstallments();
    const notDue = plan.installments.map((installment) =>
      installment.status === "PAID"
        ? installment
        : { ...installment, status: "NOT_DUE", overdue: false },
    );
    vi.spyOn(api, "get").mockResolvedValue({ data: { ...plan, installments: notDue } });
    renderWithProviders(<OrderPaymentCard order={orderWith()} />);
    expect(
      await screen.findByRole("button", { name: /^Xem thông tin chuyển khoản/ }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("says the payments start with the contract, and shows the plan of the one sent to be signed", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(404, "INSTALLMENT_NOT_FOUND", "Order has no installments"),
    );
    renderWithProviders(
      <OrderPaymentCard
        order={orderWith({ status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" })}
        plan={[
          { seq: 1, name: "Đặt cọc", percent: 30, amount: 152_100, milestone: "ON_SIGNING" },
          {
            seq: 2,
            name: "Phần còn lại",
            percent: 70,
            amount: 354_900,
            milestone: "AFTER_DELIVERY",
          },
        ]}
      />,
    );

    expect(await screen.findByText(FINAL.scheduleInContract)).toBeInTheDocument();
    const [deposit, rest] = within(
      screen.getByRole("list", { name: "Lịch thanh toán" }),
    ).getAllByRole("listitem");
    expect(deposit).toHaveTextContent(/^Đợt 1 · khi ký hợp đồng · 30%/);
    expect(deposit).toHaveTextContent(/152\.100/);
    expect(rest).toHaveTextContent(/354\.900/);
    // Nothing is owed before both sides signed: no transfer to make, no installment to open.
    expect(screen.queryByRole("list", { name: "Các đợt thanh toán" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /thông tin chuyển khoản/ })).toBeNull();
  });

  it("asks for nothing on an order cancelled before it had a contract, and promises no schedule", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(404, "INSTALLMENT_NOT_FOUND", "Order has no installments"),
    );
    renderWithProviders(
      <OrderPaymentCard order={orderWith({ status: "CANCELLED", statusGroup: "CANCELLED" })} />,
    );
    expect(
      await screen.findByText("Đơn đã hủy, không có khoản nào phải thanh toán."),
    ).toBeInTheDocument();
    expect(screen.queryByText(FINAL.scheduleInContract)).not.toBeInTheDocument();
  });

  it("offers a retry when the schedule cannot be read", async () => {
    vi.spyOn(api, "get")
      .mockRejectedValueOnce(new ApiError(400, "UNSUPPORTED_PARAMETER", "bad id"))
      .mockResolvedValue({ data: beOrderInstallments() });
    const user = userEvent.setup();
    renderWithProviders(<OrderPaymentCard order={orderWith()} />);

    await user.click(await screen.findByRole("button", { name: /Thử lại/ }));
    expect(await screen.findByRole("list", { name: "Các đợt thanh toán" })).toBeInTheDocument();
  });
});

describe("OrderPaymentCard on a cancelled order (audit item 26)", () => {
  const cancelled = () => orderWith({ status: "CANCELLED", statusGroup: "CANCELLED" });
  const cancelledPlan = (over: Record<string, unknown> = {}) =>
    beOrderInstallments({
      paymentStatus: undefined,
      total: 0,
      paid: 10_000_000,
      outstanding: 0,
      ...over,
    });

  it("đơn hủy, mọi đợt hủy: hiện Quý khách đã thanh toán 10.000.000 ₫, không hiện Tổng theo hợp đồng / Còn phải thanh toán", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: cancelledPlan() });
    renderWithProviders(<OrderPaymentCard order={cancelled()} />);

    expect(await screen.findByText("Quý khách đã thanh toán")).toBeInTheDocument();
    expect(screen.getByText("Quý khách đã thanh toán").nextElementSibling).toHaveTextContent(
      /10\.000\.000/,
    );
    expect(screen.queryByText("Tổng có thuế GTGT")).not.toBeInTheDocument();
    expect(screen.queryByText("Còn phải thanh toán")).not.toBeInTheDocument();
    expect(
      screen.getByText("Đơn đã hủy nên các đợt chưa trả không còn phải thanh toán."),
    ).toBeInTheDocument();
  });

  it("đơn hủy, chưa trả đồng nào: không hiện dòng Quý khách đã thanh toán 0 ₫", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: cancelledPlan({ paid: 0 }) });
    renderWithProviders(<OrderPaymentCard order={cancelled()} />);

    expect(await screen.findByRole("heading", { name: "Thanh toán" })).toBeInTheDocument();
    expect(screen.queryByText("Quý khách đã thanh toán")).not.toBeInTheDocument();
    expect(screen.queryByText("Tổng có thuế GTGT")).not.toBeInTheDocument();
  });

  it("đơn hủy còn phí hủy chưa trả: vẫn hiện Còn phải thanh toán", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beOrderInstallments({ paymentStatus: "PARTIALLY_PAID", outstanding: 500_000 }),
    });
    renderWithProviders(<OrderPaymentCard order={cancelled()} />);

    expect(await screen.findByText("Còn phải thanh toán")).toBeInTheDocument();
    // What is left of the plan is no total of the order's: the slip beside it says that one.
    expect(screen.queryByText("Tổng có thuế GTGT")).not.toBeInTheDocument();
    expect(screen.queryByText(/không còn phải thanh toán/)).not.toBeInTheDocument();
  });

  it("the deposit paid before the order was called off: what was paid, and no total of what is left", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beOrderInstallments({ paymentStatus: "PAID", paid: 14_839_200, outstanding: 0 }),
    });
    renderWithProviders(<OrderPaymentCard order={cancelled()} />);

    expect(
      (await screen.findByText("Quý khách đã thanh toán")).nextElementSibling,
    ).toHaveTextContent("14.839.200");
    expect(screen.queryByText("Tổng có thuế GTGT")).not.toBeInTheDocument();
    expect(screen.queryByText("Còn phải thanh toán")).not.toBeInTheDocument();
  });

  it("đơn đang chạy: giữ ba dòng", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beOrderInstallments() });
    renderWithProviders(<OrderPaymentCard order={orderWith()} />);

    expect(await screen.findByText("Tổng có thuế GTGT")).toBeInTheDocument();
    expect(screen.getAllByText("Đã thanh toán", { selector: "dt" })[0]).toBeInTheDocument();
    expect(screen.getByText("Còn phải thanh toán")).toBeInTheDocument();
  });
});
