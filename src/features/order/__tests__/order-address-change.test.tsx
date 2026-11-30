import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderDeliveryCard } from "../components/order-detail-sections";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

// E-SF2 (HOP-DONG-API-2 §C3): an address changed after signing is recorded by the contract's appendix;
// the order says when, and offers that appendix (GET /orders/me/{orderId}/contract/appendix).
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
const orderWith = (over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({ ...beOrder, shippingAddress, ...over });

let saved: string[] = [];
beforeEach(() => {
  signIn();
  saved = [];
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:paper"), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("OrderDeliveryCard — địa chỉ giao đổi sau khi ký (E-SF2)", () => {
  it("schema đọc shippingAddressChangedAt; đơn cũ không có vẫn đọc được", () => {
    expect(orderWith({ shippingAddressChangedAt: "2026-11-28T03:00:00Z" })).toMatchObject({
      shippingAddressChangedAt: "2026-11-28T03:00:00Z",
    });
    expect(orderWith().shippingAddressChangedAt).toBeUndefined();
  });

  it("ghi Địa chỉ giao đã đổi theo phụ lục ngày … và tải được phụ lục", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
      headers: {},
    });
    const user = userEvent.setup();
    renderWithProviders(
      <OrderDeliveryCard
        order={orderWith({ shippingAddressChangedAt: "2026-11-28T03:00:00Z" })}
        contractNumber="HD-20260910-900001-1"
      />,
    );

    expect(screen.getByText(/Địa chỉ giao đã đổi theo phụ lục ngày/)).toHaveTextContent(
      "Địa chỉ giao đã đổi theo phụ lục ngày 28/11/2026",
    );
    await user.click(
      screen.getByRole("button", { name: "Tải phụ lục hợp đồng HD-20260910-900001-1" }),
    );
    await waitFor(() => expect(saved).toEqual(["Phụ lục hợp đồng PL01-HD-20260910-900001-1.pdf"]));
    expect(get).toHaveBeenCalledWith(
      `/orders/me/${orderId}/contract/appendix`,
      expect.objectContaining({ responseType: "blob" }),
    );
  });

  it("không có ghi chú hay nút phụ lục khi địa chỉ chưa từng đổi sau khi ký", () => {
    const get = vi.spyOn(api, "get");
    renderWithProviders(
      <OrderDeliveryCard order={orderWith()} contractNumber="HD-20260910-900001-1" />,
    );
    expect(screen.getByText("Nguyễn Văn A")).toBeInTheDocument();
    expect(screen.queryByText(/đã đổi theo phụ lục/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tải phụ lục/ })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
