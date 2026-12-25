import { describe, expect, it } from "vitest";

import {
  DELIVERY_FAILURE_CARD,
  deliveryFailureFeeText,
  deliveryFailureStateText,
  lastDayToAnswer,
} from "../delivery-failure-labels";
import { HOLD_REASON_LABEL, requestReason } from "../labels";
import { holdReasonSchema } from "../schemas";
import { failureOf } from "./delivery-fixtures";

const said = (over: Record<string, unknown>) =>
  deliveryFailureStateText(failureOf({ replyDueOn: null, ...over }));

describe("D58 §2.K — đơn giữ vì hàng giao chưa thành công", () => {
  it("holdReasonPublic AWAITING_DELIVERY_DECISION không còn rơi về 'đang xem xét'", () => {
    const reason = holdReasonSchema.parse("AWAITING_DELIVERY_DECISION");
    expect(reason).toBe("AWAITING_DELIVERY_DECISION");
    expect(HOLD_REASON_LABEL[reason]).toMatch(/giao lại hoặc hủy phần chưa giao/);
    expect(requestReason("ON_HOLD", reason).help).toMatch(/Lần giao hàng chưa thành công/);
  });
});

describe("the last day to answer (GT-4)", () => {
  it("is the day the BE names, else the day before the one it stops waiting", () => {
    expect(lastDayToAnswer(failureOf())).toBe("2026-12-31");
    expect(
      lastDayToAnswer(failureOf({ replyDueOn: null, decisionDueAt: "2026-11-18T17:00:00Z" })),
    ).toBe("2026-11-18");
    expect(lastDayToAnswer(failureOf({ replyDueOn: null }))).toBeNull();
  });
});

describe("what is said of a failed delivery (17 §4.15, §5.7)", () => {
  it("open: write to us how to go on, and by when to answer; never whose fault it was or what was noted inside", () => {
    const text = deliveryFailureStateText(
      failureOf({ replyDueOn: "2026-12-17", faultGroup: "CUSTOMER", basisNote: "nội bộ" }),
    );
    expect(text).toMatch(/^Quý khách nhắn cho chúng tôi cách xử lý: giao lại/);
    expect(text).toMatch(/Quý khách trả lời chậm nhất ngày 17\/12\/2026\.$/);
    expect(text).not.toMatch(/nội bộ|lỗi của/);
  });

  it.each([
    [
      { state: "REDELIVERY", decision: "REDELIVER_WITH_NEXT_BATCH", travelsWithBatchSeq: 3 },
      "Sẽ giao lại cùng đợt 3.",
    ],
    [{ state: "REDELIVERY", decision: "REDELIVER_SEPARATE" }, "Sẽ giao lại bằng một chuyến riêng."],
    [
      { state: "REDELIVERY", decision: "REDELIVER_NEW_ADDRESS" },
      "Sẽ giao lại tới địa chỉ mới theo phụ lục đổi địa chỉ.",
    ],
    [
      { state: "CANCELLED", decision: "TERMINATE" },
      "Phần chưa giao của đơn đã được chấm dứt theo thỏa thuận hai bên.",
    ],
  ])("says how what was agreed goes on: %o", (failure, text) => {
    expect(said(failure)).toBe(text);
  });

  it("reads the cases of before as well: the last day once the goods are back, no day before that", () => {
    const back = said({ state: "AWAITING_DECISION", decisionDueAt: "2026-11-18T17:00:00Z" });
    expect(back).toBe(DELIVERY_FAILURE_CARD.awaitingReply("18/11/2026"));
    expect(said({ state: "AWAITING_DECISION" })).toBe("Hàng đang trên đường về kho.");
    expect(said({ state: "REDELIVERY_SCHEDULED", redeliveryMode: "OWN_TRIP" })).toBe(
      DELIVERY_FAILURE_CARD.ownTrip,
    );
    expect(
      said({
        state: "REDELIVERY_SCHEDULED",
        redeliveryMode: "WITH_NEXT_BATCH",
        travelsWithBatchSeq: 3,
      }),
    ).toBe(DELIVERY_FAILURE_CARD.withBatch(3));
    expect(said({ state: "RETURNED" })).toBe(DELIVERY_FAILURE_CARD.returned);
  });

  it("says nothing of a state it does not know", () => {
    expect(said({ state: "TELEPORTED" })).toBeNull();
  });

  it("names the fee only once it was charged: absent is not '0 ₫'", () => {
    expect(deliveryFailureFeeText(failureOf({ state: "REDELIVERED" }), "VND")).toBeNull();
    expect(
      deliveryFailureFeeText(
        failureOf({ state: "REDELIVERED", redeliveryFeeTotal: 540000, redeliveryFeeTax: 40000 }),
        "VND",
      ),
    ).toMatch(/^Phí giao lại 540\.000/);
  });
});
