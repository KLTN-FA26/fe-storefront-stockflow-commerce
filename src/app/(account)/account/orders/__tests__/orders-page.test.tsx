import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrderDetailScreen } from "@/features/order/components/order-detail-screen";
import { OrdersScreen } from "@/features/order/components/orders-screen";
import { api } from "@/lib/api/client";
import { goodsName } from "@/lib/domain/goods-name";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { ApiError } from "@/lib/api/error";
import {
  createMockOrderBook,
  foreignMockOrderId,
  seedMockOrders,
  type MockOrder,
  type MockOrderBook,
  type MockResult,
} from "@/lib/api/mock-fixtures/orders";
import { MOCK_CUSTOMER_PERMISSIONS } from "@/lib/api/mock-my-permissions";

const notFound = vi.fn();
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

const CUSTOMER = "CUS-0010";
let book: MockOrderBook;
let permissions: readonly string[];

/** Routes axios calls to the BE-shaped mock book, the way client.ts + the BE would answer. */
function settle(result: MockResult) {
  const body = result.data as Record<string, unknown>;
  if (result.status >= 400) {
    throw new ApiError(
      result.status,
      String(body.errorCode),
      String(body.message),
      undefined,
      String(body.correlationId),
    );
  }
  return { data: body.data };
}

function fakeBackend() {
  vi.spyOn(api, "get").mockImplementation(async (url, config) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions: [...permissions], dataScope: "OWN" } };
    }
    if (url === "/orders/me") return settle(book.page(config?.params as Record<string, unknown>));
    if (url === "/einvoices/me")
      return settle(book.myEInvoices(config?.params as Record<string, unknown>));
    const refund = /^\/refunds\/me\/orders\/([^/]+)$/.exec(url);
    if (refund) return settle(book.myOrderRefund(refund[1]!));
    const plan = /^\/installments\/me\/orders\/([^/]+)$/.exec(url);
    if (plan) return settle(book.orderInstallments(plan[1]!));
    const transfer = /^\/installments\/me\/([^/]+)\/transfer-instructions$/.exec(url);
    if (transfer) return settle(book.installmentTransfer(transfer[1]!));
    return settle(book.get(url.replace("/orders/me/", "")));
  });
  vi.spyOn(api, "post").mockImplementation(async (url, body) =>
    settle(book.cancel(url.split("/")[2] ?? "", body as Record<string, unknown> | undefined)),
  );
}

function renderWithProviders(
  ui: ReactNode,
  opts: { searchParams?: string; onUrlUpdate?: OnUrlUpdateFunction } = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter
        hasMemory
        searchParams={opts.searchParams ?? ""}
        {...(opts.onUrlUpdate ? { onUrlUpdate: opts.onUrlUpdate } : {})}
      >
        {ui}
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

const seeded = (status: MockOrder["status"]) =>
  seedMockOrders(CUSTOMER).find((o) => o.customerId === CUSTOMER && o.status === status)!;

/** The row of one order, found by the way into it. */
async function rowOf({ orderNumber }: Pick<MockOrder, "orderNumber">) {
  const link = await screen.findByRole("link", { name: new RegExp(`Xem đơn ${orderNumber}`) });
  return within(link.closest("article")!);
}

/** The name of an order's first goods: what its row and its page are called by (G3). */
const firstGoods = ({ lines: [first] }: MockOrder) => goodsName(first!) ?? first!.sku;

/** The page of an order once it is read: its goods are the title, its number stands under them. */
async function openedPage(order: MockOrder) {
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(firstGoods(order));
  expect(screen.getByText(`Đơn ${order.orderNumber}`)).toBeInTheDocument();
}

/** Opens one paper of the order, by the head of its sheet. */
const openPaper = async (name: string) => userEvent.click(await screen.findByRole("tab", { name }));

/** No reason stands chosen for the customer: one is given before the request goes out. */
const giveReason = async () =>
  userEvent.click(screen.getByRole("radio", { name: "Tôi không cần đơn này nữa" }));

beforeEach(() => {
  book = createMockOrderBook(CUSTOMER, seedMockOrders(CUSTOMER));
  permissions = MOCK_CUSTOMER_PERMISSIONS;
  fakeBackend();
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
  notFound.mockReset();
});

describe("OrdersScreen", () => {
  it("lists BE orders with a localized status, VND total and page info", async () => {
    renderWithProviders(<OrdersScreen />);

    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getAllByText("Chờ thanh toán").length).toBeGreaterThan(0);
    expect(screen.queryByText("PENDING_PAYMENT")).not.toBeInTheDocument();
    expect(screen.getAllByText(/₫/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeDisabled();
  });

  it("shows each order's first item and how many more, and says where it stands", async () => {
    renderWithProviders(<OrdersScreen />);
    const pending = seeded("PENDING_PAYMENT");
    const row = await rowOf(pending);

    const others = pending.lines.length - 1;
    expect(
      row.getByText(
        others > 0 ? `${firstGoods(pending)} và ${others} mặt hàng khác` : firstGoods(pending),
      ),
    ).toBeInTheDocument();
    expect(row.getByText(new RegExp(`^${pending.orderNumber}`))).toBeInTheDocument();
    expect(row.getByText("Chờ thanh toán")).toBeInTheDocument();
    expect(row.getByRole("img", { name: "Bước 4 trên 9: Thanh toán" })).toBeInTheDocument();
    expect(row.getByRole("link", { name: new RegExp(pending.orderNumber) })).toHaveAttribute(
      "href",
      `/account/orders/${pending.orderId}`,
    );
  });

  // Both read "Bước 5/6" while the steps were the papers of the docket (the owner, 27/12/2026).
  it("counts an order being packed and one on its way as two different steps", async () => {
    const [packed, shipped] = [seeded("IN_FULFILMENT"), seeded("SHIPPED")];
    book = createMockOrderBook(CUSTOMER, [packed, shipped]);
    renderWithProviders(<OrdersScreen />);

    const preparing = await rowOf(packed);
    expect(preparing.getByText("Đang chuẩn bị hàng")).toBeInTheDocument();
    expect(preparing.getByText("Bước 7/9")).toBeInTheDocument();
    const onItsWay = await rowOf(shipped);
    expect(onItsWay.getByText("Đang giao hàng")).toBeInTheDocument();
    expect(onItsWay.getByText("Bước 8/9")).toBeInTheDocument();
  });

  it("moves to the next page through the URL and asks the BE for page 1 (0-based)", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<OrdersScreen />, { onUrlUpdate });

    await userEvent.click(await screen.findByRole("button", { name: "Trang sau" }));

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("page")).toBe("2");
    expect(await screen.findByText("Trang 2 / 3")).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith(
      "/orders/me",
      expect.objectContaining({ params: { page: 1, size: 10 } }),
    );
  });

  it("brings an out-of-range ?page back to the last page", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithProviders(<OrdersScreen />, { searchParams: "?page=9", onUrlUpdate });

    expect(await screen.findByText("Trang 3 / 3")).toBeInTheDocument();
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("page")).toBe("3");
  });

  it("never sends a negative page for ?page=0", async () => {
    renderWithProviders(<OrdersScreen />, { searchParams: "?page=0" });
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
    for (const [url, config] of vi.mocked(api.get).mock.calls) {
      if (url !== "/orders/me") continue;
      expect((config?.params as { page: number }).page).toBeGreaterThanOrEqual(0);
    }
  });

  it("waits for the network instead of claiming there are no orders when the fetch is paused", async () => {
    onlineManager.setOnline(false);
    renderWithProviders(<OrdersScreen />);

    expect(await screen.findByText("Đang chờ kết nối")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải danh sách đơn hàng" })).toBeInTheDocument();
    expect(screen.queryByText("Quý khách chưa có đơn hàng nào")).not.toBeInTheDocument();

    onlineManager.setOnline(true);
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
  });

  it("offers the way back to page 1 when a later page fails to load", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    vi.mocked(api.get).mockRejectedValueOnce(new ApiError(403, "FORBIDDEN", "Missing permission"));
    renderWithProviders(<OrdersScreen />, { searchParams: "?page=2", onUrlUpdate });

    await userEvent.click(await screen.findByRole("button", { name: "Về trang đầu" }));
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("page")).toBeNull();
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
  });

  it("still lists the page when one order has a status newer than the FE", async () => {
    const b2b = { ...seeded("CONFIRMED"), status: "SOMETHING_NEW" } as unknown as MockOrder;
    book = createMockOrderBook(CUSTOMER, [b2b, seeded("SHIPPED")]);
    renderWithProviders(<OrdersScreen />);

    expect((await rowOf(b2b)).getByText("Đang xử lý")).toBeInTheDocument();
    await rowOf(seeded("SHIPPED"));
    expect(screen.queryByText(/không đúng định dạng/)).not.toBeInTheDocument();
  });

  it("shows the empty state when the customer has no orders", async () => {
    book = createMockOrderBook(CUSTOMER, []);
    renderWithProviders(<OrdersScreen />);
    expect(await screen.findByText("Quý khách chưa có đơn hàng nào")).toBeInTheDocument();
    // B2B: orders come from accepted quotes, not from a cart (SF-UX-28).
    expect(screen.getByRole("link", { name: "Xem báo giá" })).toHaveAttribute(
      "href",
      "/account/quotes",
    );
  });

  it("explains a missing customer profile instead of offering a retry", async () => {
    vi.mocked(api.get).mockRejectedValueOnce(
      new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer not found"),
    );
    renderWithProviders(<OrdersScreen />);
    expect(await screen.findByText("Chưa có hồ sơ khách hàng")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thử lại/ })).not.toBeInTheDocument();
  });

  it("retries a server error twice, then shows the BE message, correlation id and a retry", async () => {
    const serverError = new ApiError(500, "INTERNAL", "Lỗi máy chủ", undefined, "corr-123");
    vi.mocked(api.get)
      .mockRejectedValueOnce(serverError)
      .mockRejectedValueOnce(serverError)
      .mockRejectedValueOnce(serverError);
    renderWithProviders(<OrdersScreen />);

    expect(
      await screen.findByText(
        /Hệ thống đang gặp sự cố.*\(Mã tra cứu: corr-123\)/,
        {},
        { timeout: 6000 },
      ),
    ).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(3);
    await userEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
  }, 15_000);

  it("reports a contract break once, without retrying or leaking zod issues", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { items: [{ status: "Shipped" }] } });
    renderWithProviders(<OrdersScreen />);
    expect(await screen.findByText(/Dữ liệu trả về không đúng định dạng/)).toBeInTheDocument();
    // The same response would break the contract again: no retry.
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("keeps the loaded list but says so when a background refetch fails", async () => {
    const { client } = renderWithProviders(<OrdersScreen />);
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();

    vi.mocked(api.get).mockRejectedValue(
      new ApiError(503, "SERVICE_UNAVAILABLE", "Hệ thống đang bận", undefined, "corr-503"),
    );
    await client.refetchQueries(); // resolves once the two retries are spent

    const title = await screen.findByText("Chưa cập nhật được dữ liệu mới nhất");
    const stale = title.closest('[role="status"]');
    expect(stale).not.toBeNull();
    expect(stale).toHaveTextContent(/Hệ thống đang gặp sự cố.*\(Mã tra cứu: corr-503\)/);
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
  }, 15_000);
});

describe("OrderDetailScreen", () => {
  it("shows lines, total and a cancel button for a CONFIRMED order", async () => {
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);

    await openedPage(confirmed);
    expect(screen.getByRole("heading", { name: "Đã xác nhận" })).toBeInTheDocument();
    // Contract → first installment → production → delivery (SF-UX-30): the sheet it stands at lies open.
    expect(
      await screen.findByRole("tab", { name: "Sản xuất", selected: true }),
    ).toHaveAccessibleDescription(/đang ở bước này$/);
    const slip = within(screen.getByRole("region", { name: "Phiếu đặt in" }));
    expect(slip.getByText("Tổng có thuế GTGT").nextElementSibling?.textContent).toBe(
      formatMoney(confirmed.totalAmount),
    );
    expect(
      screen.getByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    ).toBeInTheDocument();

    await openPaper("Báo giá");
    const lines = within(screen.getByRole("region", { name: "Báo giá" }));
    for (const { sku } of confirmed.lines) {
      expect(lines.getByText(new RegExp(`^${sku}`))).toBeInTheDocument();
    }
  });

  it.each(["SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "RETURNED"] as const)(
    "hides the cancel button for %s",
    async (status) => {
      const order = seeded(status);
      renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
      await openedPage(order);
      expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: `Nhắn về đơn ${order.orderNumber}` }),
      ).toBeInTheDocument();
    },
  );

  it("never offers cancelling an order whose status the FE does not know", async () => {
    const b2b = { ...seeded("CONFIRMED"), status: "SOMETHING_NEW" } as unknown as MockOrder;
    book = createMockOrderBook(CUSTOMER, [b2b]);
    renderWithProviders(<OrderDetailScreen orderId={b2b.orderId} />);

    expect(await screen.findByRole("heading", { name: "Đang xử lý" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Cần hủy hoặc thay đổi đơn này/)).toBeInTheDocument();
  });

  it("explains why an order already with the warehouse or carrier cannot be cancelled", async () => {
    // Without the closed request of the seed, whose own card says why it is over.
    const { pendingCancellation: _closed, ...shipped } = seeded("SHIPPED");
    book = createMockOrderBook(CUSTOMER, [shipped]);
    renderWithProviders(<OrderDetailScreen orderId={shipped.orderId} />);
    expect(await screen.findByText(/nên không thể hủy/)).toBeInTheDocument();
  });

  // BE folds COMPLETED into the DELIVERED group; the cover still tells the customer it is done (A9).
  it("says a completed order is Hoàn tất, not just delivered", async () => {
    renderWithProviders(<OrderDetailScreen orderId={seeded("COMPLETED").orderId} />);
    expect(await screen.findByRole("heading", { name: "Hoàn tất" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Đã giao hàng" })).not.toBeInTheDocument();
  });

  it("stands at no step, and has none ahead, once an order was cancelled", async () => {
    renderWithProviders(<OrderDetailScreen orderId={seeded("CANCELLED").orderId} />);
    expect(await screen.findByRole("heading", { name: "Đã hủy" })).toBeInTheDocument();
    for (const sheet of screen.getAllByRole("tab")) {
      expect(sheet).not.toHaveAccessibleDescription(/đang ở bước này|chưa tới/);
    }
  });

  it("cancels a CONFIRMED order after confirmation and shows it as cancelled", async () => {
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);

    await userEvent.click(
      await screen.findByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    );
    const dialog = within(screen.getByRole("dialog", { name: "Hủy đơn hàng?" }));
    expect(dialog.getByText("Đơn hàng sẽ bị hủy và không thể khôi phục.")).toBeInTheDocument();
    expect(dialog.getByText(new RegExp(`Đơn ${confirmed.orderNumber}$`))).toBeInTheDocument();
    // What becomes of money already paid is talked over, never promised here.
    expect(dialog.queryByText(/hoàn tiền/)).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Xác nhận hủy" }));
    expect(await dialog.findByText("Quý khách chọn lý do hủy.")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    await giveReason();
    await userEvent.click(dialog.getByRole("button", { name: "Xác nhận hủy" }));

    expect(await screen.findByText(/^Đơn đã bị hủy và sẽ không được giao\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument();
  });

  it("shows the BE 409 message and refetches the order that moved on", async () => {
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);
    await userEvent.click(
      await screen.findByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    );

    // Warehouse ships it between page load and the click.
    const shipped = { ...confirmed, status: "SHIPPED" as const };
    book = createMockOrderBook(CUSTOMER, [shipped]);
    await giveReason();
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));

    const dialog = screen.getByRole("dialog");
    expect(
      await within(dialog).findByText(/Đơn hàng đã sang bước không thể hủy/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/cannot be cancelled|SHIPPED/)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Quay lại" }));
    expect(await screen.findAllByText("Đang giao hàng")).not.toHaveLength(0);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument(),
    );
  });

  it("explains a missing customer profile instead of claiming the order does not exist", async () => {
    vi.mocked(api.get).mockRejectedValueOnce(
      new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer not found"),
    );
    renderWithProviders(<OrderDetailScreen orderId={seeded("CONFIRMED").orderId} />);

    expect(await screen.findByText("Chưa có hồ sơ khách hàng")).toBeInTheDocument();
    expect(notFound).not.toHaveBeenCalled();
  });

  it("keeps the detail skeleton while a paused fetch waits for the network", async () => {
    onlineManager.setOnline(false);
    renderWithProviders(<OrderDetailScreen orderId={seeded("CONFIRMED").orderId} />);

    expect(await screen.findByText("Đang chờ kết nối")).toBeInTheDocument();
    expect(screen.queryByText("Chưa tải được đơn hàng")).not.toBeInTheDocument();
  });

  it("counts order lines and cartons with distinct words, formatted (SF-UX-31)", async () => {
    const confirmed = seeded("CONFIRMED");
    const cartons = confirmed.lines.reduce((total, line) => total + line.cartons!, 0);
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);
    await openPaper("Báo giá");
    expect(
      screen.getByText(`${confirmed.lines.length} mặt hàng · ${formatNumber(cartons)} thùng`),
    ).toBeInTheDocument();
  });

  it("counts pieces for an order the BE sends without cartons (SF-UX-31)", async () => {
    const confirmed = seeded("CONFIRMED");
    const lines = confirmed.lines.map(({ cartons: _cartons, ...line }) => line);
    const pieces = lines.reduce((total, line) => total + line.quantity, 0);
    book = createMockOrderBook(CUSTOMER, [{ ...confirmed, lines }]);
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);
    await openPaper("Báo giá");
    expect(
      screen.getByText(`${lines.length} mặt hàng · ${formatNumber(pieces)} cái`),
    ).toBeInTheDocument();
    expect(screen.queryByText(/thùng/)).not.toBeInTheDocument();
  });

  it("shows where the order goes, from the shipping address only", async () => {
    const order = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await openPaper("Giao hàng");

    const delivery = await screen.findByRole("region", { name: "Giao hàng" });
    expect(within(delivery).getByText(order.shippingAddress!.recipientName)).toBeInTheDocument();
    expect(within(delivery).queryByText(/Email nhận thông báo/)).not.toBeInTheDocument();
  });

  it("copies the order number for support", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);

    await user.click(
      await screen.findByRole("button", { name: `Sao chép mã đơn ${confirmed.orderNumber}` }),
    );
    expect(writeText).toHaveBeenCalledWith(confirmed.orderNumber);
  });

  it("treats a malformed order id as not found without calling the BE", async () => {
    renderWithProviders(<OrderDetailScreen orderId="ORD-2026-0010" />);
    await waitFor(() => expect(notFound).toHaveBeenCalled());
    const orderCalls = vi.mocked(api.get).mock.calls.filter(([url]) => url.startsWith("/orders"));
    expect(orderCalls).toHaveLength(0);
  });

  it("refreshes after cancelling when the URL carries an upper-case UUID", async () => {
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId.toUpperCase()} />);

    await userEvent.click(
      await screen.findByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    );
    await giveReason();
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));

    expect(await screen.findByRole("heading", { name: "Đã hủy" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument();
  });

  it("does not offer cancelling when the account lacks sales-orders:UPDATE", async () => {
    permissions = MOCK_CUSTOMER_PERMISSIONS.filter((code) => code !== "sales-orders:UPDATE");
    renderWithProviders(<OrderDetailScreen orderId={seeded("CONFIRMED").orderId} />);

    expect(await screen.findByText(/không tự hủy được đơn/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument();
  });

  it("keeps offering cancel when the permission list cannot be loaded", async () => {
    const confirmed = seeded("CONFIRMED");
    const real = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url === "/identity/me/permissions") throw new ApiError(500, "INTERNAL_ERROR", "boom");
      return real(url, config);
    });
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);

    expect(
      await screen.findByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    ).toBeInTheDocument();
  });

  it("re-reads permissions after a 403 so the cancel button goes away", async () => {
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);
    await userEvent.click(
      await screen.findByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    );

    // An admin took the permission away after the page loaded.
    permissions = MOCK_CUSTOMER_PERMISSIONS.filter((code) => code !== "sales-orders:UPDATE");
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(403, "FORBIDDEN", "Missing permission: sales-orders:UPDATE"),
    );
    await giveReason();
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));

    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent(
      "không có quyền",
    );
    await userEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Hủy đơn hàng/ })).not.toBeInTheDocument(),
    );
  });

  it("keeps a failed cancellation inside the dialog, so the customer can retry", async () => {
    const confirmed = seeded("CONFIRMED");
    renderWithProviders(<OrderDetailScreen orderId={confirmed.orderId} />);
    await userEvent.click(
      await screen.findByRole("button", { name: `Hủy đơn hàng ${confirmed.orderNumber}` }),
    );
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(0, "NETWORK_ERROR", "Không kết nối được máy chủ. Vui lòng kiểm tra mạng."),
    );
    await giveReason();
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));

    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Không kết nối được máy chủ. Vui lòng kiểm tra mạng.",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Xác nhận hủy" }));
    expect(await screen.findByRole("heading", { name: "Đã hủy" })).toBeInTheDocument();
  });

  it("treats another customer's order as not found", async () => {
    renderWithProviders(<OrderDetailScreen orderId={foreignMockOrderId()} />);
    await waitFor(() => expect(notFound).toHaveBeenCalled());
  });
});

describe("OrderDetailScreen: asking for a cancellation (202)", () => {
  const request = () => screen.findByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ });

  it.each(["IN_PRODUCTION", "READY_TO_FULFILL", "IN_FULFILMENT", "ON_HOLD"] as const)(
    "offers a request, not a cancellation, for %s",
    async (status) => {
      renderWithProviders(<OrderDetailScreen orderId={seeded(status).orderId} />);
      expect(await request()).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Hủy đơn hàng/ })).not.toBeInTheDocument();
    },
  );

  it("sends the reason and note, then shows the request as waiting for an answer", async () => {
    const order = seeded("IN_PRODUCTION");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await userEvent.click(await request());

    const dialog = screen.getByRole("dialog", { name: "Gửi yêu cầu hủy đơn" });
    // Not a cancellation yet: the customer is told so before sending.
    expect(
      within(dialog).getByText(/Yêu cầu sẽ được xem xét.*Đơn giữ nguyên cho đến khi có quyết định/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("radio", { name: "Tôi đặt trùng đơn" }));
    await userEvent.type(within(dialog).getByLabelText(/Ghi chú/), "Đã đặt lại ở đơn khác");
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu hủy" }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Đã gửi yêu cầu hủy");
    expect(status).toHaveTextContent("Đơn giữ nguyên trạng thái");
    expect(api.post).toHaveBeenCalledWith(`/orders/${order.orderId}/cancellation`, {
      reasonCode: "DUPLICATE_ORDER",
      note: "Đã đặt lại ở đơn khác",
    });
    expect(book.pendingCancellationOf(order.orderId)).toMatchObject({
      reasonCode: "DUPLICATE_ORDER",
      note: "Đã đặt lại ở đơn khác",
    });
    // The order itself did not change, and a second request is not offered.
    expect(screen.getByRole("heading", { name: "Đang sản xuất" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ }),
    ).not.toBeInTheDocument();
  });

  it("asks for a note when the reason is 'other', before anything is sent", async () => {
    renderWithProviders(<OrderDetailScreen orderId={seeded("IN_FULFILMENT").orderId} />);
    await userEvent.click(await request());
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Lý do khác" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu hủy" }));

    expect(await within(dialog).findByText(/Vui lòng nhập lý do khi chọn/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("shows a request already waiting from the order itself, and does not offer another", async () => {
    const order = seeded("ON_HOLD");
    // Asked earlier (another tab, an earlier visit): the order detail carries it.
    book.cancel(order.orderId, { reasonCode: "CUSTOMER_REQUEST" });
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    expect(await screen.findByText("Đã gửi yêu cầu hủy")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ }),
    ).not.toBeInTheDocument();
  });

  it("learns a request is already waiting from the BE's 409, and shows that state", async () => {
    const order = seeded("ON_HOLD");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await userEvent.click(await request());
    // Asked meanwhile (another tab): the BE knows, this open page does not.
    book.cancel(order.orderId, { reasonCode: "CUSTOMER_REQUEST" });
    await giveReason();
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu hủy" }));

    expect(await screen.findByText("Đã gửi yêu cầu hủy")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("says the BE refused when the order was packed meanwhile (409 ORDER_NOT_CANCELLABLE)", async () => {
    const order = seeded("IN_FULFILMENT");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await userEvent.click(await request());
    book = createMockOrderBook(CUSTOMER, [{ ...order, status: "SHIPPED" }]);
    await giveReason();
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu hủy" }));

    expect(
      await within(screen.getByRole("dialog")).findByText(/không thể hủy\. Nếu cần trả hàng/),
    ).toBeInTheDocument();
  });
});

describe("OrderDetailScreen: what the BE reports about the order", () => {
  it("shows the timeline oldest first, one step per customer-facing status", async () => {
    const order = seeded("IN_FULFILMENT"); // READY_TO_FULFILL + IN_FULFILMENT are one step: Đang chuẩn bị hàng
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await userEvent.click(await screen.findByRole("button", { name: "Lịch sử đơn hàng" }));

    const timeline = screen.getByRole("region", { name: "Lịch sử đơn hàng" });
    const steps = within(timeline).getAllByRole("listitem");
    expect(steps.map((step) => step.querySelector("p")?.textContent)).toEqual([
      "Chờ thanh toán",
      "Đã xác nhận",
      "Đang sản xuất",
      "Đang chuẩn bị hàng",
    ]);
    expect(within(steps[0]!).getByText(/\d{4}/)).toBeInTheDocument();
  });

  it("gives the reason on the cancellation step, in words", async () => {
    const order = seedMockOrders(CUSTOMER).find(
      (o) =>
        o.customerId === CUSTOMER &&
        o.status === "CANCELLED" &&
        o.history.at(-1)?.reasonCode === "PAYMENT_NOT_RECEIVED",
    )!;
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await userEvent.click(await screen.findByRole("button", { name: "Lịch sử đơn hàng" }));
    expect(screen.getByText("Lý do: Chưa nhận được thanh toán đúng hạn")).toBeVisible();
  });

  it("shows a deposit order's installments: the deposit paid, the rest due before delivery", async () => {
    const order = seedMockOrders(CUSTOMER).find(
      (o) => o.customerId === CUSTOMER && o.paymentTerm === "DEPOSIT" && o.status === "CONFIRMED",
    )!;
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await openPaper("Thanh toán");

    const payment = await screen.findByRole("region", { name: "Thanh toán" });
    const list = await within(payment).findByRole("list", { name: "Các đợt thanh toán" });
    const [deposit, rest] = within(list).getAllByRole("listitem");
    expect(deposit).toHaveTextContent(/Đợt 1 · Đặt cọc.*Khi ký/);
    expect(within(deposit!).getByText("Đã thanh toán")).toBeInTheDocument();
    expect(rest).toHaveTextContent(/Thanh toán trước giao/);
    expect(
      within(rest!).getByRole("button", { name: /Xem thông tin chuyển khoản/ }),
    ).toBeInTheDocument();
    // Inside the order the rows do not link back to the order or its contract.
    expect(within(list).queryByText(/^Đơn SO-/)).not.toBeInTheDocument();
  });

  it("shows a credit order's installment due after delivery, payable early", async () => {
    const order = seedMockOrders(CUSTOMER).find(
      (o) =>
        o.customerId === CUSTOMER &&
        o.paymentTerm === "CREDIT" &&
        !["DRAFT", "DELIVERED", "COMPLETED", "CANCELLED", "RETURNED"].includes(o.status),
    )!;
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await openPaper("Thanh toán");

    const payment = await screen.findByRole("region", { name: "Thanh toán" });
    expect(await within(payment).findByText(/Sau giao \+ 30 ngày/)).toBeInTheDocument();
    expect(within(payment).getByText("Chưa đến hạn")).toBeInTheDocument();
    expect(
      within(payment).getByRole("button", { name: /Xem thông tin chuyển khoản/ }),
    ).toBeInTheDocument();
  });

  // CustomerOrdersService#production counts nothing until the goods are in the warehouse.
  it("says of an order being printed that it is, with the pieces it is of", async () => {
    const order = seeded("IN_PRODUCTION");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    // The sheet such an order stands at: it lies open.
    const printing = within(await screen.findByRole("region", { name: "Sản xuất" }));
    const printed = order.lines.find((line) => line.designSnapshotId)!;
    expect(printing.getByText("Đang sản xuất")).toBeInTheDocument();
    expect(printing.getByText(`${formatNumber(printed.quantity)} cái`)).toBeInTheDocument();
    expect(printing.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(printing.queryByText(/chưa bắt đầu/i)).not.toBeInTheDocument();
  });

  it("tells a customer why an ON_HOLD order waits, without the internal reason", async () => {
    const order = seeded("ON_HOLD");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    expect(await screen.findByText("Đơn đang được chúng tôi xem xét.")).toBeInTheDocument();
  });

  it("shows where delivery stands, as recorded by staff", async () => {
    renderWithProviders(<OrderDetailScreen orderId={seeded("SHIPPED").orderId} />);
    await openPaper("Giao hàng");
    const delivery = await screen.findByRole("region", { name: "Giao hàng" });
    // The last thing that happened, in large; that it is on its way the cover has said.
    expect(within(delivery).getByText(/^Rời kho/)).toBeInTheDocument();
  });

  it("asks for no money for an order cancelled before its contract", async () => {
    const cancelled = seedMockOrders(CUSTOMER).find(
      (o) => o.customerId === CUSTOMER && o.status === "CANCELLED" && o.paidAmount === 0,
    )!;
    renderWithProviders(<OrderDetailScreen orderId={cancelled.orderId} />);
    await openPaper("Thanh toán");
    const payment = within(await screen.findByRole("region", { name: "Thanh toán" }));
    expect(await payment.findByText(/không có khoản nào phải thanh toán/)).toBeInTheDocument();
    expect(payment.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("OrderDetailScreen: asking about an order on hold", () => {
  const held = (term: "PREPAID" | "CREDIT") =>
    seedMockOrders(CUSTOMER).find(
      (o) => o.customerId === CUSTOMER && o.status === "ON_HOLD" && o.paymentTerm === term,
    ) ?? { ...seeded("ON_HOLD"), paymentTerm: term };

  it("says nothing about production or the warehouse for a hold other than credit (WF-02 LC-4)", async () => {
    // Such a hold can come anywhere from CONFIRMED to PACKED, so neither "not yet" nor "already" is safe.
    const order = held("PREPAID");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    const open = await screen.findByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ });
    const help = screen.getByRole("region", { name: "Cần hỗ trợ?" });
    expect(within(help).getByText(/Đơn đang được chúng tôi xem xét/)).toBeInTheDocument();
    expect(within(help).queryByText(/sản xuất hoặc kho/)).not.toBeInTheDocument();

    await userEvent.click(open);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Đơn đang được chúng tôi xem xét/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/sản xuất hoặc kho/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/hoàn toàn bộ/)).not.toBeInTheDocument();
  });

  it("names the credit approval when that is what the order waits for", async () => {
    const order = held("CREDIT");
    book = createMockOrderBook(CUSTOMER, [order]);
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);
    await screen.findByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ });
    const help = screen.getByRole("region", { name: "Cần hỗ trợ?" });
    expect(
      within(help).getByText(
        /Đơn đang chờ duyệt hạn mức công nợ, chưa chuyển cho sản xuất hoặc kho/,
      ),
    ).toBeInTheDocument();
  });

  it("tells a customer on a credit hold that a refusal refunds everything paid (WF-02 Q-10)", async () => {
    const order = held("CREDIT");
    book = createMockOrderBook(CUSTOMER, [order]);
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    const refund =
      "Nếu hạn mức không được duyệt, hợp đồng bị hủy bỏ và Quý khách được hoàn lại toàn bộ số tiền đã trả.";
    // The cover names the hold, then the refund.
    expect(
      await screen.findByText(`Đơn đang chờ duyệt hạn mức công nợ. ${refund}`),
    ).toBeInTheDocument();
    const help = screen.getByRole("region", { name: "Cần hỗ trợ?" });
    expect(within(help).getByText(new RegExp(refund))).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ }));
    expect(within(screen.getByRole("dialog")).getByText(new RegExp(refund))).toBeInTheDocument();
  });

  it("keeps the production wording for an order that really is released", async () => {
    renderWithProviders(<OrderDetailScreen orderId={seeded("IN_PRODUCTION").orderId} />);
    await userEvent.click(await screen.findByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ }));
    expect(
      within(screen.getByRole("dialog")).getByText(/Đơn đã được chuyển cho sản xuất hoặc kho/),
    ).toBeInTheDocument();
  });
});

describe("OrderDetailScreen: a cancellation request that is no longer waiting", () => {
  /** Its heading also carries where the request stands. */
  const requestCard = async () =>
    (await screen.findByRole("heading", { name: /^Yêu cầu hủy đơn/ })).closest("section")!;

  it("says an EXPIRED request was closed because the order moved on, in Vietnamese, never the system's English", async () => {
    const order = seeded("SHIPPED"); // the seed's shipped order carries a request closed by the system
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    const card = await requestCard();
    expect(card).toHaveTextContent(/^Yêu cầu hủy đơn đã đóng/);
    expect(card).toHaveTextContent(/trước khi yêu cầu được duyệt/);
    expect(document.body.textContent).not.toMatch(/Closed: the order is/);
    // Not "waiting": no pending alert, and an order this far cannot be asked about again.
    expect(screen.queryByText("Đã gửi yêu cầu hủy")).not.toBeInTheDocument();
  });

  it("shows a refused request with the answer written to it, and lets the customer ask again", async () => {
    const order = seeded("IN_PRODUCTION");
    book.cancel(order.orderId, { reasonCode: "CUSTOMER_REQUEST" });
    book.closeCancellationRequest(order.orderId, "REJECTED", "Đơn đã in xong, không hủy được.");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    const card = await requestCard();
    expect(within(card).getByText("Không được chấp nhận")).toBeInTheDocument();
    expect(card).toHaveTextContent("Chúng tôi trả lời: Đơn đã in xong, không hủy được.");
    expect(
      await screen.findByRole("button", { name: /Gửi yêu cầu hủy đơn hàng/ }),
    ).toBeInTheDocument();
  });

  it("shows an accepted request", async () => {
    const order = seeded("IN_PRODUCTION");
    book.cancel(order.orderId, { reasonCode: "CUSTOMER_REQUEST" });
    book.closeCancellationRequest(order.orderId, "APPROVED");
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    expect(await screen.findByText("Đã chấp nhận")).toBeInTheDocument();
  });

  it("shows a waiting request as waiting, not in the closed-request card", async () => {
    const order = seeded("IN_PRODUCTION");
    book.cancel(order.orderId, { reasonCode: "CUSTOMER_REQUEST" });
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    expect(await screen.findByText("Đã gửi yêu cầu hủy")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Yêu cầu hủy đơn/ })).not.toBeInTheDocument();
  });

  it("is neutral about a request status newer than this FE", async () => {
    const order = seeded("IN_PRODUCTION");
    const real = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      const result = (await real(url, config)) as { data: Record<string, unknown> };
      return url.startsWith("/orders/me/")
        ? {
            data: {
              ...result.data,
              cancellationRequest: {
                status: "ESCALATED",
                requestedAt: "2026-10-20T08:00:00Z",
              },
            },
          }
        : result;
    });
    renderWithProviders(<OrderDetailScreen orderId={order.orderId} />);

    const card = await requestCard();
    expect(within(card).getByText("Đang cập nhật")).toBeInTheDocument();
    expect(card).not.toHaveTextContent("ESCALATED");
  });
});
