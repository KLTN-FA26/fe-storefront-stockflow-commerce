import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders, signIn, signOut } from "@/test/render";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { OrdersScreen } from "../components/orders-screen";
import { beCard, bePage } from "./fixtures";

const awaitingContract = {
  ...beCard,
  orderId: "0b7d3c1e-0000-4000-8000-000000000009",
  orderNumber: "SO-20261120-900001",
  status: "PENDING_CONTRACT",
  statusGroup: "AWAITING_CONTRACT",
};

/** `whole`: what only the order itself tells, and its missing cartons. */
function backend(orders: unknown[], whole: { order?: object; shortfalls?: unknown[] } = {}) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions: [], dataScope: "OWN" } };
    }
    if (url === "/orders/me")
      return { data: bePage({ items: orders, totalElements: orders.length }) };
    if (whole.order && url === `/orders/me/${beCard.orderId}`)
      return { data: { lines: [], ...whole.order } };
    if (url === `/orders/me/${beCard.orderId}/shortfall-cards`)
      return { data: whole.shortfalls ?? [] };
    throw new Error(`No fake route for ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  signOut();
});

/** jsdom lays nothing out: a row reads the order itself only once it has come into the window. */
function allInTheWindow() {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly tell: (entries: object[]) => void) {}
      observe(target: Element) {
        this.tell([{ isIntersecting: true, target }]);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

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

  /** Due without a day (15 BR-08): it is paid before delivery, and holds the goods in the warehouse until then. */
  const beforeDelivery = {
    ...beCard,
    status: "READY_TO_FULFILL",
    statusGroup: "PREPARING",
    total: 20_000_000,
    installmentsPaid: 1,
    installmentsTotal: 2,
    nextDueDate: null,
    nextDueAmount: 14_000_000,
  };

  it.each([
    ["what to pay for the goods to leave", {}, /^Cần trả 14\.000\.000\s₫ để giao hàng$/],
    ["so without a sum that is all of the order", { total: 14_000_000 }, /^Cần trả để giao hàng$/],
    [
      "that it is due, where the goods left before it was paid",
      { status: "SHIPPED", statusGroup: "SHIPPING" },
      /^Đợt tới 14\.000\.000\s₫, đã đến hạn$/,
    ],
  ])("says of an installment before delivery %s", async (_, order, words) => {
    backend([{ ...beforeDelivery, ...order }]);
    renderWithProviders(<OrdersScreen />);
    expect((await rowOf(beCard.orderNumber)).getByText(words)).toBeInTheDocument();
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

describe("orders list — an order whose delivery is not settled", () => {
  // The BE leaves it on its way (SHIPPED), whatever became of the goods.
  const onItsWay = {
    ...beCard,
    status: "SHIPPED",
    statusGroup: "SHIPPING",
    deliveryState: "IN_TRANSIT",
  };
  const came = (...states: string[]) => ({
    shipments: [{ status: "DELIVERY_FAILED" }],
    deliveryFailures: states.map((state) => ({ state })),
  });

  it.each([
    ["nobody took the goods", { order: came("AWAITING_DECISION") }, "Chưa giao được"],
    ["they are kept at the warehouse", { order: came("AWAITING_CUSTOMER") }, "Hàng đang giữ ở kho"],
    ["they are to come again", { order: came("REDELIVERY_SCHEDULED") }, "Chờ giao lại"],
    [
      "cartons are missing",
      {
        order: { shipments: [{ status: "DELIVERED_WITH_EXCEPTIONS" }] },
        shortfalls: [RAW_SHORTFALL],
      },
      "Giao thiếu 3 thùng",
    ],
  ])("says so where %s, and gives no number of an order on its way", async (_, whole, words) => {
    allInTheWindow();
    backend([onItsWay], whole);
    renderWithProviders(<OrdersScreen />);
    const row = await rowOf(beCard.orderNumber);
    expect(await row.findByText(words)).toBeInTheDocument();
    expect(row.queryByText("Đang giao hàng")).not.toBeInTheDocument();
    expect(row.getByRole("img", { name: "Đang ở bước giao hàng" })).toBeInTheDocument();
    expect(row.queryByText(/^Bước/)).not.toBeInTheDocument();
  });

  it("is on its way, step and all, once the new trip has left: the case closes when that got there", async () => {
    allInTheWindow();
    const order = {
      lines: [{ designName: "Ly giấy 12oz" }],
      shipments: [{ status: "RETURNED" }, { status: "HANDED_OVER" }],
      deliveryFailures: [{ state: "REDELIVERY_SCHEDULED" }],
    };
    backend([onItsWay], { order });
    renderWithProviders(<OrdersScreen />);
    const row = await rowOf(beCard.orderNumber);
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(`/orders/me/${beCard.orderId}`, expect.anything()),
    );
    expect(row.getByText("Đang giao hàng")).toBeInTheDocument();
    expect(row.getByText("Bước 8/9")).toBeInTheDocument();
  });

  it("goes by the list's own word for a failed delivery until the order is read", async () => {
    backend([{ ...onItsWay, deliveryState: "DELIVERY_FAILED" }]);
    renderWithProviders(<OrdersScreen />);
    const row = await rowOf(beCard.orderNumber);
    expect(row.getByText("Chưa giao được")).toBeInTheDocument();
    expect(row.getByRole("img", { name: "Đang ở bước giao hàng" })).toBeInTheDocument();
  });
});
