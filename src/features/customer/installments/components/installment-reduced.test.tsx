import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";

import { MyInstallmentRow } from "./my-installment-row";

/** audit r2 money L-5: đợt đã được giảm (đóng phần còn lại, hàng trả / hoàn về) nói rõ số đã giảm. */
const reduced = installmentDtoSchema.parse(
  beInstallment({
    amount: 75_600_000,
    paidAmount: 0,
    reducedAmount: 37_800_000,
    outstanding: 37_800_000,
    status: "DUE",
    milestone: "AFTER_DELIVERY",
  }),
);
const plain = installmentDtoSchema.parse(beInstallment({ reducedAmount: 0 }));

describe("installment rows — reducedAmount", () => {
  it("shows “Đã giảm” beside the whole amount only when the installment was reduced", () => {
    const { rerender } = render(
      <ul>
        <MyInstallmentRow installment={reduced} />
      </ul>,
    );
    expect(screen.getByText("Đã giảm").nextElementSibling).toHaveTextContent(/37\.800\.000/);
    expect(screen.getByText("Cả đợt").nextElementSibling).toHaveTextContent(/75\.600\.000/);
    rerender(
      <ul>
        <MyInstallmentRow installment={plain} />
      </ul>,
    );
    expect(screen.queryByText("Đã giảm")).not.toBeInTheDocument();
  });
});
