import { describe, expect, it } from "vitest";

import {
  DELIVERY_FAILURE_CARD,
  deliveryFailureFeeText,
  deliveryFailureStateText,
} from "../delivery-failure-labels";
import { customerDeliveryFailureDtoSchema } from "../delivery-failure-schemas";
import { HOLD_REASON_LABEL, requestReason } from "../labels";
import { holdReasonSchema } from "../schemas";

const parse = (patch: Record<string, unknown>) =>
  customerDeliveryFailureDtoSchema.parse({
    // The schema takes the BE's ids only (`beId()`): a GUID, as a shipment's id is.
    shipmentId: "7d51f000-0000-4000-8000-000000000001",
    state: "AWAITING_DECISION",
    ...patch,
  });

describe("D58 §2.K — đơn giữ vì hàng giao chưa thành công", () => {
  it("holdReasonPublic AWAITING_DELIVERY_DECISION không còn rơi về 'đang xem xét'", () => {
    const reason = holdReasonSchema.parse("AWAITING_DELIVERY_DECISION");
    expect(reason).toBe("AWAITING_DELIVERY_DECISION");
    expect(HOLD_REASON_LABEL[reason]).toMatch(/giao lại hoặc huỷ phần chưa giao/);
    expect(requestReason("ON_HOLD", reason).help).toMatch(/Lần giao hàng chưa thành công/);
  });
});

describe("thẻ 'Giao hàng chưa thành công' (§3.6)", () => {
  it("chờ trả lời: hiện NGÀY CUỐI (decisionDueAt − 1 ngày); hàng còn đang về: không có hạn", () => {
    expect(deliveryFailureStateText(parse({ decisionDueAt: "2026-11-18T17:00:00Z" }))).toBe(
      DELIVERY_FAILURE_CARD.awaitingReply("18/11/2026"),
    );
    expect(deliveryFailureStateText(parse({}))).toBe(DELIVERY_FAILURE_CARD.inTransit);
  });

  it("sẽ giao lại: chuyến riêng / cùng đợt n", () => {
    expect(
      deliveryFailureStateText(
        parse({ state: "REDELIVERY_SCHEDULED", redeliveryMode: "OWN_TRIP" }),
      ),
    ).toBe(DELIVERY_FAILURE_CARD.ownTrip);
    expect(
      deliveryFailureStateText(
        parse({
          state: "REDELIVERY_SCHEDULED",
          redeliveryMode: "WITH_NEXT_BATCH",
          travelsWithBatchSeq: 3,
        }),
      ),
    ).toBe(DELIVERY_FAILURE_CARD.withBatch(3));
  });

  it("phí chỉ hiện khi BE trả (đã thu); vắng thì ẩn, không '0 đ'", () => {
    expect(deliveryFailureFeeText(parse({ state: "REDELIVERED" }), "VND")).toBeNull();
    expect(
      deliveryFailureFeeText(
        parse({ state: "REDELIVERED", redeliveryFeeTotal: 540000, redeliveryFeeTax: 40000 }),
        "VND",
      ),
    ).toMatch(/^Phí giao lại 540\.000/);
  });

  it("trạng thái lạ → không có dòng trạng thái (đọc dễ dãi)", () => {
    expect(deliveryFailureStateText(parse({ state: "TELEPORTED" }))).toBeNull();
    expect(deliveryFailureStateText(parse({ state: "RETURNED" }))).toBe(
      DELIVERY_FAILURE_CARD.returned,
    );
  });
});
