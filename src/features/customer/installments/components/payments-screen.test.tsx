import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notificationDto } from "@/features/notification/schemas";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { seedMockCustomerNotifications } from "@/lib/api/mock-fixtures/notifications";
import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { stubSeen } from "../../shared/seen-stub";
import { PAYMENTS_POLL_MS } from "../live";
import { PaymentsScreen } from "./payments-screen";

const id = (n: number) => `6c7d8e9f-0000-4000-8000-00000000000${n}`;
const paid = beInstallment({ installmentId: id(1), seq: 1 });
const notDue = beInstallment({
  installmentId: id(2),
  seq: 2,
  name: "Trước giao",
  milestone: "BEFORE_DELIVERY",
  status: "NOT_DUE",
  paidAmount: 0,
  outstanding: 200_000,
  dueDate: undefined,
});
const due = beInstallment({
  installmentId: id(3),
  seq: 3,
  name: "Sau giao đợt 1",
  status: "DUE",
  paidAmount: 0,
  outstanding: 300_000,
  dueDate: "2099-12-01",
});
const overdue = beInstallment({
  installmentId: id(4),
  seq: 4,
  name: "Sau giao đợt 2",
  status: "PARTIALLY_PAID",
  overdue: true,
  paidAmount: 100_000,
  outstanding: 254_900,
  dueDate: "2026-10-01",
});

const READS = ["payment-installments:READ"];
const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

/** The BE as the page asks it: `items` may change between two readings. */
function backend(
  items: () => unknown[] = () => [paid, notDue, due, overdue],
  permissions: string[] = READS,
) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    }
    if (url === "/installments/me") return { data: pageOf(items()) };
    if (url === "/installments/me/bank-transactions") return { data: pageOf([]) };
    if (url.startsWith("/orders/me/")) {
      return { data: { lines: [{ sku: "CUP-1", designName: "Ly mùa lễ hội" }] } };
    }
    if (url.endsWith("/transfer-instructions")) {
      const installmentId = url.split("/").at(-2)!;
      return {
        data: {
          installmentId,
          contractNumber: "HD-20261108-000007-1",
          orderNumber: "SO-20260907-000431",
          seq: 4,
          name: "Sau giao đợt 2",
          bankName: "Vietcombank",
          accountNumber: "0071000888999",
          accountName: "CONG TY TNHH STOCKFLOW",
          amountDue: 254_900,
          currency: "VND",
          reference: `HD-20261108-000007-1 DOT${installmentId.at(-1)}`,
          vietQr: "mock-vietqr-payload",
        },
      };
    }
    // A settled answer: anything else would be asked for again.
    throw new ApiError(404, "NOT_FOUND", `nothing at ${url}`);
  });
}

const slip = () => screen.findByRole("region", { name: "Phiếu chuyển khoản" });
const transferButtons = () =>
  screen.getAllByRole("button", { name: /^(Xem|Đang hiện) thông tin chuyển khoản/ });

beforeEach(() => {
  stubSeen();
  signIn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  signOut();
});

describe("PaymentsScreen (SF-UX-39)", () => {
  it("lists what is still to pay under its order, the overdue one first, its slip lying ready", async () => {
    const get = backend();
    renderWithProviders(<PaymentsScreen />);

    const group = await screen.findByRole("region", { name: /^Ly mùa lễ hội Đơn / });
    const rows = within(group).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(/Quá hạn/);
    expect(rows[1]).toHaveTextContent("Chờ thanh toán");
    const later = within(
      screen.getByRole("region", { name: /^Chưa đến hạn\s*· 1 đợt · 200\.000/ }),
    );
    expect(later.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("region", { name: /^Đến hạn\s*· 2 đợt · 554\.900/ })).toContainElement(
      group,
    );
    expect(get).toHaveBeenCalledWith(
      "/installments/me",
      expect.objectContaining({ params: { page: 0, size: 200 } }),
    );
    expect(within(group).getByRole("link", { name: /^Hợp đồng/ })).toHaveAttribute(
      "href",
      `/account/orders/${due.orderId}?tab=contract`,
    );

    expect(await within(await slip()).findByText("HD-20261108-000007-1 DOT4")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Mã VietQR chuyển khoản" })).toBeInTheDocument();
    expect(transferButtons().map((button) => button.getAttribute("aria-pressed"))).toEqual([
      "true",
      "false",
    ]);
  });

  it("puts another installment on the slip from its row, or by stepping through those due", async () => {
    backend();
    const user = userEvent.setup();
    renderWithProviders(<PaymentsScreen />);
    await screen.findByText("HD-20261108-000007-1 DOT4");

    await user.click(screen.getByRole("button", { name: /^Chuyển khoản trước, Đợt 2/ }));
    expect(await screen.findByText("HD-20261108-000007-1 DOT2")).toBeInTheDocument();
    expect(screen.queryByText("HD-20261108-000007-1 DOT4")).not.toBeInTheDocument();

    await user.click(transferButtons()[0]!);
    await user.click(await screen.findByRole("button", { name: "Đợt tiếp theo" }));
    expect(await screen.findByText("HD-20261108-000007-1 DOT3")).toBeInTheDocument();
    // Two are due: the one not due yet is no step of theirs.
    expect(screen.getByRole("button", { name: "Đợt tiếp theo" })).toBeDisabled();
  });

  it("starts at the installment a payment reminder links to", async () => {
    const notice = notificationDto.parse(
      seedMockCustomerNotifications().find((row) => row.category === "PAYMENT_REMINDER"),
    );
    const searchParams = new URL(notice.link!, "https://storefront.test").search;
    const installmentId = new URLSearchParams(searchParams).get("installment")!;
    const get = backend(() => [overdue, beInstallment({ ...due, installmentId })]);
    renderWithProviders(<PaymentsScreen />, { searchParams });
    expect(
      await screen.findByText(`HD-20261108-000007-1 DOT${installmentId.at(-1)}`),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      `/installments/me/${installmentId}/transfer-instructions`,
      expect.anything(),
    );
  });

  it("brings a linked installment into the window, whatever the filter leaves out", async () => {
    backend();
    const scroll = vi.fn();
    vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(scroll);
    renderWithProviders(<PaymentsScreen />, {
      searchParams: `?loc=qua-han&installment=${notDue.installmentId}`,
    });
    expect(await screen.findByText("HD-20261108-000007-1 DOT2")).toBeInTheDocument();
    const row = document.getElementById(`installment-${notDue.installmentId}`);
    expect(row).toHaveTextContent("Đang hiện");
    expect(row).toHaveFocus();
    expect(scroll).toHaveBeenCalled();
  });

  it("opens the fold of the paid ones for a link to one of them", async () => {
    backend();
    renderWithProviders(<PaymentsScreen />, { searchParams: `?installment=${paid.installmentId}` });
    const list = await screen.findByRole("list", { name: "Đã thanh toán" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    // There is nothing to transfer for it: the slip stays at what is due.
    expect(await screen.findByText("HD-20261108-000007-1 DOT4")).toBeInTheDocument();
  });

  it("asks alone for a linked installment past the page it read, and says when there is none", async () => {
    const get = backend();
    const unlisted = id(9);
    renderWithProviders(<PaymentsScreen />, { searchParams: `?installment=${unlisted}` });
    expect(
      await screen.findByText("Không tìm thấy đợt thanh toán trong liên kết."),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/installments/me/${unlisted}`, expect.anything());
  });

  it.each([
    ["qua-han", "payments-due"],
    ["chua-den-han", "payments-later"],
    ["da-tra", "payments-paid"],
  ])("goes to its part of the page for the old address ?loc=%s", async (loc, place) => {
    backend();
    const led: string[] = [];
    vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(function (
      this: HTMLElement,
    ) {
      led.push(this.id);
    });
    renderWithProviders(<PaymentsScreen />, { searchParams: `?loc=${loc}` });
    await screen.findByText("HD-20261108-000007-1 DOT4");
    expect(led).toEqual([place]);
    // Nothing is left out.
    expect(screen.getAllByRole("region", { name: /^(Đến hạn|Chưa đến hạn)/ })).toHaveLength(2);
  });

  it("says on the slip what came already and is still looked into, with whom to ask", async () => {
    backend(() => [{ ...due, receivedUnderReview: 210_000 }]);
    renderWithProviders(<PaymentsScreen />);
    const paper = within(await slip());
    expect(await paper.findByText(/^Số tiền dưới đây chưa trừ 210\.000/)).toHaveTextContent(
      /đã nhận, chúng tôi đang kiểm khoản này/,
    );
    expect(paper.getByRole("link", { name: "Nhắn về khoản này" })).toHaveAttribute(
      "href",
      `/chat/new?kind=ORDER&id=${due.orderId}`,
    );
  });

  it("folds the paid ones away until they are asked for", async () => {
    backend();
    renderWithProviders(<PaymentsScreen />);
    const fold = await screen.findByRole("button", { name: "Đã thanh toán (1)" });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    await userEvent.setup().click(fold);
    const list = screen.getByRole("list", { name: "Đã thanh toán" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(
      within(list).queryByRole("button", { name: /thông tin chuyển khoản/ }),
    ).not.toBeInTheDocument();
  });

  it("tells a paid one by its goods, and opens what paid it without saying the amount twice", async () => {
    const get = backend();
    const answer = get.getMockImplementation()!;
    const receipt = {
      receiptId: "7a8b0000-0000-4000-8000-000000000001",
      reference: "FT26251000001",
      receivedOn: "2026-09-08",
      amount: paid.paidAmount,
      status: "RECORDED",
      recordedAt: "2026-09-08T03:00:00Z",
    };
    get.mockImplementation(async (url, config) =>
      url === `/installments/me/${paid.installmentId}`
        ? { data: { ...paid, receipts: [receipt] } }
        : answer(url, config),
    );
    renderWithProviders(<PaymentsScreen />, { searchParams: "?loc=da-tra" });
    const list = await screen.findByRole("list", { name: "Đã thanh toán" });
    const row = within(within(list).getByRole("listitem"));
    expect(await row.findByRole("link", { name: "Ly mùa lễ hội" })).toHaveAttribute(
      "href",
      `/account/orders/${paid.orderId}?tab=payments`,
    );
    expect(row.getByText(`Đơn ${paid.orderNumber}`)).toBeInTheDocument();
    expect(row.getByText("08/09/2026")).toBeInTheDocument();
    await userEvent
      .setup()
      .click(row.getByRole("button", { name: /^Các lần đã thanh toán, Đợt 1/, expanded: false }));
    expect(await row.findByText("FT26251000001")).toBeInTheDocument();
    expect(row.getAllByText(/152\.100/)).toHaveLength(1);
  });

  it("opens that fold for the old address of the paid ones", async () => {
    backend();
    renderWithProviders(<PaymentsScreen />, { searchParams: "?loc=da-tra" });
    expect(await screen.findByRole("button", { name: "Đã thanh toán (1)" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("says on its cover what is due now, and how much of it is late", async () => {
    backend();
    renderWithProviders(<PaymentsScreen />);
    // Due now: the DUE one (300.000) and the overdue one (254.900); the NOT_DUE and PAID ones are not.
    expect((await screen.findByText("Số tiền đến hạn")).nextElementSibling).toHaveTextContent(
      /554\.900/,
    );
    expect(screen.getByText(/254\.900.*đã quá hạn/)).toBeInTheDocument();
  });

  it("says when nothing is due, and lays the reconciliation record where the slip lies when nothing is owed", async () => {
    backend(() => [paid]);
    renderWithProviders(<PaymentsScreen />);
    expect(await screen.findByText("Quý khách không có khoản nào đến hạn.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Phiếu chuyển khoản" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Biên bản đối chiếu công nợ" })).toHaveLength(1);
  });

  it("tells a customer with no contract yet how they will pay, and where their orders are", async () => {
    backend(() => []);
    renderWithProviders(<PaymentsScreen />);
    expect(await screen.findByText("Quý khách chưa có đợt thanh toán nào.")).toBeInTheDocument();
    const moments = within(screen.getByRole("region", { name: "Hợp đồng được trả theo đợt" }));
    expect(moments.getAllByRole("listitem").map((item) => item.firstChild?.textContent)).toEqual([
      "Khi ký hợp đồng",
      "Trước khi giao hàng",
      "Sau khi giao hàng",
    ]);
    expect(moments.getByRole("link", { name: "Xem đơn hàng" })).toHaveAttribute(
      "href",
      "/account/orders",
    );
  });

  it("asks again every few seconds while money is due, and says on the slip that it came", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let rows: unknown[] = [overdue, due];
      const get = backend(() => rows);
      renderWithProviders(<PaymentsScreen />);
      await screen.findByText("HD-20261108-000007-1 DOT4");
      const reads = () => get.mock.calls.filter(([url]) => url === "/installments/me").length;
      const before = reads();
      rows = [
        { ...overdue, status: "PAID", overdue: false, paidAmount: 354_900, outstanding: 0 },
        due,
      ];
      await vi.advanceTimersByTimeAsync(PAYMENTS_POLL_MS + 100);
      expect(reads()).toBeGreaterThan(before);
      expect(await within(await slip()).findByText("Đã nhận đủ tiền")).toBeInTheDocument();
      // The one just paid stays until the customer goes on to the next.
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await user.click(screen.getByRole("button", { name: "Trả đợt tiếp theo" }));
      expect(await screen.findByText("HD-20261108-000007-1 DOT3")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves a slip that could not be read as it is, for the customer to ask for again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const get = backend(() => [due]);
      const answer = get.getMockImplementation()!;
      let down = true;
      get.mockImplementation(async (url, config) => {
        if (url.endsWith("/transfer-instructions") && down)
          throw new ApiError(400, "BAD_REQUEST", "down");
        return answer(url, config);
      });
      renderWithProviders(<PaymentsScreen />);
      const asked = () => get.mock.calls.filter(([url]) => url.endsWith("/transfer-instructions"));
      const failed = "Chưa tải được phiếu chuyển khoản.";
      expect(await within(await slip()).findByText(failed)).toBeInTheDocument();
      expect(asked()).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(PAYMENTS_POLL_MS + 100);
      expect(asked()).toHaveLength(1);
      expect(within(await slip()).getByText(failed)).toBeInTheDocument();

      down = false;
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await user.click(within(await slip()).getByRole("button", { name: "Thử lại" }));
      expect(await screen.findByText("HD-20261108-000007-1 DOT3")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers to read the list again when it could not be read", async () => {
    const answer = backend(() => [paid]).getMockImplementation()!;
    let down = true;
    vi.spyOn(api, "get").mockImplementation(async (url, config) => {
      if (url === "/installments/me" && down) throw new ApiError(400, "BAD_REQUEST", "down");
      return answer(url, config);
    });
    renderWithProviders(<PaymentsScreen />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa tải được các đợt thanh toán");
    down = false;
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("button", { name: "Đã thanh toán (1)" })).toBeInTheDocument();
  });

  it("says so when the account cannot read installments", async () => {
    const get = backend(undefined, []);
    renderWithProviders(<PaymentsScreen />);
    expect(
      await screen.findByRole("heading", { name: "Tài khoản này chưa xem được lịch thanh toán" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Nhắn cho chúng tôi/ })).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith("/installments/me", expect.anything());
  });
});
