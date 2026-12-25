import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { MyInstallmentRow } from "./my-installment-row";

const paper = "Phiếu xác nhận thanh toán XNTT-260908-7A8B00-1.pdf";
const receipt = {
  receiptId: "7a8b0000-0000-4000-8000-000000000001",
  reference: "FT26251000001",
  receivedOn: "2026-09-08",
  amount: 152_100,
  status: "RECORDED",
  recordedAt: "2026-09-08T03:00:00Z",
};

/** Which papers were saved, by the name the BE gives them. */
let saved: string[] = [];
beforeEach(() => {
  signIn();
  saved = [];
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:paper"), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

function show(over: Record<string, unknown> = {}) {
  const installment = installmentDtoSchema.parse(beInstallment(over));
  const mine = `/installments/me/${installment.installmentId}`;
  const get = vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === mine) return { data: { ...beInstallment(over), receipts: [receipt] } };
    if (url === `${mine}/receipts/${receipt.receiptId}/confirmation`)
      return {
        data: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
        headers: {
          "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(paper)}`,
        },
      };
    throw new ApiError(404, "NOT_FOUND", url);
  });
  renderWithProviders(
    <ul>
      <MyInstallmentRow installment={installment} />
    </ul>,
  );
  return get;
}

// Document 5c: every receipt that paid an installment has a payment confirmation of its own.
describe("what paid an installment", () => {
  it("is read once asked for, each receipt with its confirmation to download", async () => {
    const get = show();
    const user = userEvent.setup();
    expect(get).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Các lần đã thanh toán" }));

    const list = await screen.findByRole("list", { name: "Các khoản đã thanh toán" });
    expect(within(list).getByText(receipt.reference)).toBeInTheDocument();
    await user.click(
      within(list).getByRole("button", {
        name: `Tải phiếu xác nhận thanh toán ${receipt.reference}`,
      }),
    );
    await vi.waitFor(() => expect(saved).toEqual([paper]));
  });

  it("is not offered where nothing was paid", () => {
    show({ paidAmount: 0, outstanding: 152_100, status: "DUE" });
    expect(screen.queryByRole("button", { name: /đã thanh toán/ })).not.toBeInTheDocument();
  });
});
