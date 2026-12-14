import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { deliveryFailureLabel } from "@/lib/domain/delivery-labels";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { getOrderVehicles } from "../api";
import { OrderVehiclesCard } from "../components/order-vehicles-card";
import { deliveryFailureReasonSchema } from "../order-line-schemas";
import { orderVehiclesDtoSchema } from "../schemas";
import { customerMilestones, orderHasSeveralShipments } from "../selectors";
import { orderId } from "./fixtures";

/** An old trip (BE #569): an outside carrier's waybill, milestones typed by the Warehouse Manager. */
const vehicle = {
  loadCode: "LD-20261110-0001",
  carrierName: "Vận tải Minh Phát",
  waybillNo: "MP-998877",
  vehiclePlate: "51C-123.45",
  handedOverAt: "2026-11-10T03:00:00Z",
  milestones: [
    { milestone: "PICKED_UP", at: "2026-11-10T04:00:00Z" },
    { milestone: "IN_TRANSIT", at: "2026-11-10T06:00:00Z" },
  ],
  shipments: [{ shipmentCode: "SH-0001", status: "HANDED_OVER" }],
};

/** A trip of the company's own vehicle (Part 4): trip code, no carrier / waybill, the driver's milestones. */
const trip = {
  loadCode: "SFC-HCM-261211-001-4",
  vehiclePlate: "51C-628.14",
  handedOverAt: "2026-12-11T01:00:00Z",
  milestones: [
    { milestone: "DEPARTED", at: "2026-12-11T01:30:00Z" },
    { milestone: "ARRIVED", at: "2026-12-11T03:00:00Z", shipmentCode: "SH-0002" },
    { milestone: "RETURNED", at: "2026-12-11T06:00:00Z" },
  ],
  shipments: [{ shipmentCode: "SH-0002", status: "DELIVERED" }],
};

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("order vehicles API + schema", () => {
  it("calls the fulfillment customer endpoint and parses the vehicles", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: [vehicle] });
    const result = await getOrderVehicles(orderId);
    expect(get).toHaveBeenCalledWith(`/fulfillment/orders/me/${orderId}/vehicles`, {});
    expect(result[0]).toMatchObject({ carrierName: "Vận tải Minh Phát", waybillNo: "MP-998877" });
  });

  it("accepts omitted fields and maps an unknown milestone to UNKNOWN", () => {
    const [v] = orderVehiclesDtoSchema.parse([
      { loadCode: "LD-1", milestones: [{ milestone: "TELEPORTED", at: "2026-11-10T04:00:00Z" }] },
    ]);
    expect(v?.carrierName).toBeUndefined();
    expect(v?.milestones?.[0]?.milestone).toBe("UNKNOWN");
  });

  it("keeps the shipment code of ARRIVED; drops RETURNED from what the customer sees (17 BR-27)", () => {
    const [v] = orderVehiclesDtoSchema.parse([trip]);
    expect(v?.milestones?.[1]).toMatchObject({ milestone: "ARRIVED", shipmentCode: "SH-0002" });
    expect(customerMilestones(v ?? { milestones: [] }).map((m) => m.milestone)).toEqual([
      "DEPARTED",
      "ARRIVED",
    ]);
  });

  it("names the shipment on 'Đã tới nơi' only when the order travels as several shipments", () => {
    const parsed = orderVehiclesDtoSchema.parse([trip, vehicle]);
    expect(orderHasSeveralShipments(parsed.slice(0, 1))).toBe(false);
    expect(orderHasSeveralShipments(parsed)).toBe(true);
  });

  it("Part 5: reads DELIVERED_WITH_EXCEPTIONS with the cartons taken / not taken; an older BE omits the counts", () => {
    const [v] = orderVehiclesDtoSchema.parse([
      {
        ...trip,
        shipments: [
          {
            shipmentCode: "SH-0002",
            status: "DELIVERED_WITH_EXCEPTIONS",
            receivedCartons: 8,
            notReceivedCartons: 2,
          },
          { shipmentCode: "SH-0003", status: "DELIVERED_WITH_EXCEPTIONS" },
        ],
      },
    ]);
    expect(v?.shipments?.[0]).toMatchObject({
      status: "DELIVERED_WITH_EXCEPTIONS",
      receivedCartons: 8,
      notReceivedCartons: 2,
    });
    expect(v?.shipments?.[1]?.receivedCartons).toBeUndefined();
  });

  it("VEHICLE_ISSUE is a known failure reason with a customer label", () => {
    expect(deliveryFailureReasonSchema.parse("VEHICLE_ISSUE")).toBe("VEHICLE_ISSUE");
    expect(deliveryFailureLabel("VEHICLE_ISSUE")).toBe("Xe giao hàng gặp sự cố trên đường");
  });

  it("rejects a malformed payload (contract break)", () => {
    expect(() => orderVehiclesDtoSchema.parse({ not: "a list" })).toThrow();
  });
});

describe("OrderVehiclesCard", () => {
  it("is headed 'Theo dõi giao hàng' (17 BR-27), the words the order page's status step leads to", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: [vehicle] });
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(await screen.findByRole("heading", { name: "Theo dõi giao hàng" })).toBeInTheDocument();
  });

  it("an old trip keeps its carrier, waybill and the old milestone labels, plus the trip code", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: [vehicle, { ...vehicle, loadCode: "LD-2", waybillNo: "MP-2", vehiclePlate: "51D-1" }],
    });
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(await screen.findByText("Xe 1")).toBeInTheDocument();
    expect(screen.getByText("Xe 2")).toBeInTheDocument();
    expect(screen.getByText("LD-20261110-0001")).toBeInTheDocument();
    expect(screen.getAllByText("Vận tải Minh Phát")).toHaveLength(2);
    expect(screen.getByText("MP-998877")).toBeInTheDocument();
    expect(screen.getByText("51C-123.45")).toBeInTheDocument();
    expect(screen.getAllByText("Đã lấy hàng")).toHaveLength(2);
    // "Đang giao" is both the old milestone and the shipment's status
    expect(screen.getAllByText("Đang giao").length).toBeGreaterThanOrEqual(2);
  });

  it("a trip of the company's vehicle: trip code, 'Xe đã rời kho', 'Đã tới nơi'; never 'Về kho'; no carrier / waybill rows", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: [trip] });
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(await screen.findByText("SFC-HCM-261211-001-4")).toBeInTheDocument();
    const journey = within(screen.getByRole("list", { name: "Hành trình" }));
    expect(journey.getAllByRole("listitem").map((item) => item.firstChild?.textContent)).toEqual([
      "Xe đã rời kho",
      "Đã tới nơi",
    ]);
    expect(screen.queryByText(/Về kho/)).not.toBeInTheDocument();
    expect(screen.queryByText("Mã vận đơn:")).not.toBeInTheDocument();
    expect(screen.queryByText("Hãng vận chuyển:")).not.toBeInTheDocument();
  });

  it("'Đã tới nơi' names the shipment when the order has several shipments", async () => {
    const two = {
      ...trip,
      milestones: [
        ...trip.milestones,
        { milestone: "ARRIVED", at: "2026-12-11T04:00:00Z", shipmentCode: "SH-0003" },
      ],
      shipments: [...trip.shipments, { shipmentCode: "SH-0003", status: "HANDED_OVER" }],
    };
    vi.spyOn(api, "get").mockResolvedValue({ data: [two] });
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(await screen.findByText("Đã tới nơi · SH-0002")).toBeInTheDocument();
    expect(screen.getByText("Đã tới nơi · SH-0003")).toBeInTheDocument();
  });

  it("Part 5: 'Đã giao, có ngoại lệ' with 'nhận X / không nhận Y thùng'; nothing about photos, proof of delivery or incidents", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: [
        {
          ...trip,
          shipments: [
            {
              shipmentCode: "SH-0002",
              status: "DELIVERED_WITH_EXCEPTIONS",
              outcomeAt: "2026-12-11T03:30:00Z",
              receivedCartons: 8,
              notReceivedCartons: 2,
              // Fields the BE never sends the customer; even if present they are not shown
              podFiles: [{ fileId: "f", fileName: "pod.jpg" }],
              incidents: [{ type: "DAMAGED" }],
            },
          ],
        },
      ],
    });
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    const shipments = within(await screen.findByRole("list", { name: "Các lô hàng trên xe" }));
    expect(shipments.getByText("Đã giao, có ngoại lệ")).toBeInTheDocument();
    expect(shipments.getByText("(nhận 8 / không nhận 2 thùng)")).toBeInTheDocument();
    expect(screen.queryByText(/pod\.jpg|ảnh|sự cố|biên bản/i)).not.toBeInTheDocument();
  });

  it("says 'Đang cập nhật' for a missing plate; an absent waybill / carrier is not a row", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: [{ loadCode: "LD-1" }] });
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(await screen.findByText("Biển số xe:")).toBeInTheDocument();
    expect(screen.getAllByText("Đang cập nhật")).toHaveLength(1);
    expect(screen.queryByText("Mã vận đơn:")).not.toBeInTheDocument();
  });

  it("shows a loading skeleton first", () => {
    vi.spyOn(api, "get").mockReturnValue(new Promise(() => {}));
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(
      screen.getByRole("status", { name: "Đang tải thông tin vận chuyển" }),
    ).toBeInTheDocument();
  });

  it("renders nothing when no vehicle has left yet", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: [] });
    const { container } = renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await vi.waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a retryable notice when the request fails", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(403, "FORBIDDEN", "Missing permission"));
    renderWithProviders(<OrderVehiclesCard orderId={orderId} />);
    expect(await screen.findByText("Chưa tải được thông tin vận chuyển")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});
