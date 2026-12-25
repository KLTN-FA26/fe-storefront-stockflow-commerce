import { describe, expect, it } from "vitest";

import { beReturn, ORDER_LINE_ID } from "@/lib/returns/__tests__/fixtures";
import { customerReturnDtoSchema } from "@/lib/returns/schemas";

import { claimsOf, returnToSend, sendBackText } from "../order-claims";
import { orderStanding } from "../order-standing";
import { orderOf } from "./delivery-fixtures";

const SHIPMENT = "7d51f000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-25T03:00:00Z");

const order = orderOf({
  status: "DELIVERED",
  statusGroup: "DELIVERED",
  deliveryState: "DELIVERED",
  deliveryFailures: [],
  lines: [{ ...orderOf().lines[0], lineId: ORDER_LINE_ID, cartons: 5, unitsPerCarton: 2 }],
  shipments: [
    {
      shipmentId: SHIPMENT,
      shipmentCode: "SH-1",
      status: "DELIVERED",
      outcomeAt: "2026-12-23T03:00:00Z",
      deliveredAt: "2026-12-23T03:00:00Z",
      lines: [{ orderLineId: ORDER_LINE_ID, sku: "CUP", quantity: 10, returnableQuantity: 10 }],
    },
  ],
});
const request = (over: Record<string, unknown> = {}) =>
  customerReturnDtoSchema.parse(beReturn({ orderId: order.orderId, ...over }));

describe("a return that waits for its goods", () => {
  it("is what the cover says and asks for: how much, and until when", () => {
    const waiting = request({
      status: "AWAITING_RETURN",
      returnDeadline: "2027-01-04T17:00:00Z",
    });
    const send = returnToSend([waiting], order)!;
    expect(send).toMatchObject({ id: waiting.id, by: "2027-01-04" });
    expect(sendBackText(send)).toMatch(
      /^Gửi \d+ (thùng|cái) trả về kho chậm nhất ngày 04\/01\/2027\.$/,
    );
    expect(
      orderStanding(order, {
        contract: null,
        step: { kind: "sendBack", request: send },
        delivery: null,
      }),
    ).toEqual({ state: "Chờ gửi hàng về", says: [sendBackText(send)] });
  });

  it("is none once the goods are back", () => {
    expect(returnToSend([request({ status: "COMPLETED" })], order)).toBeNull();
  });
});

describe("what a delivery says of claims", () => {
  it("names the last day while one can be made", () => {
    expect(claimsOf(order, [], 7, NOW).get("SH-1")).toBe("Báo hàng lỗi đến hết 30/12/2026.");
  });

  it("says that one was made, also of a delivery whose days are over", () => {
    const made = request({ shipmentId: SHIPMENT });
    expect(claimsOf(order, [made], 7, new Date("2027-02-01T03:00:00Z")).get("SH-1")).toBe(
      "Đã có yêu cầu trả hàng.",
    );
    expect(claimsOf(order, [], 7, new Date("2027-02-01T03:00:00Z")).size).toBe(0);
  });
});
