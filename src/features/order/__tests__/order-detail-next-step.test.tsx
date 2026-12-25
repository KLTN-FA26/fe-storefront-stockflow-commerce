import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { beInvoice } from "@/lib/einvoices/__tests__/fixtures";
import { beInstallment, beOrderInstallments } from "@/lib/installments/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderCover } from "../components/order-cover";
import { OrderDetailScreen } from "../components/order-detail-screen";
import { OrderHelpCard, returnWindowText } from "../components/order-help-card";
import { orderStanding } from "../order-standing";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

import type { Order } from "../types";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

const contractId = "c0a70000-0000-4000-8000-000000000009";
const sentContract = {
  id: contractId,
  contractNumber: "HD-20260907-000431-1",
  orderId,
  orderNumber: beOrder.orderNumber,
  status: "SENT",
  totals: { netAmount: 469444, taxAmount: 37556, totalAmount: 507000 },
  returnWindowDays: 10,
  version: 1,
};

const standingOf = (of: Order) => orderStanding(of, { contract: null, step: null, delivery: null });

/** Routes GET to the order, its contract (404 when none) and its installments (404 when none). */
function backend({
  order,
  contract,
  installments,
  invoices = [],
  permissions = [],
}: {
  order: Record<string, unknown>;
  contract?: Record<string, unknown>;
  installments?: Record<string, unknown>;
  invoices?: Record<string, unknown>[];
  permissions?: string[];
}) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    }
    if (url === `/orders/me/${orderId}`) return { data: order };
    if (url === `/orders/me/${orderId}/contract`) {
      if (contract) return { data: contract };
      throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "none");
    }
    if (url === `/installments/me/orders/${orderId}`) {
      if (installments) return { data: installments };
      throw new ApiError(404, "INSTALLMENT_NOT_FOUND", "none");
    }
    if (url === "/einvoices/me") {
      // The last to be answered: asked for once the permissions are known.
      await new Promise((resolve) => setTimeout(resolve, 50));
      return {
        data: {
          items: invoices,
          page: 0,
          size: 20,
          totalElements: invoices.length,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      };
    }
    if (url === `/fulfillment/orders/me/${orderId}/vehicles`) {
      return {
        data: [
          {
            loadCode: "LD-20261110-0001",
            carrierName: "Vận tải Minh Phát",
            waybillNo: "MP-998877",
            vehiclePlate: "51C-123.45",
          },
        ],
      };
    }
    if (url.endsWith("/transfer-instructions")) {
      return {
        data: {
          installmentId: "6c7d8e9f-0000-4000-8000-000000000002",
          contractNumber: "HD-20261108-000007-1",
          orderNumber: beOrder.orderNumber,
          seq: 1,
          name: "Đặt cọc",
          bankName: "Vietcombank",
          accountNumber: "0071000888999",
          accountName: "CONG TY TNHH STOCKFLOW",
          amountDue: 152_100,
          currency: "VND",
          reference: "HD-20261108-000007-1 DOT1",
        },
      };
    }
    throw new ApiError(404, "NOT_FOUND", `No fake route for ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("delivery tracking under the status step (17 §5.2, BR-27)", () => {
  it("tells of the delivery from the shipping step on, and asks for the vehicles only then", async () => {
    const get = backend({ order: { ...beOrder, status: "SHIPPED", statusGroup: "SHIPPING" } });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    expect(await screen.findByRole("heading", { name: /^Lần giao/ })).toBeInTheDocument();
    expect(await screen.findByText(/Vận tải Minh Phát/)).toBeInTheDocument();
    expect(get.mock.calls.map(([url]) => url)).toContain(
      `/fulfillment/orders/me/${orderId}/vehicles`,
    );
  });

  it("shows the vehicle while the group is still 'Đang chuẩn bị hàng' once a batch has been handed over", async () => {
    const get = backend({
      order: {
        ...beOrder,
        status: "PREPARING",
        statusGroup: "PREPARING",
        deliveryState: "IN_TRANSIT",
      },
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    expect(await screen.findByRole("heading", { name: "Đang chuẩn bị hàng" })).toBeInTheDocument();
    // The plate is what one looks out for.
    expect(await screen.findByText(/51C-123\.45/)).toBeInTheDocument();
    expect(get.mock.calls.map(([url]) => url)).toContain(
      `/fulfillment/orders/me/${orderId}/vehicles`,
    );
  });

  it("does not ask for vehicles while preparing and nothing has been shipped", async () => {
    const get = backend({
      order: { ...beOrder, status: "PREPARING", statusGroup: "PREPARING" },
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    await screen.findByRole("heading", { name: "Đang chuẩn bị hàng" });
    expect(screen.queryByRole("heading", { name: /^Lần giao/ })).not.toBeInTheDocument();
    expect(get.mock.calls.map(([url]) => url)).not.toContain(
      `/fulfillment/orders/me/${orderId}/vehicles`,
    );
  });

  it("neither shows nor reads it before the goods are on a vehicle", async () => {
    const get = backend({
      order: { ...beOrder, status: "PENDING_PAYMENT", statusGroup: "AWAITING_PAYMENT" },
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    await screen.findByRole("heading", { level: 2, name: "Chờ thanh toán" });
    // The sheet where it would stand, opened by hand.
    await userEvent.setup().click(screen.getByRole("tab", { name: "Giao hàng" }));
    expect(screen.getByRole("region", { name: "Giao hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Lần giao/ })).not.toBeInTheDocument();
    expect(get.mock.calls.map(([url]) => url)).not.toContain(
      `/fulfillment/orders/me/${orderId}/vehicles`,
    );
  });
});

describe("the cover of an order — the next step (SF-UX-29)", () => {
  it("leads to an open supplementary quote before the signature (§6.4, UX round 3)", async () => {
    const quoteId = "5a1e0000-0000-4000-8000-000000000009";
    backend({
      order: { ...beOrder, status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" },
      contract: {
        ...sentContract,
        openSupplement: {
          quoteId,
          quoteNumber: "QT-1-BS1",
          status: "SENT",
          visibleToCustomer: true,
        },
      },
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    const next = await screen.findByRole("region", { name: "Việc tiếp theo" });
    expect(await within(next).findByRole("link", { name: "Xem báo giá bổ sung" })).toHaveAttribute(
      "href",
      `/account/quotes/${quoteId}`,
    );
    expect(within(next).queryByRole("button", { name: /ký hợp đồng/i })).toBeNull();
  });

  it("asks nothing more of a customer who has signed: the order waits for our signature", async () => {
    backend({
      order: { ...beOrder, status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" },
      contract: {
        ...sentContract,
        status: "CUSTOMER_SIGNED",
        customerSignedAt: "2026-12-20T03:00:00Z",
        canSign: false,
      },
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Chờ công ty ký hợp đồng" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Việc tiếp theo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ký/i })).not.toBeInTheDocument();
  });

  it("points at the signing steps while it waits, with one download button on the page (sf-07)", async () => {
    backend({
      order: { ...beOrder, status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" },
      contract: sentContract,
    });
    const onUrlUpdate = vi.fn();
    renderWithProviders(<OrderDetailScreen orderId={orderId} />, { onUrlUpdate });

    const next = await screen.findByRole("region", { name: "Việc tiếp theo" });
    await userEvent
      .setup()
      .click(await within(next).findByRole("button", { name: "Xem và ký hợp đồng" }));
    expect(screen.getByRole("tab", { name: "Hợp đồng" })).toHaveAttribute("aria-selected", "true");
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?tab=contract" }),
    );
    // The contract's own sheet is the one way to download it.
    expect(
      await screen.findByRole("button", { name: "Tải hợp đồng HD-20260907-000431-1" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Tải hợp đồng/ })).toHaveLength(1);
  });

  it("pays the installment due now from the cover: its amount and day, and opens its transfer", async () => {
    const plan = beOrderInstallments({
      installments: [
        beInstallment({
          status: "DUE",
          paidAmount: 0,
          outstanding: 152_100,
          dueDate: "2099-11-26",
          paidAt: undefined,
        }),
      ],
    });
    backend({
      order: { ...beOrder, status: "PENDING_PAYMENT", statusGroup: "AWAITING_PAYMENT" },
      installments: plan,
    });
    const user = userEvent.setup();
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    const state = await screen.findByRole("heading", { level: 2, name: "Chờ thanh toán" });
    expect(
      screen.getByText("Đơn được làm tiếp sau khi Quý khách trả đợt 1. Hạn 26/11/2099."),
    ).toBeInTheDocument();
    const next = await screen.findByRole("region", { name: "Việc tiếp theo" });
    expect(next).toHaveTextContent(/Thanh toán đợt 1: 152\.100\s₫/);
    const pay = within(next).getByRole("button", { name: "Chuyển khoản" });
    await user.click(pay);
    expect(await screen.findByText("HD-20261108-000007-1 DOT1")).toBeInTheDocument();
    const payment = screen.getByRole("region", { name: "Thanh toán" });
    expect(state.compareDocumentPosition(payment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Thanh toán" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // Closed by hand, the cover's button opens it again.
    await user.click(screen.getByRole("button", { name: /^Ẩn thông tin chuyển khoản/ }));
    expect(screen.queryByText("HD-20261108-000007-1 DOT1")).not.toBeInTheDocument();
    await user.click(pay);
    expect(await screen.findByText("HD-20261108-000007-1 DOT1")).toBeInTheDocument();
    // Brought to the installment itself, for keyboard and screen-reader users too.
    await waitFor(() =>
      expect(document.activeElement?.id).toBe(`installment-${plan.installments[0]!.installmentId}`),
    );
  });

  it("names a fee item by its name on the cover and among the payments, not 'đợt 21' (WF-02 FE-7)", async () => {
    const plan = beOrderInstallments({
      installments: [
        beInstallment({
          seq: 21,
          name: "Cancellation fee",
          milestone: "CANCELLATION_FEE",
          status: "DUE",
          paidAmount: 0,
          outstanding: 500_000,
          dueDate: "2099-11-26",
          paidAt: undefined,
        }),
      ],
    });
    backend({
      order: { ...beOrder, status: "PENDING_PAYMENT", statusGroup: "AWAITING_PAYMENT" },
      installments: plan,
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    const next = await screen.findByRole("region", { name: "Việc tiếp theo" });
    expect(next).toHaveTextContent(/Thanh toán phí hủy đơn: 500\.000\s₫/);
    await userEvent.setup().click(within(next).getByRole("button", { name: "Chuyển khoản" }));
    const payment = screen.getByRole("region", { name: "Thanh toán" });
    expect(await within(payment).findByText(/Phí hủy đơn/)).toBeInTheDocument();
    expect(within(payment).queryByText(/Đợt 21/)).not.toBeInTheDocument();
  });

  it("shows no next step while the order waits on the shop, and never calls the payment done while owed", async () => {
    const owed = beOrderInstallments({
      installments: [
        beInstallment({
          status: "NOT_DUE",
          paidAmount: 0,
          outstanding: 152_100,
          paidAt: undefined,
        }),
      ],
    });
    backend({
      order: { ...beOrder, status: "IN_PRODUCTION", statusGroup: "IN_PRODUCTION" },
      installments: owed,
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    await screen.findByRole("heading", { level: 2, name: "Đang sản xuất" });
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Thanh toán" })).toHaveAccessibleDescription(
        /^Đã trả 0\/1 đợt\s*, còn một phần$/,
      ),
    );
    expect(screen.queryByRole("region", { name: "Việc tiếp theo" })).not.toBeInTheDocument();
  });
});

describe("an order whose goods have come", () => {
  it("leads nowhere of its own: its delivery lies open, and what is left is to order again", async () => {
    backend({
      order: {
        ...beOrder,
        status: "DELIVERED",
        statusGroup: "DELIVERED",
        deliveryState: "DELIVERED",
      },
      installments: beOrderInstallments({ installments: [beInstallment({ status: "PAID" })] }),
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    expect(await screen.findByRole("tab", { selected: true })).toHaveAccessibleName("Giao hàng");
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Thanh toán" })).toHaveAccessibleDescription(
        /^Đã trả 1\/1 đợt/,
      ),
    );
    expect(screen.queryByRole("region", { name: "Việc tiếp theo" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: `Đặt lại đơn ${beOrder.orderNumber}` }),
    ).toBeInTheDocument();
  });
});

describe("the sheet an order opens on", () => {
  it("stays the one that lies open while the rest of the papers are read", async () => {
    backend({
      order: {
        ...beOrder,
        status: "DELIVERED",
        statusGroup: "DELIVERED",
        deliveryState: "DELIVERED",
      },
      installments: beOrderInstallments({ installments: [beInstallment({ status: "PAID" })] }),
      invoices: [beInvoice()],
      permissions: ["einvoices:READ"],
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    const papers = within(await screen.findByRole("tablist", { name: "Hồ sơ của đơn" }));
    const opened = papers.getByRole("tab", { selected: true });
    await waitFor(() =>
      expect(papers.getByRole("tab", { name: "Hóa đơn" })).toHaveAccessibleDescription(
        /^Số 1C26TAA-0000042/,
      ),
    );
    expect(opened).toHaveAttribute("aria-selected", "true");
  });
});

describe("order page details (SF-UX-31..35)", () => {
  it("holds the order's papers from its quote to its invoices, each with its one fact, and asks once for each", async () => {
    const sourceQuoteId = "5a1e0000-0000-4000-8000-000000000009";
    const get = backend({
      order: { ...beOrder, sourceQuoteId, sourceQuoteNumber: "QT-9" },
      contract: sentContract,
      installments: beOrderInstallments(),
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    const papers = within(await screen.findByRole("tablist", { name: "Hồ sơ của đơn" }));
    const sheet = (name: string) => papers.getByRole("tab", { name });
    expect(papers.getAllByRole("tab")).toHaveLength(6);
    expect(sheet("Báo giá")).toHaveAccessibleDescription(/^QT-9/);
    await waitFor(() => expect(sheet("Hợp đồng")).toHaveAccessibleDescription(/^Chờ Quý khách ký/));
    await waitFor(() =>
      expect(sheet("Thanh toán")).toHaveAccessibleDescription(/^Đã trả 1\/2 đợt/),
    );
    expect(sheet("Hóa đơn")).toHaveAccessibleDescription(/^Sau mỗi đợt giao/);
    const asked = (url: string) => get.mock.calls.filter(([one]) => one === url);
    expect(asked(`/orders/me/${orderId}/contract`)).toHaveLength(1);
    expect(asked(`/installments/me/orders/${orderId}`)).toHaveLength(1);
    // The quote is named by the order itself, and opened on its own page.
    expect(get.mock.calls.some(([url]) => url.startsWith("/quotes/"))).toBe(false);
    await userEvent.setup().click(sheet("Báo giá"));
    expect(screen.getByRole("link", { name: "Mở báo giá QT-9" })).toHaveAttribute(
      "href",
      `/account/quotes/${sourceQuoteId}`,
    );
  });

  it("says so of an order that came of no quote, and links to none", async () => {
    backend({ order: beOrder });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    const quote = await screen.findByRole("tab", { name: "Báo giá" });
    expect(quote).toHaveAccessibleDescription(/^Không qua báo giá/);
    await userEvent.setup().click(quote);
    expect(screen.getByRole("list", { name: "Các mặt hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Mở báo giá/ })).not.toBeInTheDocument();
  });

  it("shows the lines in cartons and pieces, the design, one total name with its tax beside it", async () => {
    backend({
      order: {
        ...beOrder,
        netAmount: 469444,
        taxAmount: 37556,
        lines: [
          {
            ...beOrder.lines[0],
            quantity: 20000,
            cartons: 40,
            unitsPerCarton: 500,
            designName: "Ly cà phê Nhà Mình",
          },
        ],
      },
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    await userEvent.setup().click(await screen.findByRole("tab", { name: "Báo giá" }));

    const lines = within(screen.getByRole("region", { name: "Báo giá" }));
    expect(lines.getByText("1 mặt hàng · 40 thùng")).toBeInTheDocument();
    expect(lines.getByText("Ly cà phê Nhà Mình")).toBeInTheDocument();
    expect(lines.getByText("40 thùng")).toBeInTheDocument();
    expect(lines.getByText("20.000 cái")).toBeInTheDocument();
    // The slip is the one place of the page that adds the order up.
    expect(screen.getAllByText("Tổng có thuế GTGT")).toHaveLength(1);
    const slip = within(screen.getByRole("region", { name: "Phiếu đặt in" }));
    const sum = (name: string) => slip.getByText(name).nextElementSibling;
    expect(sum("Tổng có thuế GTGT")).toHaveTextContent(/507\.000/);
    expect(sum("Tiền hàng")).toHaveTextContent(/469\.444/);
    expect(sum("Thuế GTGT")).toHaveTextContent(/37\.556/);
    // Not delivered yet: no "Đặt lại" on the cover.
    expect(screen.queryByRole("link", { name: /Đặt lại đơn/ })).not.toBeInTheDocument();
  });

  it("names the order by its goods, with its number to copy and the day it was placed", async () => {
    backend({ order: beOrder });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "TEE-CLASSIC-WHT-M" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^và 1 mặt hàng khác/)).toBeInTheDocument();
    expect(screen.getByText(`Đơn ${beOrder.orderNumber}`)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: `Sao chép mã đơn ${beOrder.orderNumber}` }),
    ).toBeInTheDocument();
    expect(screen.getByText("đặt ngày 07/09/2026")).toBeInTheDocument();
  });

  it("words the return window from the contract; its last day stands at each delivery", () => {
    expect(returnWindowText(10)).toMatch(/kèm ảnh trong 10 ngày kể từ ngày giao\.$/);
  });

  it("starts a talk about this order from its cover", () => {
    renderWithProviders(
      <OrderCover
        order={orderDtoSchema.parse(beOrder)}
        standing={standingOf(orderDtoSchema.parse(beOrder))}
        returnHref={null}
        next={null}
      />,
    );
    expect(
      screen.getByRole("link", { name: `Nhắn về đơn ${beOrder.orderNumber}` }),
    ).toHaveAttribute("href", `/chat/new?kind=ORDER&id=${orderId}`);
  });

  it("says in the help card how long a return may be asked for, by the contract's own period", () => {
    const order = orderDtoSchema.parse({
      ...beOrder,
      status: "DELIVERED",
      statusGroup: "DELIVERED",
    });
    renderWithProviders(
      <OrderHelpCard
        order={order}
        onCancel={() => {}}
        mayCancel
        requestPending={false}
        returnable
        windowDays={10}
      />,
    );
    expect(screen.getByText(/trong 10 ngày kể từ ngày giao/)).toBeInTheDocument();
  });
});

describe("final round order next step", () => {
  it("shows a revised draft as CONTRACT_UPDATING without a signing invitation", async () => {
    backend({
      order: { ...beOrder, status: "DRAFT", statusGroup: "CONTRACT_UPDATING" },
      contract: { ...sentContract, status: "CHANGES_REQUESTED", canSign: true },
      permissions: ["sales-orders:UPDATE"],
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Hợp đồng đang được cập nhật" }),
    ).toBeInTheDocument();
    // Its contract lies open, as the paper being worked on, and asks for nothing.
    expect(await screen.findByText("HD-20260907-000431-1")).toBeInTheDocument();
    expect(screen.getByText("Đã gửi yêu cầu sửa.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ký hợp đồng/i })).not.toBeInTheDocument();
  });
  it.each(["mergeAskPending", "supplementInPreparation"])(
    "does not invite signing for %s",
    async (flag) => {
      backend({
        order: {
          ...beOrder,
          status: "PENDING_CONTRACT",
          statusGroup: "AWAITING_CONTRACT",
          sourceQuoteNumber: "QT-1",
        },
        contract: { ...sentContract, canSign: true, [flag]: true },
        permissions: ["sales-orders:UPDATE"],
      });
      renderWithProviders(<OrderDetailScreen orderId={orderId} />);
      const text =
        flag === "mergeAskPending" ? "Đang chờ yêu cầu gộp vào QT-1" : "Đơn đang được điều chỉnh";
      const paper = await screen.findByRole("region", { name: "Hợp đồng mua bán" });
      expect(await within(paper).findByText(text)).toBeInTheDocument();
      // On the cover too, where the button would have been.
      expect(screen.getAllByText(text)).toHaveLength(2);
      expect(screen.queryByRole("button", { name: /ký hợp đồng/i })).not.toBeInTheDocument();
    },
  );
});
