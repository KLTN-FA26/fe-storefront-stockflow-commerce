import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderDeliveryCard } from "../components/order-delivery-card";
import { beTrips, cardOf, FIRST, orderOf } from "./delivery-fixtures";
import { orderId } from "./fixtures";

const VEHICLES = `/fulfillment/orders/me/${orderId}/vehicles`;

const backend = (vehicles: unknown) =>
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url !== VEHICLES) throw new ApiError(404, "NOT_FOUND", url);
    return { data: vehicles };
  });

const waiting = (over: Record<string, unknown> = {}) =>
  orderOf({
    status: "CONFIRMED",
    statusGroup: "CONFIRMED",
    shipments: [],
    deliveryFailures: [],
    deliveryState: "NOT_SHIPPED",
    timeline: [],
    ...over,
  });

const deliveries = () =>
  within(screen.getByRole("list", { name: "Các lần giao, lần mới nhất trước" })).getAllByRole(
    "article",
  );

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("the deliveries of an order", () => {
  it("stand newest first, each named by its place and its day", async () => {
    backend(beTrips);
    renderWithProviders(<OrderDeliveryCard order={orderOf()} tracked cards={[cardOf()]} />);
    await screen.findByText("51D-127.90");
    const [second, first, ...rest] = deliveries();
    expect(rest).toEqual([]);
    expect(second).toHaveAccessibleName("Lần giao 2 ngày 24/12/2026");
    expect(first).toHaveAccessibleName("Lần giao 1 ngày 21/12/2026");
  });

  it("tell of the one that is on now: how it stands, why, its way, its trip and the plate to look for", async () => {
    backend(beTrips);
    renderWithProviders(<OrderDeliveryCard order={orderOf()} tracked />);
    const plate = await screen.findByText("51D-127.90");
    expect(plate).toHaveTextContent("Biển số xe 51D-127.90");
    const second = within(deliveries()[0]!);
    expect(second.getByText("Chưa giao được")).toBeInTheDocument();
    expect(second.getByText("Không gặp được người nhận.")).toBeInTheDocument();
    expect(second.getByText("Rời kho 08:20, tới nơi 09:35.")).toBeInTheDocument();
    expect(second.getByText("Chuyến CX-20261224-02")).toBeInTheDocument();
  });

  it("never tell of the trip's way back, proof of delivery, incidents or who drove", async () => {
    const inside = {
      ...beTrips[0],
      driverName: "Tài xế Bình",
      shipments: [
        {
          ...beTrips[0]!.shipments[0],
          podFiles: [{ fileId: "f", fileName: "pod.jpg" }],
          incidents: [{ type: "DAMAGED" }],
        },
      ],
    };
    backend([inside]);
    renderWithProviders(<OrderDeliveryCard order={orderOf()} tracked cards={[cardOf()]} />);
    await screen.findByText(/51C-482\.16/);
    expect(screen.queryByText(/pod\.jpg|Tài xế|Về kho|DAMAGED|LPN/)).not.toBeInTheDocument();
  });

  it("keep the carrier and the waybill of an old trip beside its code; a missing plate is no plate", async () => {
    backend([{ loadCode: "LD-1", carrierName: "Vận tải Minh Phát", waybillNo: "MP-99" }]);
    renderWithProviders(
      <OrderDeliveryCard
        order={orderOf({
          shipments: [{ shipmentCode: FIRST, status: "HANDED_OVER" }],
          deliveryFailures: [],
        })}
        tracked
      />,
    );
    expect(
      await screen.findByText("Chuyến LD-1 · Vận tải Minh Phát · mã vận đơn MP-99"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Biển số xe/)).not.toBeInTheDocument();
  });

  it("are not numbered when there is one, and a whole one leaves its goods to the order's slip", async () => {
    backend([]);
    const [shipment] = orderOf().shipments!;
    renderWithProviders(
      <OrderDeliveryCard
        order={orderOf({ shipments: [{ ...shipment, status: "DELIVERED" }], deliveryFailures: [] })}
        tracked
      />,
    );
    const [only] = deliveries();
    expect(only).toHaveAccessibleName("Lần giao ngày 21/12/2026");
    expect(within(only!).queryByRole("list", { name: "Hàng trong lần giao" })).toBeNull();
  });
});

describe("while the vehicles are not known", () => {
  it("holds their place when the order itself knows of no delivery", () => {
    vi.spyOn(api, "get").mockReturnValue(new Promise(() => {}));
    renderWithProviders(
      <OrderDeliveryCard order={waiting({ status: "SHIPPED", statusGroup: "SHIPPING" })} tracked />,
    );
    expect(
      screen.getByRole("status", { name: "Đang tải thông tin giao hàng" }),
    ).toBeInTheDocument();
  });

  it("says what the order knows already, without waiting for them", () => {
    vi.spyOn(api, "get").mockReturnValue(new Promise(() => {}));
    renderWithProviders(<OrderDeliveryCard order={orderOf()} tracked />);
    expect(deliveries()).toHaveLength(2);
  });

  it("says that they could not be read, and tries again when asked", async () => {
    const get = vi.spyOn(api, "get").mockRejectedValue(new ApiError(403, "FORBIDDEN", "Boom"));
    const user = userEvent.setup();
    renderWithProviders(<OrderDeliveryCard order={orderOf()} tracked />);
    expect(await screen.findByText("Chưa tải được thông tin xe giao hàng")).toBeInTheDocument();
    expect(deliveries()).toHaveLength(2);

    get.mockResolvedValue({ data: beTrips });
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("51D-127.90")).toBeInTheDocument();
    expect(screen.queryByText("Chưa tải được thông tin xe giao hàng")).not.toBeInTheDocument();
  });
});

describe("before anything has left", () => {
  const planned = { name: "Đợt 1", window: "14/01 – 16/01/2027", goods: "2 mặt hàng · 25 thùng" };

  it("stands the next batch of the contract on the road, and asks for no vehicle", () => {
    const get = backend([]);
    renderWithProviders(<OrderDeliveryCard order={waiting()} tracked={false} planned={planned} />);
    expect(screen.getByRole("heading", { name: "Đợt 1 dự kiến giao" })).toBeInTheDocument();
    expect(screen.getByText("14/01 – 16/01/2027")).toBeInTheDocument();
    expect(screen.getByText("2 mặt hàng · 25 thùng")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it("says where the days will stand while there is no contract to read them from", () => {
    renderWithProviders(<OrderDeliveryCard order={waiting()} tracked={false} />);
    expect(screen.getByText("Lịch giao sẽ có trong hợp đồng của đơn này.")).toBeInTheDocument();
  });

  it("says of a cancelled order that nothing comes, without the address it will not go to", () => {
    renderWithProviders(
      <OrderDeliveryCard
        order={waiting({ status: "CANCELLED", statusGroup: "CANCELLED", shippingAddress })}
        tracked={false}
      />,
    );
    expect(screen.getByText("Đơn đã hủy nên không giao hàng.")).toBeInTheDocument();
    expect(screen.queryByText("Giao tới")).not.toBeInTheDocument();
  });

  // Every order goes by full truckload (SF-UX-33): the mode an older BE still sends says nothing to the customer.
  it("names no way of delivery", () => {
    renderWithProviders(
      <OrderDeliveryCard order={waiting({ deliveryMode: "PARCEL" })} tracked={false} />,
    );
    expect(screen.queryByText(/Phương thức giao|Giao lẻ|điều phối/)).not.toBeInTheDocument();
  });
});

const shippingAddress = {
  recipientName: "Nguyễn Văn A",
  phone: "0901234567",
  line1: "12 Đường số 5",
  wardCode: "25942",
  wardName: "Phường Dĩ An",
  provinceCode: "74",
  provinceName: "Bình Dương",
  countryCode: "VN",
};

// E-SF2 (HOP-DONG-API-2 §C3): an address changed after signing is recorded by the contract's appendix;
// the order says when, and offers that appendix (GET /orders/me/{orderId}/contract/appendix).
describe("where the goods go", () => {
  let saved: string[] = [];
  beforeEach(() => {
    saved = [];
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:paper"), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
  });
  const contractNumber = "HD-20260910-900001-1";

  it("is told by name, telephone and address", () => {
    const get = vi.spyOn(api, "get");
    renderWithProviders(
      <OrderDeliveryCard
        order={waiting({ shippingAddress })}
        tracked={false}
        contractNumber={contractNumber}
      />,
    );
    expect(screen.getByRole("heading", { name: "Giao tới" }).parentElement).toHaveTextContent(
      "Nguyễn Văn A, 0901 234 56712 Đường số 5, Phường Dĩ An, Bình Dương",
    );
    expect(screen.queryByText(/đã đổi theo phụ lục/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tải phụ lục/ })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it("says when it was moved after signing, with the appendix that records it", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
      headers: {},
    });
    const user = userEvent.setup();
    renderWithProviders(
      <OrderDeliveryCard
        order={waiting({ shippingAddress, shippingAddressChangedAt: "2026-11-28T03:00:00Z" })}
        tracked={false}
        contractNumber={contractNumber}
      />,
    );
    expect(screen.getByText(/Địa chỉ giao đã đổi theo phụ lục ngày/)).toHaveTextContent(
      "Địa chỉ giao đã đổi theo phụ lục ngày 28/11/2026",
    );
    await user.click(
      screen.getByRole("button", { name: `Tải phụ lục hợp đồng ${contractNumber}` }),
    );
    await waitFor(() => expect(saved).toEqual([`Phụ lục hợp đồng PL01-${contractNumber}.pdf`]));
    expect(get).toHaveBeenCalledWith(
      `/orders/me/${orderId}/contract/appendix`,
      expect.objectContaining({ responseType: "blob" }),
    );
  });
});
