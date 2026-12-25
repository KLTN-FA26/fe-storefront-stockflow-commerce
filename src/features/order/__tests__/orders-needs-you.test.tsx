import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrdersScreen } from "../components/orders-screen";
import { beCard, bePage } from "./fixtures";

const awaitingContract = {
  ...beCard,
  orderId: "0b7d3c1e-0000-4000-8000-000000000009",
  orderNumber: "SO-20261120-900001",
  status: "PENDING_CONTRACT",
  statusGroup: "AWAITING_CONTRACT",
};

function backend(orders: unknown[]) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions: [], dataScope: "OWN" } };
    }
    if (url === "/orders/me")
      return { data: bePage({ items: orders, totalElements: orders.length }) };
    throw new Error(`No fake route for ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/** The row of one order, found by the way into it. */
async function rowOf(orderNumber: string) {
  const link = await screen.findByRole("link", { name: new RegExp(`Xem đơn ${orderNumber}`) });
  return within(link.closest("article")!);
}

describe("orders list — what waits on the customer (SF-UX-28)", () => {
  it("names the next payment with its amount and day, and how much is paid already", async () => {
    backend([
      {
        ...beCard,
        installmentsPaid: 1,
        installmentsTotal: 3,
        nextDueDate: "2099-12-15",
        nextDueAmount: 21_000_000,
      },
    ]);
    renderWithProviders(<OrdersScreen />);
    const row = await rowOf(beCard.orderNumber);
    expect(row.getByText("Đã trả 1/3 đợt")).toBeInTheDocument();
    expect(row.getByText(/^Đợt tới 21\.000\.000\s₫, hạn 15\/12\/2099$/)).toBeInTheDocument();
  });

  it("says an order waits for the company once the customer has signed, which its state does not tell", async () => {
    const signed = { ...awaitingContract, contractStatus: "CUSTOMER_SIGNED" };
    const toSign = {
      ...awaitingContract,
      orderId: "0b7d3c1e-0000-4000-8000-00000000000a",
      orderNumber: "SO-20261120-900002",
      contractStatus: "SENT",
    };
    backend([signed, toSign]);
    renderWithProviders(<OrdersScreen />);
    const company = /chờ công ty ký/;
    expect((await rowOf(signed.orderNumber)).getByText(company)).toBeInTheDocument();
    expect((await rowOf(toSign.orderNumber)).queryByText(company)).not.toBeInTheDocument();
  });

  it("omits missing and null payment facts", async () => {
    backend([
      beCard,
      {
        ...awaitingContract,
        contractStatus: null,
        installmentsPaid: null,
        installmentsTotal: null,
        nextDueDate: null,
        nextDueAmount: null,
      },
    ]);
    renderWithProviders(<OrdersScreen />);
    await rowOf(beCard.orderNumber);
    expect(screen.queryByText(/Đã trả .* đợt/)).not.toBeInTheDocument();
    expect(screen.queryByText(/hạn/i)).not.toBeInTheDocument();
  });

  it("asks the BE for the orders waiting on the customer alone, and keeps that view in the address", async () => {
    const get = backend([awaitingContract]);
    const user = userEvent.setup();
    const onUrlUpdate = vi.fn();
    renderWithProviders(<OrdersScreen />, { onUrlUpdate });

    await rowOf(awaitingContract.orderNumber);
    const views = within(screen.getByRole("group", { name: "Lọc đơn hàng" }));
    await user.click(views.getByRole("button", { name: "Chờ ký, chờ thanh toán" }));

    expect(
      await views.findByRole("button", { name: "Chờ ký, chờ thanh toán", pressed: true }),
    ).toBeInTheDocument();
    expect(views.getByRole("button", { name: "Tất cả" })).toHaveAttribute("aria-pressed", "false");
    expect(get).toHaveBeenCalledWith(
      "/orders/me",
      expect.objectContaining({
        params: { page: 0, size: 10, status: ["PENDING_CONTRACT", "PENDING_PAYMENT"] },
      }),
    );
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?xem=can-xu-ly" }),
    );
  });

  it("says nothing needs the customer, apart from having no orders at all", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") {
        return { data: { roles: ["CUSTOMER"], permissions: [], dataScope: "OWN" } };
      }
      return { data: bePage({ items: [], totalElements: 0, totalPages: 0 }) };
    });
    renderWithProviders(<OrdersScreen />, { searchParams: "?xem=can-xu-ly" });
    expect(await screen.findByText("Không có đơn nào ở mục này")).toBeInTheDocument();
    // The way on shows the other orders; only then is the customer told there are none.
    await userEvent.setup().click(screen.getByRole("button", { name: "Xem tất cả đơn" }));
    expect(await screen.findByText("Quý khách chưa có đơn hàng nào")).toBeInTheDocument();
  });
});
