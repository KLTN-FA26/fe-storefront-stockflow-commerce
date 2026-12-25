import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import type { InstallmentTransfer } from "@/lib/installments";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { InstallmentTransferSection } from "../transfer-instructions";
import { TransferLines } from "../transfer-paper";

const INSTALLMENT_ID = "7c1f6f0e-3c36-4e0e-9a43-2b0f0d6a1c11";
const transfer: InstallmentTransfer = {
  installmentId: INSTALLMENT_ID,
  contractNumber: "HD-20261108-000007-1",
  orderNumber: "SO-20261108-000007",
  seq: 1,
  name: "Đặt cọc",
  bankName: "Vietcombank",
  accountNumber: "0071000888999",
  accountName: "CONG TY TNHH STOCKFLOW",
  amountDue: 3_750_000,
  currency: "VND",
  reference: "HD-20261108-000007-1 DOT1",
  dueDate: "2026-11-20",
};

/** userEvent.setup() installs its own clipboard stub; this one replaces it for the test. */
function clipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("TransferLines", () => {
  it("shows the account, the transfer content, the amount due and the due day beside their names", () => {
    renderWithProviders(<TransferLines transfer={transfer} />);

    const beside = (label: string) => screen.getByText(label).nextElementSibling;
    expect(beside("Ngân hàng")).toHaveTextContent("Vietcombank");
    expect(beside("Số tài khoản")).toHaveTextContent("0071000888999");
    expect(beside("Chủ tài khoản")).toHaveTextContent("CONG TY TNHH STOCKFLOW");
    expect(beside("Nội dung")).toHaveTextContent("HD-20261108-000007-1 DOT1");
    expect(beside("Số tiền")).toHaveTextContent(/3\.750\.000/);
    expect(beside("Hạn thanh toán")).toHaveTextContent("20/11/2026");
  });

  it("leaves the due day out when the installment has none (before delivery)", () => {
    renderWithProviders(<TransferLines transfer={{ ...transfer, dueDate: null }} />);
    expect(screen.queryByText("Hạn thanh toán")).not.toBeInTheDocument();
  });

  it("draws the VietQR when the BE sends one, and says what happens after the transfer", () => {
    const { unmount } = renderWithProviders(
      <TransferLines transfer={{ ...transfer, vietQr: "00020101021238570010A000000727" }} />,
    );
    expect(screen.getByRole("img", { name: "Mã VietQR chuyển khoản" })).toBeInTheDocument();
    // Its pages (order, "Thanh toán") re-read what is due by themselves.
    expect(screen.getByText(/trang này tự ghi nhận/)).toBeInTheDocument();
    unmount();
    renderWithProviders(<TransferLines transfer={transfer} />);
    expect(screen.queryByRole("img", { name: "Mã VietQR chuyển khoản" })).not.toBeInTheDocument();
  });

  it("copies the amount as plain digits for a bank app", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    clipboard(writeText);
    renderWithProviders(<TransferLines transfer={transfer} />);

    await user.click(screen.getByRole("button", { name: "Sao chép số tiền" }));
    expect(writeText).toHaveBeenCalledWith("3750000");
  });

  it("copies the account number and the transfer content", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    clipboard(writeText);
    renderWithProviders(<TransferLines transfer={transfer} />);

    await user.click(screen.getByRole("button", { name: "Sao chép số tài khoản" }));
    await user.click(screen.getByRole("button", { name: "Sao chép nội dung chuyển khoản" }));
    expect(writeText).toHaveBeenNthCalledWith(1, "0071000888999");
    expect(writeText).toHaveBeenNthCalledWith(2, "HD-20261108-000007-1 DOT1");
  });
});

describe("InstallmentTransferSection", () => {
  it("asks the customer's own installment endpoint and shows the answer on a slip that already lies there", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: transfer });
    renderWithProviders(<InstallmentTransferSection installmentId={INSTALLMENT_ID} />);

    expect(screen.getByRole("region", { name: "Phiếu chuyển khoản" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải phiếu chuyển khoản" })).toBeInTheDocument();
    expect(await screen.findByText("0071000888999")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      `/installments/me/${INSTALLMENT_ID}/transfer-instructions`,
      expect.anything(),
    );
  });

  it("tells the customer whom to ask when the shop has no account set up (503)", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(503, "TRANSFER_INSTRUCTIONS_UNAVAILABLE", "unavailable"),
    );
    renderWithProviders(<InstallmentTransferSection installmentId={INSTALLMENT_ID} />);

    expect(await screen.findByText("Chưa có thông tin chuyển khoản.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nhắn cho chúng tôi" })).toHaveAttribute(
      "href",
      "/chat/new",
    );
    expect(screen.queryByRole("button", { name: /Thử lại/ })).not.toBeInTheDocument();
  });

  it("says nothing is left to transfer when the installment was paid meanwhile (409)", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(409, "INSTALLMENT_NOT_PAYABLE", "paid"));
    renderWithProviders(<InstallmentTransferSection installmentId={INSTALLMENT_ID} />);

    expect(await screen.findByText("Đợt này không cần chuyển thêm tiền.")).toBeInTheDocument();
  });

  it("offers a retry after another failure", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockRejectedValueOnce(new ApiError(400, "UNSUPPORTED_PARAMETER", "bad id"))
      .mockResolvedValue({ data: transfer });
    const user = userEvent.setup();
    renderWithProviders(<InstallmentTransferSection installmentId={INSTALLMENT_ID} />);

    await user.click(await screen.findByRole("button", { name: /Thử lại/ }));
    await waitFor(() => expect(screen.getByText("0071000888999")).toBeInTheDocument());
    expect(get).toHaveBeenCalledTimes(2);
  });
});
