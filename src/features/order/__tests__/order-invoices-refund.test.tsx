import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { invoiceNumberText } from "@/lib/einvoices";
import { beInvoice } from "@/lib/einvoices/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderDeliveryCard } from "../components/order-detail-sections";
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
    const list = await screen.findByRole("list", { name: "Hoá đơn của đơn" });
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

  it("hides the card and its note while the goods have not gone out and nothing is invoiced (sf-07)", async () => {
    const get = backend(["einvoices:READ"], { "/einvoices/me": () => page([]) });
    const { container } = renderWithProviders(
      <OrderInvoicesCard
        order={order({ status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" })}
      />,
    );
    await vi.waitFor(() => expect(get).toHaveBeenCalledWith("/einvoices/me", expect.anything()));
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing without einvoices:READ", async () => {
    const get = backend(["sales-orders:READ"], { "/einvoices/me": () => page([beInvoice()]) });
    const { container } = renderWithProviders(
      <OrderInvoicesCard order={order({ deliveryState: "DELIVERED" })} />,
    );
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(get).not.toHaveBeenCalledWith("/einvoices/me", expect.anything());
    expect(container).toBeEmptyDOMElement();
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
    expect(
      await screen.findByText(
        "Hoá đơn này đã được thay thế; hoá đơn thay thế là hoá đơn có hiệu lực.",
      ),
    ).toBeInTheDocument();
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
    expect(await screen.findByText("Chưa có hoá đơn")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(container).not.toHaveTextContent(/lần giao|hoá đơn VAT|điều chỉnh/);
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
    const list = await screen.findByRole("list", { name: "Hoá đơn của đơn" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByText("Đang phát hành")).toBeNull();
    expect(screen.queryByText("Chưa có hoá đơn")).toBeNull();
    expect(container).not.toHaveTextContent(/Mỗi lần giao|Các lần giao còn lại/);
  });
});

describe("OrderDeliveryCard — failed deliveries (HT-1)", () => {
  it("shows why a delivery failed, and that a retry delivered it", () => {
    renderWithProviders(
      <OrderDeliveryCard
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
    const list = screen.getByRole("list", { name: "Lần giao không thành công" });
    const [first, second] = within(list).getAllByRole("listitem");
    expect(first).toHaveTextContent(/đã giao lại thành công/);
    expect(first).toHaveTextContent("Không gặp được người nhận");
    expect(second).toHaveTextContent(/giao không thành công/);
    expect(second).toHaveTextContent("Địa chỉ giao hàng không đúng");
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

  it("audit r2 M-4: nothing paid, goods brought back → no refund rows, but the waived shipping fee shows", async () => {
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
    renderWithProviders(<OrderRefundCard order={order()} />);
    expect(await screen.findByText("Phí vận chuyển được miễn")).toBeInTheDocument();
    expect(screen.getByText("Phí vận chuyển được miễn").nextElementSibling).toHaveTextContent(
      /810\.000/,
    );
    expect(screen.getByText(/không có khoản tiền nào phải hoàn/)).toBeInTheDocument();
    expect(screen.queryByText("Còn phải hoàn")).not.toBeInTheDocument();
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

  it("is absent when nothing is refundable, waived or owed (404 or all zero)", async () => {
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
        settlements: [{ kind: "GOODS_RETURNED", shippingFeeWaived: 0 }],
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
