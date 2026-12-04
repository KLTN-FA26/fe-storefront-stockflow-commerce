import { describe, expect, it } from "vitest";

import {
  cartonSurchargeFeeText,
  chargesShipping,
  cartonSurchargeLineText,
  quoteBreakdownFees,
  quoteFeeLabel,
} from "./quote-fees";

const money = (amount: number) => `${amount} đ`;
const count = (value: number) => String(value);

describe("quote fee names (pricing plan 2026-12-03 §4)", () => {
  it("names the carton surcharge on its own, not 'Phí khác'", () => {
    expect(quoteFeeLabel("CARTON_SURCHARGE")).toBe("Phụ phí theo thùng");
    expect(quoteFeeLabel("SHIPPING_FEE")).toBe("Phí vận chuyển");
    expect(quoteFeeLabel("SOMETHING_NEW")).toBe("Phí khác");
  });

  it("says a surcharge fee as price per carton × cartons — reason", () => {
    const fee = {
      kind: "CARTON_SURCHARGE",
      cartonSurchargePerCarton: 3000,
      cartons: 50,
      reason: " Đóng thùng riêng ",
    };
    expect(cartonSurchargeFeeText(fee, money, count)).toBe(
      "3000 đ/thùng × 50 thùng · Đóng thùng riêng",
    );
    expect(cartonSurchargeFeeText({ ...fee, cartons: null, reason: null }, money, count)).toBe(
      "3000 đ/thùng",
    );
    expect(cartonSurchargeFeeText({ ...fee, kind: "PLATE_FEE" }, money, count)).toBeNull();
    expect(
      cartonSurchargeFeeText({ kind: "CARTON_SURCHARGE", reason: "x" }, money, count),
    ).toBeNull();
  });

  it("says a line's surcharge as 'Phụ phí x đ/thùng · lý do'", () => {
    expect(
      cartonSurchargeLineText(
        { cartonSurchargePerCarton: 3000, cartonSurchargeReason: "Đóng thùng riêng" },
        money,
      ),
    ).toBe("Phụ phí 3000 đ/thùng · Đóng thùng riêng");
    expect(cartonSurchargeLineText({}, money)).toBeNull();
  });

  it("gives the money breakdown each fee's name and a surcharge's detail", () => {
    expect(
      quoteBreakdownFees(
        [
          { id: "a", kind: "SHIPPING_FEE", amount: 1000 },
          { kind: "CARTON_SURCHARGE", amount: 150000, cartonSurchargePerCarton: 3000, cartons: 50 },
        ],
        money,
        count,
      ),
    ).toEqual([
      { id: "a", label: "Phí vận chuyển", amount: 1000, detail: null },
      {
        id: "CARTON_SURCHARGE-1",
        label: "Phụ phí theo thùng",
        amount: 150000,
        detail: "3000 đ/thùng × 50 thùng",
      },
    ]);
  });
});

describe("chargesShipping (BE FeeKind)", () => {
  it("counts only a SHIPPING_FEE above zero, never a carton surcharge", () => {
    expect(chargesShipping([{ kind: "CARTON_SURCHARGE", amount: 150000 }])).toBe(false);
    expect(chargesShipping([{ kind: "SHIPPING_FEE", amount: 0 }])).toBe(false);
    expect(chargesShipping([{ kind: "SHIPPING_FEE", amount: 2000000 }])).toBe(true);
  });
});
