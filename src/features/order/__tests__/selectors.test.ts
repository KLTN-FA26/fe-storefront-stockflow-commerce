import { describe, expect, it } from "vitest";

import {
  customerTimeline,
  invoiceEmptyLabel,
  orderItemsSummary,
  orderLineName,
} from "../selectors";
import type { OrderTimelineEntry } from "../types";

const at = (hour: number) => `2026-10-07T0${hour}:00:00Z`;
const entry = (
  status: OrderTimelineEntry["status"],
  statusGroup: OrderTimelineEntry["statusGroup"],
  hour: number,
  reasonCode?: OrderTimelineEntry["reasonCode"],
): OrderTimelineEntry => ({
  status,
  statusGroup,
  occurredAt: at(hour),
  ...(reasonCode ? { reasonCode } : {}),
});

describe("customerTimeline", () => {
  it("keeps the BE order (oldest first) and one step per customer-facing group", () => {
    const steps = customerTimeline([
      entry("PENDING_PAYMENT", "AWAITING_PAYMENT", 1),
      entry("CONFIRMED", "CONFIRMED", 2),
      entry("READY_TO_FULFILL", "PREPARING", 3),
      entry("IN_FULFILMENT", "PREPARING", 4),
      entry("SHIPPED", "SHIPPING", 5),
    ]);
    expect(steps.map((s) => s.statusGroup)).toEqual([
      "AWAITING_PAYMENT",
      "CONFIRMED",
      "PREPARING",
      "SHIPPING",
    ]);
    // The step shows when the group was entered, not when it last changed.
    expect(steps[2]?.occurredAt).toBe(at(3));
  });

  it("never merges UNKNOWN groups: they are not known to mean the same thing", () => {
    const steps = customerTimeline([
      entry("UNKNOWN", "UNKNOWN", 1),
      entry("UNKNOWN", "UNKNOWN", 2),
    ]);
    expect(steps).toHaveLength(2);
  });

  it("keeps a group that comes back later (ON_HOLD, released, ON_HOLD again)", () => {
    const steps = customerTimeline([
      entry("CONFIRMED", "CONFIRMED", 1),
      entry("ON_HOLD", "UNDER_REVIEW", 2),
      entry("CONFIRMED", "CONFIRMED", 3),
    ]);
    expect(steps.map((s) => s.statusGroup)).toEqual(["CONFIRMED", "UNDER_REVIEW", "CONFIRMED"]);
  });

  it("keeps the reason code of the cancellation step", () => {
    const [step] = customerTimeline([entry("CANCELLED", "CANCELLED", 1, "OUT_OF_STOCK")]);
    expect(step?.reasonCode).toBe("OUT_OF_STOCK");
  });

  it("is empty without a timeline (NON_NULL omits it)", () => {
    expect(customerTimeline(undefined)).toEqual([]);
    expect(customerTimeline(null)).toEqual([]);
  });
});

describe("orderItemsSummary (UI/UX 27/11 sf-06)", () => {
  it("names the first item and how many more", () => {
    expect(orderItemsSummary({ firstItemName: "Ly giấy in logo", lineCount: 1 })).toBe(
      "Ly giấy in logo",
    );
    expect(orderItemsSummary({ firstItemName: "Ly giấy in logo", lineCount: 3 })).toBe(
      "Ly giấy in logo và 2 sản phẩm khác",
    );
  });

  it("falls back to the line count while the BE sends no first item", () => {
    expect(orderItemsSummary({ lineCount: 2 })).toBe("2 mặt hàng");
    expect(orderItemsSummary({ firstItemName: null, lineCount: 2 })).toBe("2 mặt hàng");
    expect(orderItemsSummary({ firstItemName: "  ", lineCount: 1 })).toBe("1 mặt hàng");
  });
});

describe("orderLineName (UX round 3, K8): a name first, the SKU code second", () => {
  it("leads with the design, else the product and its variant", () => {
    expect(orderLineName({ designName: "Ly logo xanh", productName: "Ly giấy 12oz" })).toBe(
      "Ly logo xanh",
    );
    expect(orderLineName({ productName: "Ly giấy 12oz", variantName: "Xanh" })).toBe(
      "Ly giấy 12oz (Xanh)",
    );
    expect(orderLineName({ designName: " ", productName: "Ly giấy 12oz" })).toBe("Ly giấy 12oz");
  });

  it("is null when the BE names neither, so the SKU code is the only label", () => {
    expect(orderLineName({ variantName: "Xanh" })).toBeNull();
    expect(orderLineName({})).toBeNull();
  });
});

describe("invoiceEmptyLabel (owner 04/12: a short label, no notes)", () => {
  it("says the invoice is being issued once a delivery succeeded", () => {
    expect(invoiceEmptyLabel({ deliveryState: "DELIVERED" })).toBe("Đang phát hành");
    expect(invoiceEmptyLabel({ deliveryState: "PARTIALLY_DELIVERED" })).toBe("Đang phát hành");
    expect(invoiceEmptyLabel({ deliveryState: "PARTIALLY_RETURNED" })).toBe("Đang phát hành");
    expect(
      invoiceEmptyLabel({
        deliveryState: "DELIVERY_FAILED",
        shipments: [
          { shipmentId: "a", status: "DELIVERY_FAILED" },
          { shipmentId: "b", status: "DELIVERED" },
        ],
      }),
    ).toBe("Đang phát hành");
  });

  it("says there is no invoice while no delivery succeeded", () => {
    expect(invoiceEmptyLabel({ deliveryState: "NOT_SHIPPED" })).toBe("Chưa có hoá đơn");
    expect(
      invoiceEmptyLabel({
        deliveryState: "DELIVERY_FAILED",
        shipments: [{ shipmentId: "a", status: "DELIVERY_FAILED" }],
      }),
    ).toBe("Chưa có hoá đơn");
    expect(
      invoiceEmptyLabel({
        deliveryState: "IN_TRANSIT",
        shipments: [{ shipmentId: "a", status: "HANDED_OVER" }],
      }),
    ).toBe("Chưa có hoá đơn");
  });
});
