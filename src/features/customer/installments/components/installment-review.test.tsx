import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";
import { MyInstallmentRow } from "./my-installment-row";

// The order page shows its installments with the same row (batch 2), so one row covers both pages.
describe("installment review facts", () => {
  const row = (overrides: Record<string, unknown>, onOpenChange = vi.fn()) => {
    const installment = installmentDtoSchema.parse(
      beInstallment({
        status: "DUE",
        paidAmount: 0,
        outstanding: 30_000_000,
        receivedUnderReview: 21_000_000,
        ...overrides,
      }),
    );
    return (
      <ul>
        <MyInstallmentRow
          installment={installment}
          withTransfer
          open={false}
          onOpenChange={onOpenChange}
        />
      </ul>
    );
  };

  it.each(["DUE", "NOT_DUE", "PARTIALLY_PAID"])(
    "shows received money without blocking transfer for %s",
    async (status) => {
      const change = vi.fn();
      render(row({ status }, change));
      expect(screen.getByText(/^Đã nhận 21\.000\.000.*đang kiểm$/)).toBeInTheDocument();
      await userEvent
        .setup()
        .click(screen.getByRole("button", { name: /^(Xem thông tin chuyển khoản|Chuyển khoản)/ }));
      expect(change).toHaveBeenCalledWith(true);
    },
  );

  it.each([
    { receivedUnderReview: undefined },
    { receivedUnderReview: null },
    { receivedUnderReview: 0 },
    { status: "PAID", outstanding: 0 },
    { status: "CANCELLED", outstanding: 0 },
    { outstanding: 0 },
  ])("hides review facts for %j", (overrides) => {
    render(row(overrides));
    expect(screen.queryByText(/đang kiểm/)).not.toBeInTheDocument();
  });
});
