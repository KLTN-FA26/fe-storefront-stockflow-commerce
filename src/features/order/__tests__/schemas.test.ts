import { describe, expect, it } from "vitest";
import { z } from "zod";

import { formatMoney } from "@/lib/format/money";

import { describeError } from "../errors";
import {
  cancelOrderInputSchema,
  cancellationFormSchema,
  cancellationResultDtoSchema,
  orderCardDtoSchema,
  orderDtoSchema,
  isValidOrderId,
  orderPageDtoSchema,
} from "../schemas";
import { beCard, beOrder, bePage } from "./fixtures";

describe("order list schema follows BE CustomerOrderCardResponse / PageResponse", () => {
  it("parses a real card: no lines, a line count, one customer-facing status group", () => {
    const parsed = orderCardDtoSchema.parse(beCard);
    expect(parsed).toMatchObject({
      orderNumber: "SO-20260907-000431",
      status: "CONFIRMED",
      statusGroup: "CONFIRMED",
      total: 507000,
      lineCount: 2,
      deliveryState: "NOT_SHIPPED",
    });
    expect(parsed).not.toHaveProperty("lines");
  });

  it("parses a whole /orders/me page", () => {
    const page = orderPageDtoSchema.parse(bePage());
    expect(page.items).toHaveLength(1);
    expect(page).toMatchObject({ page: 0, totalElements: 1, hasNext: false });
  });

  it("reads currency as BE's plain string: a code this FE does not list still parses", () => {
    expect(orderCardDtoSchema.parse({ ...beCard, currency: "EUR" }).currency).toBe("EUR");
    expect(orderDtoSchema.safeParse({ ...beOrder, currency: "EUR" }).success).toBe(true);
    expect(formatMoney(1000, "XYZ")).toContain("XYZ");
  });

  it("accepts a card whose deliveryState is absent (NON_NULL)", () => {
    const { deliveryState: _omit, ...card } = beCard;
    expect(orderCardDtoSchema.safeParse(card).success).toBe(true);
  });

  it("parses a status or group the FE does not know yet as UNKNOWN instead of failing the page", () => {
    const parsed = orderCardDtoSchema.parse({
      ...beCard,
      status: "SOMETHING_NEW",
      statusGroup: "SOMETHING_NEWER",
      deliveryState: "LOST_IN_SPACE",
    });
    expect(parsed).toMatchObject({
      status: "UNKNOWN",
      statusGroup: "UNKNOWN",
      deliveryState: "UNKNOWN",
    });
    expect(
      orderPageDtoSchema.safeParse(bePage({ items: [beCard, { ...beCard, status: "X" }] })).success,
    ).toBe(true);
  });

  it("still rejects a missing or non-string status", () => {
    const { status: _status, ...withoutStatus } = beCard;
    expect(orderCardDtoSchema.safeParse(withoutStatus).success).toBe(false);
    expect(orderCardDtoSchema.safeParse({ ...beCard, status: 3 }).success).toBe(false);
  });

  it("rejects a total that is not a number and the legacy totalAmount/lines shape", () => {
    expect(orderCardDtoSchema.safeParse({ ...beCard, total: "507000" }).success).toBe(false);
    const { total: _total, lineCount: _count, ...rest } = beCard;
    expect(orderCardDtoSchema.safeParse({ ...rest, totalAmount: 507000, lines: [] }).success).toBe(
      false,
    );
  });

  it("requires the PageResponse paging flags", () => {
    expect(orderPageDtoSchema.safeParse(bePage()).success).toBe(true);
    const { hasNext: _omit, ...withoutHasNext } = bePage();
    expect(orderPageDtoSchema.safeParse(withoutHasNext).success).toBe(false);
  });
});

describe("order detail schema follows BE CustomerOrderDetailResponse", () => {
  it("parses a real response with address, hold reason and contact data absent", () => {
    const parsed = orderDtoSchema.parse(beOrder);
    expect(parsed.shippingAddress).toBeUndefined();
    expect(parsed.holdReasonPublic).toBeUndefined();
    expect(parsed.lines[0]?.designSnapshotId).toBeUndefined();
    expect(parsed.lines[1]?.production).toEqual({ state: "IN_PROGRESS", goodQuantity: 0 });
    expect(parsed.timeline?.map((entry) => entry.statusGroup)).toEqual([
      "AWAITING_PAYMENT",
      "CONFIRMED",
    ]);
  });

  it("reads the shipments' lines with their returnable units and names (WF-05 TH-1)", () => {
    const S1 = "5e000000-0000-4000-8000-000000000001";
    const parsed = orderDtoSchema.parse({
      ...beOrder,
      lines: beOrder.lines.map((line) => ({
        ...line,
        productName: "Cốc sứ",
        variantName: "11 oz",
      })),
      shipments: [
        {
          shipmentId: S1,
          shipmentCode: "SO-20261002-000436-S1",
          status: "DELIVERED",
          packageCount: 1,
          outcomeAt: "2026-11-02T03:00:00Z",
          lines: [
            {
              orderLineId: beOrder.lines[0]!.lineId,
              sku: beOrder.lines[0]!.sku,
              quantity: 2,
              returnableQuantity: 1,
              productName: "Cốc sứ",
              variantName: "11 oz",
            },
          ],
        },
        // The shipment the BE makes up for an order that left as a whole: no id, no code, no names.
        {
          status: "DELIVERED",
          packageCount: 0,
          lines: [{ orderLineId: beOrder.lines[0]!.lineId, quantity: 2, returnableQuantity: 0 }],
        },
      ],
    });
    expect(parsed.lines[0]).toMatchObject({ productName: "Cốc sứ", variantName: "11 oz" });
    expect(parsed.shipments?.[0]?.lines?.[0]).toMatchObject({
      returnableQuantity: 1,
      productName: "Cốc sứ",
    });
    expect(parsed.shipments?.[1]?.shipmentId).toBeUndefined();
    expect(parsed.shipments?.[1]?.lines?.[0]?.productName).toBeUndefined();
  });

  it("accepts a shipping address without line2/postalCode", () => {
    const shippingAddress = {
      recipientName: "Nguyễn Hoài Nam",
      phone: "+84908111222",
      line1: "12 Nguyễn Huệ",
      wardCode: "26734",
      wardName: "Phường Sài Gòn",
      provinceCode: "79",
      provinceName: "Thành phố Hồ Chí Minh",
      countryCode: "VN",
    };
    expect(orderDtoSchema.parse({ ...beOrder, shippingAddress }).shippingAddress).toEqual(
      shippingAddress,
    );
  });

  it("parses statuses the FE does not know yet as UNKNOWN, in the order and in its timeline", () => {
    const parsed = orderDtoSchema.parse({
      ...beOrder,
      status: "SOMETHING_NEW",
      statusGroup: "SOMETHING_NEWER",
      timeline: [
        { status: "SOMETHING_NEW", statusGroup: "SOMETHING_NEWER", occurredAt: beOrder.placedAt },
      ],
    });
    expect(parsed).toMatchObject({ status: "UNKNOWN", statusGroup: "UNKNOWN" });
    expect(parsed.timeline?.[0]).toMatchObject({ status: "UNKNOWN", statusGroup: "UNKNOWN" });
  });

  it("rejects a total that is not a number and the staff OrderResponse field totalAmount", () => {
    expect(orderDtoSchema.safeParse({ ...beOrder, total: "507000" }).success).toBe(false);
    const { total: _omit, ...legacy } = beOrder;
    expect(orderDtoSchema.safeParse({ ...legacy, totalAmount: 507000 }).success).toBe(false);
  });

  it("turns a contract failure into a customer message, not the raw zod issues", () => {
    const result = orderDtoSchema.safeParse({ ...beOrder, total: "507000" });
    expect(result.success).toBe(false);
    const message = describeError(result.error);
    expect(message).toContain("Dữ liệu trả về không đúng định dạng");
    expect(message).not.toContain("invalid_value");
    expect(result.error).toBeInstanceOf(z.ZodError);
  });
});

describe("order detail schema reads production, hold and timeline enums tolerantly", () => {
  it("parses what is reported for a held order with a printed line", () => {
    const parsed = orderDtoSchema.parse({
      ...beOrder,
      holdReasonPublic: "AWAITING_CREDIT_APPROVAL",
    });
    expect(parsed.holdReasonPublic).toBe("AWAITING_CREDIT_APPROVAL");
    expect(parsed.lines[1]?.production?.state).toBe("IN_PROGRESS");
  });

  it("turns values newer than the FE into UNKNOWN instead of failing the order", () => {
    const parsed = orderDtoSchema.parse({
      ...beOrder,
      holdReasonPublic: "SOMETHING_NEW",
      lines: [
        {
          ...beOrder.lines[1],
          production: { state: "PAUSED", goodQuantity: 3 },
        },
      ],
      timeline: [
        {
          status: "CANCELLED",
          statusGroup: "CANCELLED",
          occurredAt: beOrder.placedAt,
          reasonCode: "WEATHER",
        },
      ],
    });
    expect(parsed.holdReasonPublic).toBe("UNKNOWN");
    expect(parsed.lines[0]?.production?.state).toBe("UNKNOWN");
    expect(parsed.timeline?.[0]?.reasonCode).toBe("UNKNOWN");
  });

  it("ignores the payment fields an older BE sent: payment lives on the installments (4B-10)", () => {
    const parsed = orderDtoSchema.parse({
      ...beOrder,
      paymentTerm: "DEPOSIT",
      payment: { status: "PARTIALLY_PAID", paidAmount: 100000 },
    });
    expect(parsed).not.toHaveProperty("payment");
    expect(parsed).not.toHaveProperty("paymentTerm");
  });

  it("still rejects a line whose production is not an object", () => {
    expect(
      orderDtoSchema.safeParse({
        ...beOrder,
        lines: [{ ...beOrder.lines[0], production: "DONE" }],
      }).success,
    ).toBe(false);
  });
});

describe("cancellation schemas follow BE CancelOrderRequest / CancellationResultResponse", () => {
  const orderId = beOrder.orderId;

  it("drops a blank note and keeps a trimmed one", () => {
    expect(cancelOrderInputSchema.parse({ orderId, note: "  " }).note).toBeUndefined();
    expect(cancelOrderInputSchema.parse({ orderId, note: " lý do " }).note).toBe("lý do");
  });

  it("requires a note for OTHER, and nothing else", () => {
    expect(cancelOrderInputSchema.safeParse({ orderId, reasonCode: "OTHER" }).success).toBe(false);
    expect(
      cancelOrderInputSchema.safeParse({ orderId, reasonCode: "OTHER", note: "x" }).success,
    ).toBe(true);
    expect(
      cancelOrderInputSchema.safeParse({ orderId, reasonCode: "DUPLICATE_ORDER" }).success,
    ).toBe(true);
  });

  it("limits the note to the BE's 1000 characters", () => {
    expect(cancelOrderInputSchema.safeParse({ orderId, note: "x".repeat(1000) }).success).toBe(
      true,
    );
    expect(cancelOrderInputSchema.safeParse({ orderId, note: "x".repeat(1001) }).success).toBe(
      false,
    );
  });

  it("only offers the form the reasons a customer can honestly give", () => {
    expect(
      cancellationFormSchema.safeParse({ reasonCode: "SUSPECTED_FRAUD", note: "" }).success,
    ).toBe(false);
    expect(
      cancellationFormSchema.safeParse({ reasonCode: "CUSTOMER_REQUEST", note: "" }).success,
    ).toBe(true);
    const other = cancellationFormSchema.safeParse({ reasonCode: "OTHER", note: " " });
    expect(other.success).toBe(false);
  });

  it("reads CANCELLED and REQUESTED, and a result newer than the FE as UNKNOWN", () => {
    const requestId = "c4a1ce11-0000-4000-8000-000000000001";
    expect(cancellationResultDtoSchema.parse({ result: "CANCELLED" })).toEqual({
      result: "CANCELLED",
    });
    expect(cancellationResultDtoSchema.parse({ result: "REQUESTED", requestId })).toEqual({
      result: "REQUESTED",
      requestId,
    });
    expect(cancellationResultDtoSchema.parse({ result: "QUEUED" }).result).toBe("UNKNOWN");
    expect(cancellationResultDtoSchema.safeParse({}).success).toBe(false);
  });
});

describe("order ids the dev BE really sends (no RFC version/variant bits)", () => {
  const id = "e5c50b95-014a-18a3-7a2b-5fd7a1dcb8ed";
  it("parses cards and the detail with such ids, and opens the order page for them", async () => {
    const { beCard, beOrder } = await import("./fixtures");
    expect(orderCardDtoSchema.safeParse({ ...beCard, orderId: id }).success).toBe(true);
    const lines = beOrder.lines.map((line) => ({
      ...line,
      lineId: id,
      designSnapshotId: "d2738a4c-38f0-d893-b2d5-349038e4bb20",
    }));
    expect(orderDtoSchema.safeParse({ ...beOrder, orderId: id, lines }).success).toBe(true);
    expect(cancellationResultDtoSchema.shape.requestId.safeParse(id).success).toBe(true);
    expect(isValidOrderId(id)).toBe(true);
    expect(isValidOrderId("not-an-order")).toBe(false);
  });
});

describe("order detail: allowedActions (SCRUM-190)", () => {
  it("reads a damaged allowedActions flag as false instead of failing the order", () => {
    const parsed = orderDtoSchema.parse({ ...beOrder, allowedActions: { cancel: "yes" } });
    expect(parsed.allowedActions).toEqual({
      cancel: false,
      requestCancellation: false,
    });
  });
});
