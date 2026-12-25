/** P8 (hợp đồng API P8 §C; 15 §4.5, §5.2; TT-11, TT-19): số phải trả khách, lựa chọn hoàn / khoản trừ. */
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import {
  canChoosePayable,
  creditableAmount,
  payableChoiceInputSchema,
  payableErrorText,
  knownPayableSourceText,
  payableSourceText,
  payableStandingText,
} from "../payables";
import { customerPayableDtoSchema, orderRefundDtoSchema } from "../schemas";

const REDUCTION_ID = "9a9a9a9a-0000-4000-8000-000000000001";
const bePayable = (over: Record<string, unknown> = {}) => ({
  payableId: "7b7b7b7b-0000-4000-8000-000000000001",
  orderId: "0b7d3c1e-0000-4000-8000-000000000001",
  orderNumber: "SO-20260907-000431",
  sourceKind: "REDUCTION",
  sourceLabel: "REDUCTION",
  sourceId: REDUCTION_ID,
  amount: 120_000,
  cancelled: false,
  createdAt: "2026-12-12T03:00:00Z",
  canChooseCredit: true,
  version: 0,
  ...over,
});
const payable = (over: Record<string, unknown> = {}) =>
  customerPayableDtoSchema.parse(bePayable(over));
const money = (amount: number) => `${amount}đ`;

describe("schemas", () => {
  it("đọc phần hoàn có 4 số và các số phải trả; BE cũ không gửi vẫn đọc được", () => {
    const refund = orderRefundDtoSchema.parse({
      orderId: "o-1",
      currency: "VND",
      refundStatus: "PENDING",
      refundable: 300_000,
      refunded: 100_000,
      credited: 50_000,
      remaining: 150_000,
      payables: [bePayable({ choiceSource: "CUSTOMER", chosenByName: "x" })],
      credits: [],
    });
    expect(refund.credited).toBe(50_000);
    expect(refund.payables?.[0]?.choice).toBeUndefined();
    // Khách không nhận tên người ghi lựa chọn.
    expect(JSON.stringify(refund)).not.toContain("chosenByName");
    const old = orderRefundDtoSchema.parse({
      orderId: "o-1",
      currency: "VND",
      refundStatus: "NONE",
      refundable: 0,
      refunded: 0,
      remaining: 0,
    });
    expect(old.payables).toBeUndefined();
  });
});

describe("chọn hoàn / giữ làm khoản trừ (TT-11)", () => {
  it("chỉ chọn được khi còn hiệu lực, chưa thành khoản trừ và đơn còn phải hoàn", () => {
    expect(canChoosePayable(payable())).toBe(true);
    expect(canChoosePayable(payable({ choice: "REFUND" }))).toBe(true);
    expect(canChoosePayable(payable({ choice: "CREDIT" }))).toBe(false);
    expect(canChoosePayable(payable({ cancelled: true }))).toBe(false);
    expect(canChoosePayable(payable({ canChooseCredit: false }))).toBe(false);
  });

  it("chưa chọn đọc là mặc định hoàn; khoản trừ nói mã và cách đổi ý", () => {
    expect(payableStandingText(payable(), money)).toBe("Chưa chọn, mặc định là hoàn tiền.");
    expect(
      payableStandingText(
        payable({ choice: "CREDIT", creditCode: "KT-000123", creditedAmount: 80_000 }),
        money,
      ),
    ).toBe(
      "Đã giữ 80000đ làm khoản trừ (mã KT-000123). Muốn đổi lại thành hoàn tiền, Quý khách nhắn cho chúng tôi.",
    );
    expect(
      payableStandingText(payable({ choice: "REFUND", choiceSource: "SALES" }), money),
    ).toMatch(/^Nhân viên kinh doanh đã ghi/);
    expect(payableStandingText(payable({ cancelled: true }), money)).toBe(
      "Số tiền này không còn phải trả cho Quý khách.",
    );
  });

  it("giữ làm khoản trừ tối đa phần đơn còn phải hoàn (TT-19)", () => {
    expect(creditableAmount(payable(), { remaining: 80_000 })).toBe(80_000);
    expect(creditableAmount(payable(), { remaining: 500_000 })).toBe(120_000);
    expect(creditableAmount(payable(), { remaining: -1 })).toBe(0);
  });

  it("form chỉ nhận một lựa chọn khác lựa chọn hiện tại", () => {
    expect(payableChoiceInputSchema(null).safeParse({ choice: "" }).success).toBe(false);
    expect(payableChoiceInputSchema(null).parse({ choice: "CREDIT" })).toEqual({
      choice: "CREDIT",
    });
    expect(payableChoiceInputSchema("REFUND").safeParse({ choice: "REFUND" }).success).toBe(false);
  });

  it("nguồn đọc bằng lời khách; nguồn lạ có câu chung", () => {
    expect(payableSourceText(payable())).toBe("Bớt phần giao thiếu");
    expect(
      payableSourceText(payable({ sourceKind: "SETTLEMENT", sourceLabel: "ORDER_CANCELLED" })),
    ).toBe("Hủy đơn");
    expect(payableSourceText(payable({ sourceKind: "NEW", sourceLabel: "NEW" }))).toBe(
      "Số tiền phải trả Quý khách",
    );
    // GT-44: phí giao lại bị hủy khi rút quyết định giao lại.
    expect(
      payableSourceText(payable({ sourceKind: "FEE_CANCELLED", sourceLabel: "FEE_CANCELLED" })),
    ).toBe("Phí giao lại được hủy");
    // Khoản trừ ở danh sách: chỉ có sourceKind; nguồn chung không nói được gì.
    expect(knownPayableSourceText({ sourceKind: "FEE_CANCELLED", sourceLabel: null })).toBe(
      "Phí giao lại được hủy",
    );
    expect(knownPayableSourceText({ sourceKind: "SETTLEMENT", sourceLabel: null })).toBeNull();
  });
});

describe("lỗi khi chọn — tiếng Việt theo mã và lý do", () => {
  const refused = (reason: string) =>
    new ApiError(409, "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED", "en", undefined, "c-1", { reason });
  it("theo details.reason", () => {
    expect(payableErrorText(refused("ALREADY_CREDIT"))).toMatch(/đã được giữ làm khoản trừ/);
    expect(payableErrorText(refused("CANCELLED"))).toBe(
      "Số tiền này không còn phải trả cho Quý khách.",
    );
    expect(payableErrorText(refused("NOTHING_TO_REFUND"))).toMatch(/không còn tiền phải hoàn/);
    expect(payableErrorText(refused("NEW"))).toMatch(/Không ghi được lựa chọn/);
  });
  it("số không có, bản ghi vừa đổi; mã khác để nơi gọi dùng câu chung", () => {
    expect(payableErrorText(new ApiError(404, "CUSTOMER_PAYABLE_NOT_FOUND", "en"))).toMatch(
      /Không tìm thấy số tiền này/,
    );
    expect(payableErrorText(new ApiError(409, "OPTIMISTIC_LOCK", "en"))).toMatch(
      /vừa được cập nhật/,
    );
    expect(payableErrorText(new ApiError(500, "INTERNAL", "en"))).toBeNull();
    expect(payableErrorText(new Error("x"))).toBeNull();
  });
});
