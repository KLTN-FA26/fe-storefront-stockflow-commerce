import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { invoiceNumberText } from "@/lib/einvoices";
import { beInvoice } from "@/lib/einvoices/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderDeliveryCard } from "../components/order-delivery-card";
import { OrderInvoicesCard } from "../components/order-invoices-card";
import { OrderRefundCard } from "../components/order-refund-card";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

const order = (over: Record<string, unknown> = {}) => orderDtoSchema.parse({ ...beOrder, ...over });
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

function backend(permissions: string[], routes: Record<string, () => unknown>) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions")
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    const route = routes[url];
    if (!route) throw new ApiError(404, "NOT_FOUND", url);
    return { data: route() };
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("OrderInvoicesCard (kltn-docs 21 §4.3)", () => {
  it("asks the BE for this order's issued invoices only, with PDF and XML downloads", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const get = backend(["einvoices:READ"], {
      "/einvoices/me": () => page([beInvoice()]),
      [`/einvoices/me/${beInvoice().id}/files/PDF`]: () => ({
        url: "https://files/x.pdf",
        expiresAt: "2026-11-10T03:05:00Z",
      }),
    });
    renderWithProviders(<OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />);
    const list = await screen.findByRole("list", { name: "Hóa đơn của đơn" });
    // BE CustomerEInvoiceController.list filters by orderId; the FE no longer scans every invoice.
    expect(get).toHaveBeenCalledWith(
      "/einvoices/me",
      expect.objectContaining({ params: { page: 0, size: 200, orderId: beOrder.orderId } }),
    );
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByText("1C26TAA-0000042")).toBeInTheDocument();
    await userEvent.click(within(list).getByRole("button", { name: /Tải PDF/ }));
    await vi.waitFor(() =>
      expect(open).toHaveBeenCalledWith("https://files/x.pdf", "_blank", "noopener,noreferrer"),
    );
  });

  it("tells a delivered order's customer its invoice is being issued", async () => {
    backend(["einvoices:READ"], { "/einvoices/me": () => page([]) });
    renderWithProviders(<OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />);
    expect(await screen.findByText("Đang phát hành")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("says when an invoice comes while the goods have not gone out, and claims none is on its way (sf-07)", async () => {
    backend(["einvoices:READ"], { "/einvoices/me": () => page([]) });
    renderWithProviders(
      <OrderInvoicesCard
        order={order({ status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" })}
      />,
    );
    expect(
      await screen.findByText("Hóa đơn điện tử được phát hành sau mỗi đợt giao hàng."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Đang phát hành")).not.toBeInTheDocument();
    expect(screen.queryByText("Chưa có hóa đơn")).not.toBeInTheDocument();
  });

  // A wrong tax code is put right before the first invoice, not after it.
  const BUYER = { name: "CÔNG TY TNHH ĐẠI LÝ MINH LONG", taxCode: "0312345678-001" };

  it("shows whom the invoices to come will be made out to, as the contract names the buyer", async () => {
    backend(["einvoices:READ"], { "/einvoices/me": () => page([]) });
    renderWithProviders(<OrderInvoicesCard order={order()} buyer={BUYER} />);
    const facts = await screen.findByLabelText("Thông tin xuất hóa đơn");
    expect(facts).toHaveTextContent(BUYER.name);
    expect(facts).toHaveTextContent(BUYER.taxCode);
    // An address the contract does not give is left out, not shown empty.
    expect(facts).not.toHaveTextContent("Địa chỉ");
  });

  it("does not speak of invoices to come for a cancelled order", async () => {
    backend(["einvoices:READ"], { "/einvoices/me": () => page([]) });
    renderWithProviders(
      <OrderInvoicesCard
        order={order({ status: "CANCELLED", statusGroup: "CANCELLED", deliveryState: null })}
        buyer={BUYER}
      />,
    );
    expect(
      await screen.findByText("Đơn đã hủy trước khi giao nên không có hóa đơn."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Thông tin xuất hóa đơn")).not.toBeInTheDocument();
  });

  it("tells an account without einvoices:READ so, and asks the BE for nothing", async () => {
    const get = backend(["sales-orders:READ"], { "/einvoices/me": () => page([beInvoice()]) });
    renderWithProviders(<OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />);
    expect(
      await screen.findByText("Tài khoản của Quý khách không có quyền xem hóa đơn."),
    ).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith("/einvoices/me", expect.anything());
    expect(screen.queryByText("Đang phát hành")).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

describe("OrderInvoicesCard — HT-1", () => {
  const ORIGINAL_ID = beInvoice().id;
  const REPLACEMENT_ID = "5e1a0000-0000-4000-8000-000000000002";
  // BE CustomerEInvoiceResponse names each link of the chain by id and code (D5).
  const ORIGINAL = beInvoice({
    status: "REPLACED",
    replacedBy: { id: REPLACEMENT_ID, code: "EINV-20261112-0003" },
  });
  const REPLACEMENT = beInvoice({
    id: REPLACEMENT_ID,
    type: "REPLACEMENT",
    invoiceNumber: 57,
    issueDate: "2026-11-12",
    issuedAt: "2026-11-12T03:00:00Z",
    replaces: { id: ORIGINAL_ID, code: "EINV-20261110-0001" },
  });

  it("links a replaced invoice to the invoice that replaced it, and back, by the shown number", async () => {
    backend(["einvoices:READ"], {
      "/einvoices/me": () =>
        page([REPLACEMENT, ORIGINAL].map((i) => ({ ...i, orderId: beOrder.orderId }))),
    });
    renderWithProviders(<OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />);
    // `code` is the BE's internal id; the link reads the number the customer sees on that row
    const forward = await screen.findByRole("link", { name: invoiceNumberText(REPLACEMENT) });
    expect(forward).toHaveAttribute("href", `#einvoice-${REPLACEMENT_ID}`);
    expect(document.getElementById(`einvoice-${REPLACEMENT_ID}`)).not.toBeNull();
    const back = screen.getByRole("link", { name: invoiceNumberText(ORIGINAL) });
    expect(back).toHaveAttribute("href", `#einvoice-${ORIGINAL_ID}`);
    expect(back.closest("p")).toHaveTextContent(`Thay thế cho ${invoiceNumberText(ORIGINAL)}.`);
  });

  it("falls back to the BE code when the linked invoice is not in the list", async () => {
    backend(["einvoices:READ"], {
      "/einvoices/me": () => page([{ ...REPLACEMENT, orderId: beOrder.orderId }]),
    });
    renderWithProviders(<OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />);
    const back = await screen.findByRole("link", { name: "EINV-20261110-0001" });
    expect(back).toHaveAttribute("href", `#einvoice-${ORIGINAL_ID}`);
  });

  it("does not guess a replacement the BE has not named yet", async () => {
    // Another REPLACEMENT of the same shipment is listed, but `replacedBy` is still absent.
    backend(["einvoices:READ"], {
      "/einvoices/me": () =>
        page(
          [beInvoice({ status: "REPLACED" }), { ...REPLACEMENT, replaces: undefined }].map((i) => ({
            ...i,
            orderId: beOrder.orderId,
          })),
        ),
    });
    renderWithProviders(<OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />);
    expect(await screen.findByText("Đã được thay bằng hóa đơn khác.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("labels an order with no successful delivery in a few words, without notes (owner 04/12)", async () => {
    backend(["einvoices:READ"], { "/einvoices/me": () => page([]) });
    const { container } = renderWithProviders(
      <OrderInvoicesCard
        order={order({
          status: "SHIPPED",
          statusGroup: "SHIPPING",
          deliveryState: "DELIVERY_FAILED",
          shipments: [{ shipmentId: orderId, status: "DELIVERY_FAILED" }],
        })}
      />,
    );
    expect(await screen.findByText("Chưa có hóa đơn")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(container).not.toHaveTextContent(/(lần|đợt) giao|thuế GTGT|điều chỉnh/);
  });

  it("lists the invoices with no label or note when the order has some", async () => {
    backend(["einvoices:READ"], {
      "/einvoices/me": () => page([{ ...beInvoice(), orderId: beOrder.orderId }]),
    });
    const { container } = renderWithProviders(
      <OrderInvoicesCard
        order={order({
          status: "SHIPPED",
          statusGroup: "SHIPPING",
          deliveryState: "PARTIALLY_DELIVERED",
          shipments: [
            { shipmentId: orderId, status: "DELIVERED" },
            { shipmentId: "5e1a0000-0000-4000-8000-0000000000ff", status: "HANDED_OVER" },
          ],
        })}
      />,
    );
    const list = await screen.findByRole("list", { name: "Hóa đơn của đơn" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByText("Đang phát hành")).toBeNull();
    expect(screen.queryByText("Chưa có hóa đơn")).toBeNull();
    expect(container).not.toHaveTextContent(/mỗi (lần|đợt) giao|các (lần|đợt) giao còn lại/i);
  });
});

describe("OrderDeliveryCard — failed deliveries (HT-1)", () => {
  it("shows why a delivery failed, and that a retry delivered it", () => {
    renderWithProviders(
      <OrderDeliveryCard
        tracked={false}
        order={order({
          deliveryState: "DELIVERY_FAILED",
          shipments: [
            {
              shipmentCode: "SO-1-S1",
              status: "DELIVERED",
              failureReason: "CUSTOMER_ABSENT",
              outcomeAt: "2026-11-10T03:00:00Z",
            },
            {
              shipmentCode: "SO-1-S2",
              status: "DELIVERY_FAILED",
              failureReason: "WRONG_ADDRESS",
              outcomeAt: "2026-11-12T03:00:00Z",
            },
          ],
        })}
      />,
    );
    const first = screen.getByRole("article", { name: "Lần giao 1 ngày 10/11/2026" });
    expect(first).toHaveTextContent(/Đã giao/);
    expect(first).toHaveTextContent("Lần đầu chưa giao được: không gặp được người nhận.");
    const second = screen.getByRole("article", { name: "Lần giao 2 ngày 12/11/2026" });
    expect(second).toHaveTextContent(/Chưa giao được/);
    expect(second).toHaveTextContent("Địa chỉ giao hàng không đúng.");
  });
});

describe("OrderRefundCard (kltn-docs 15 §4.5)", () => {
  it("shows what is refundable, refunded and still to come, with each refund made", async () => {
    backend(["payment-refunds:READ"], {
      [`/refunds/me/orders/${orderId}`]: () => ({
        orderId,
        currency: "VND",
        refundStatus: "PARTIALLY_REFUNDED",
        refundable: 300_000,
        refunded: 100_000,
        remaining: 200_000,
        records: [
          {
            refundRecordId: "r-1",
            amount: 100_000,
            currency: "VND",
            refundedOn: "2026-11-12",
            reference: "FT123",
          },
        ],
      }),
    });
    renderWithProviders(
      <OrderRefundCard order={order({ status: "CANCELLED", statusGroup: "CANCELLED" })} />,
    );
    expect(await screen.findByText("Còn phải hoàn")).toBeInTheDocument();
    expect(screen.getByText("Còn phải hoàn").nextElementSibling).toHaveTextContent(/200\.000/);
    expect(screen.getByText("FT123")).toBeInTheDocument();
  });

  it("shows an error with a retry instead of disappearing when the refund cannot be read", async () => {
    let calls = 0;
    backend(["payment-refunds:READ"], {
      [`/refunds/me/orders/${orderId}`]: () => {
        calls += 1;
        if (calls === 1) throw new ApiError(403, "FORBIDDEN", "no");
        return {
          orderId,
          currency: "VND",
          refundStatus: "PENDING",
          refundable: 300_000,
          refunded: 0,
          remaining: 300_000,
          records: [],
        };
      },
    });
    renderWithProviders(<OrderRefundCard order={order()} />);
    expect(await screen.findByText("Chưa tải được thông tin hoàn tiền")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Còn phải hoàn")).toBeInTheDocument();
  });

  it("18/12: a waived shipping fee an older BE still sends shows nothing (no shipping fee any more)", async () => {
    backend(["payment-refunds:READ"], {
      [`/refunds/me/orders/${orderId}`]: () => ({
        orderId,
        currency: "VND",
        refundStatus: "NONE",
        refundable: 0,
        refunded: 0,
        remaining: 0,
        feeOwed: 0,
        records: [],
        settlements: [{ kind: "SHIPMENT_RETURNED", shippingFeeWaived: 810_000 }],
      }),
    });
    const { container } = renderWithProviders(<OrderRefundCard order={order()} />);
    await vi.waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(`/refunds/me/orders/${orderId}`, expect.anything()),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("audit r2 M-4: a closure fee still owed shows with nothing refundable", async () => {
    backend(["payment-refunds:READ"], {
      [`/refunds/me/orders/${orderId}`]: () => ({
        orderId,
        currency: "VND",
        refundStatus: "NONE",
        refundable: 0,
        refunded: 0,
        remaining: 0,
        feeOwed: 500_000,
        records: [],
        settlements: [],
      }),
    });
    renderWithProviders(<OrderRefundCard order={order()} />);
    expect(await screen.findByText("Phí còn phải thanh toán")).toBeInTheDocument();
    expect(screen.getByText("Phí còn phải thanh toán").nextElementSibling).toHaveTextContent(
      /500\.000/,
    );
  });

  it("is absent when nothing is refundable or owed (404 or all zero)", async () => {
    backend(["payment-refunds:READ"], {
      [`/refunds/me/orders/${orderId}`]: () => ({
        orderId,
        currency: "VND",
        refundStatus: "NONE",
        refundable: 0,
        refunded: 0,
        remaining: 0,
        feeOwed: 0,
        records: [],
        settlements: [{ kind: "GOODS_RETURNED" }],
      }),
    });
    const { container } = renderWithProviders(<OrderRefundCard order={order()} />);
    await vi.waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(`/refunds/me/orders/${orderId}`, expect.anything()),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("is absent when nothing is refundable (404 or zero)", async () => {
    backend(["payment-refunds:READ"], {});
    const { container } = renderWithProviders(<OrderRefundCard order={order()} />);
    await vi.waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(`/refunds/me/orders/${orderId}`, expect.anything()),
    );
    expect(container).toBeEmptyDOMElement();
  });
});
