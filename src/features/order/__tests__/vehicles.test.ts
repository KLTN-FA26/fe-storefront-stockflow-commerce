import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { DELIVERY_FAILURE_REASON_LABEL } from "@/lib/domain/delivery-labels";

import { getOrderVehicles } from "../api";
import { deliveryFailureReasonSchema } from "../order-line-schemas";
import { orderVehiclesDtoSchema } from "../schemas";
import { customerMilestones } from "../selectors";
import { beTrips } from "./delivery-fixtures";
import { orderId } from "./fixtures";

/** An old trip (BE #569): an outside carrier's waybill, milestones typed by the Warehouse Manager. */
const oldTrip = {
  loadCode: "LD-20261110-0001",
  carrierName: "Vận tải Minh Phát",
  waybillNo: "MP-998877",
  vehiclePlate: "51C-123.45",
  handedOverAt: "2026-11-10T03:00:00Z",
  milestones: [{ milestone: "PICKED_UP", at: "2026-11-10T04:00:00Z" }],
  shipments: [{ shipmentCode: "SH-0001", status: "HANDED_OVER" }],
};

afterEach(() => vi.restoreAllMocks());

describe("the vehicles of an order (GET /fulfillment/orders/me/{id}/vehicles)", () => {
  it("are read from the customer's endpoint", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: [oldTrip] });
    const [vehicle] = await getOrderVehicles(orderId);
    expect(get).toHaveBeenCalledWith(`/fulfillment/orders/me/${orderId}/vehicles`, {});
    expect(vehicle).toMatchObject({ carrierName: "Vận tải Minh Phát", waybillNo: "MP-998877" });
  });

  it("may leave fields out, and a milestone newer than this FE does not fail the page", () => {
    const [vehicle] = orderVehiclesDtoSchema.parse([
      { loadCode: "LD-1", milestones: [{ milestone: "TELEPORTED", at: "2026-11-10T04:00:00Z" }] },
    ]);
    expect(vehicle?.carrierName).toBeUndefined();
    expect(vehicle?.milestones?.[0]?.milestone).toBe("UNKNOWN");
  });

  it("keep which shipment arrived, and never tell the customer of the way back (17 BR-27)", () => {
    const [vehicle] = orderVehiclesDtoSchema.parse(beTrips);
    expect(vehicle?.milestones?.[1]).toMatchObject({
      milestone: "ARRIVED",
      shipmentCode: "SH-0001",
    });
    expect(customerMilestones(vehicle!).map(({ milestone }) => milestone)).toEqual([
      "DEPARTED",
      "ARRIVED",
    ]);
  });

  it("count the cartons taken and not taken; an older BE leaves the counts out", () => {
    const [vehicle] = orderVehiclesDtoSchema.parse(beTrips);
    expect(vehicle?.shipments?.[0]).toMatchObject({ receivedCartons: 37, notReceivedCartons: 3 });
    const [bare] = orderVehiclesDtoSchema.parse([oldTrip]);
    expect(bare?.shipments?.[0]?.receivedCartons).toBeUndefined();
  });

  it("break the contract when they are no list", () => {
    expect(() => orderVehiclesDtoSchema.parse({ not: "a list" })).toThrow();
  });
});

it("a vehicle that broke down is a reason of its own, in words for the customer", () => {
  expect(deliveryFailureReasonSchema.parse("VEHICLE_ISSUE")).toBe("VEHICLE_ISSUE");
  expect(DELIVERY_FAILURE_REASON_LABEL.VEHICLE_ISSUE).toBe("Xe giao hàng gặp sự cố trên đường");
});
