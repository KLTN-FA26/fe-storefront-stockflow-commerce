import { describe, expect, it } from "vitest";

import { installmentDtoSchema, installmentTitle } from "@/lib/installments";
import { beInstallment } from "@/lib/installments/__tests__/fixtures";

import { milestoneText } from "./milestone-text";

const row = (over: Record<string, unknown>) => installmentDtoSchema.parse(beInstallment(over));

describe("what stands under an installment's name", () => {
  it("says what an installment of the contract is tied to", () => {
    const before = {
      seq: 2,
      name: "Thanh toán",
      milestone: "BEFORE_DELIVERY",
      deliveryBatchSeq: 2,
    };
    expect(milestoneText(row(before))).toBe("Trước giao đợt 2");
    expect(milestoneText(row({ ...before, milestone: "AFTER_DELIVERY", dueDays: 30 }))).toBe(
      "Sau giao đợt 2 + 30 ngày",
    );
  });

  // "Phụ phí đổi địa điểm giao" over "Phí đổi địa chỉ" read as two fees.
  it.each([
    ["ADDRESS_CHANGE_FEE", "Phụ phí đổi địa điểm giao", "Phụ phí đổi địa điểm giao"],
    ["ADDRESS_CHANGE_FEE", "Address change fee", "Phụ phí đổi địa điểm giao"],
    ["FAILED_TRIP_FEE", "Phí giao lại hàng", "Phí giao lại hàng"],
    ["CANCELLATION_FEE", "Cancellation fee", "Phí hủy đơn"],
  ])("gives a fee one name only: %s, sent as %s", (milestone, name, title) => {
    const fee = row({ seq: 21, milestone, name });
    expect(installmentTitle(fee)).toBe(title);
    expect(milestoneText(fee)).toBeNull();
  });

  it("still says when a fee is owed where its name does not tell it", () => {
    const rest = {
      seq: 21,
      milestone: "CANCELLATION_FEE",
      name: "Fee lines of the batches closed",
    };
    expect(milestoneText(row(rest))).toBe("Khoản phải trả khi đóng phần còn lại");
  });
});
