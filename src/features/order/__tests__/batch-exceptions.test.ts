import { describe, expect, it } from "vitest";

import { BATCH_EXCEPTION_META, batchExceptionsOf } from "../batch-exceptions";
import { deliveryFailureStateText } from "../delivery-failure-labels";
import { customerDeliveryFailureDtoSchema } from "../delivery-failure-schemas";

const failure = (patch: Record<string, unknown>) =>
  customerDeliveryFailureDtoSchema.parse({ state: "OPEN", deliveryBatchSeq: 1, ...patch });

describe("nhãn đợt giao 'Giao thất bại' / 'Giao thiếu' (17 §5.2, §5.5)", () => {
  it("ca chưa đóng (kể cả chờ khách hẹn lại) → đợt 'Giao thất bại'; ca đã đóng → không", () => {
    const flags = batchExceptionsOf(
      [
        failure({}),
        failure({ state: "AWAITING_CUSTOMER", deliveryBatchSeq: 2 }),
        failure({ state: "REDELIVERED", deliveryBatchSeq: 3 }),
      ],
      [],
    );
    expect(flags.get(1)).toEqual([BATCH_EXCEPTION_META.failed]);
    expect(flags.get(2)).toEqual([BATCH_EXCEPTION_META.failed]);
    expect(flags.has(3)).toBe(false);
  });
  it("thẻ giao thiếu chờ chọn / chờ Sale → 'Giao thiếu'; đã thực hiện → không", () => {
    const flags = batchExceptionsOf(
      [],
      [
        { status: "SENT", deliveryBatchSeq: 1 },
        { status: "EXECUTED", deliveryBatchSeq: 2 },
      ],
    );
    expect(flags.get(1)).toEqual([BATCH_EXCEPTION_META.shortfall]);
    expect(flags.has(2)).toBe(false);
  });
});

describe("thẻ 'Giao hàng chưa thành công' theo ca P7 (17 §4.15)", () => {
  it("OPEN: Sale sẽ liên hệ + hạn trả lời; không có nhóm lỗi / căn cứ", () => {
    const text = deliveryFailureStateText(
      failure({ replyDueOn: "2026-12-17", faultGroup: "CUSTOMER", basisNote: "nội bộ" }),
    );
    expect(text).toMatch(/Sale sẽ liên hệ/);
    expect(text).toMatch(/17\/12\/2026/);
    expect(text).not.toMatch(/nội bộ|Do khách/);
  });
  it("giao lại theo quyết định; giữ hàng chờ khách; chấm dứt", () => {
    expect(
      deliveryFailureStateText(
        failure({
          state: "REDELIVERY",
          decision: "REDELIVER_WITH_NEXT_BATCH",
          travelsWithBatchSeq: 3,
        }),
      ),
    ).toBe("Sẽ giao lại cùng đợt 3.");
    expect(
      deliveryFailureStateText(failure({ state: "REDELIVERY", decision: "REDELIVER_NEW_ADDRESS" })),
    ).toMatch(/địa chỉ mới/);
    expect(deliveryFailureStateText(failure({ state: "AWAITING_CUSTOMER" }))).toMatch(
      /giữ ở kho chờ bạn nhận/,
    );
    expect(
      deliveryFailureStateText(failure({ state: "CANCELLED", decision: "TERMINATE" })),
    ).toMatch(/chấm dứt/);
  });
});
