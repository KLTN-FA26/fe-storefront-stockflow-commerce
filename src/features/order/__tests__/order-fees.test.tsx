import { screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { createMockOrderBook, seedMockOrders } from "@/lib/api/mock-fixtures/orders";
import { MOCK_PENDING_CONTRACT_ORDER_ID } from "@/lib/api/mock-fixtures/orders";

import { OrderLinesCard } from "../components/order-detail-sections";
import { orderDtoSchema } from "../schemas";
import { beOrder } from "./fixtures";

const surcharge = {
  kind: "CARTON_SURCHARGE",
  sku: "LY-GIAY-DEMO-12OZ-XANH",
  amount: 180_000,
  taxRate: 8,
  taxAmount: 14_400,
};

// The lines read each SKU's plate keep day (no day here: 204), under the app's query client.
const render = (ui: ReactElement) => renderWithProviders(ui);
beforeEach(() => {
  vi.spyOn(api, "get").mockResolvedValue({ status: 204, data: "" });
});
afterEach(() => vi.restoreAllMocks());

const parse = (fees?: unknown[]) => orderDtoSchema.parse({ ...beOrder, ...(fees ? { fees } : {}) });

describe("the order's fee lines (CustomerOrderDetailResponse.fees, pricing plan 2026-12-03 §4)", () => {
  it("reads an order without fees (older BE) as none, and shows no fee block", () => {
    const order = parse();
    expect(order.fees).toEqual([]);
    render(<OrderLinesCard order={order} />);
    expect(screen.queryByRole("heading", { name: "Phí" })).not.toBeInTheDocument();
  });

  it("names a carton surcharge on its own, and adds per carton × cartons and the reason when sent", () => {
    const order = parse([
      { kind: "SHIPPING_FEE", amount: 1_070_000, taxRate: 8, taxAmount: 85_600 },
      {
        ...surcharge,
        cartonSurchargePerCarton: 3000,
        cartonSurchargeReason: "Đóng thùng riêng theo yêu cầu",
        cartons: 60,
      },
    ]);
    render(<OrderLinesCard order={order} />);
    const fees = within(screen.getByRole("heading", { name: "Phí" }).parentElement!);
    expect(fees.getByText("Phí vận chuyển")).toBeInTheDocument();
    expect(fees.getByText("Phụ phí", { selector: "p" })).toBeInTheDocument();
    expect(
      fees.getByText(/3\.000\s₫\/thùng × 60 thùng · Đóng thùng riêng theo yêu cầu/),
    ).toBeInTheDocument();
    expect(fees.getByText(/180\.000/)).toBeInTheDocument();
  });

  it("shows a surcharge the BE sends without its detail by name and amount only", () => {
    render(<OrderLinesCard order={parse([surcharge])} />);
    const fees = within(screen.getByRole("heading", { name: "Phí" }).parentElement!);
    expect(fees.getByText("Phụ phí", { selector: "p" })).toBeInTheDocument();
    expect(fees.queryByText(/\/thùng/)).not.toBeInTheDocument();
  });

  it("reads the reason under the quote's name for it too, and a new kind as 'Phí khác'", () => {
    const order = parse([
      { ...surcharge, cartonSurchargePerCarton: 3000, reason: "Đơn nhỏ" },
      { kind: "SOMETHING_NEW", amount: 1000 },
    ]);
    render(<OrderLinesCard order={order} />);
    expect(screen.getByText(/3\.000\s₫\/thùng · Đơn nhỏ/)).toBeInTheDocument();
    expect(screen.getByText("Phí khác")).toBeInTheDocument();
  });

  it("the mock order awaiting its contract carries its plate fee, which the schema reads", () => {
    const book = createMockOrderBook("CUS-TEST", seedMockOrders("CUS-TEST"));
    const body = book.get(MOCK_PENDING_CONTRACT_ORDER_ID).data as { data: unknown };
    expect(orderDtoSchema.parse(body.data).fees).toEqual([
      expect.objectContaining({ kind: "PLATE_FEE", amount: 1_500_000, taxAmount: 120_000 }),
    ]);
  });
});
