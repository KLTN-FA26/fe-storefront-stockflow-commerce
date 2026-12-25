"use client";

import { Skeleton } from "@/components/shared";
import { Facts } from "@/components/storefront/desk/paper";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { invoiceNumberText, useMyOrderEInvoices, type CustomerEInvoice } from "@/lib/einvoices";

import { deliveriesOf } from "../deliveries";
import { invoiceEmptyLabel } from "../selectors";
import type { Contract } from "../contract-schemas";
import type { Order } from "../types";
import { InvoiceRow } from "./order-invoice-row";

export const EINVOICES_PERMISSION = "einvoices:READ";
/** Goods that never left (or a state the FE does not know): nothing to invoice yet. */
const NOT_GONE_OUT = new Set(["NOT_SHIPPED", "UNKNOWN", ""]);
/** A shipment that left the warehouse, delivered or not. */
const GONE_OUT_SHIPMENTS = new Set([
  "HANDED_OVER",
  "DELIVERED",
  "DELIVERED_WITH_EXCEPTIONS",
  "DELIVERY_FAILED",
  "RETURNED",
]);

/** The goods went out at least once: from then on an invoice is waited for. Before it, the sheet says when one comes. */
function hasGoneOut(order: Pick<Order, "deliveryState" | "shipments">): boolean {
  return (
    !NOT_GONE_OUT.has(order.deliveryState ?? "") ||
    (order.shipments ?? []).some((shipment) => GONE_OUT_SHIPMENTS.has(shipment.status))
  );
}

/** What the sheet says while it holds no invoice (owner 04/12: one short line, no list of explanations). */
function emptyText(order: Order): string {
  if (hasGoneOut(order)) return invoiceEmptyLabel(order);
  return order.status === "CANCELLED"
    ? "Đơn đã hủy trước khi giao nên không có hóa đơn."
    : "Hóa đơn điện tử được phát hành sau mỗi đợt giao hàng.";
}

/**
 * Whom the invoices to come will be made out to. The contract settles it (its clause on invoices: the buyer as its first
 * page names it, any change told in writing), and a wrong tax code is far easier to put right before the first one.
 */
function InvoicedTo({ buyer }: { buyer: NonNullable<Contract["buyer"]> }) {
  return (
    <div className="border-border-default space-y-4 border-t pt-6">
      <h3 className="text-support font-semibold">Thông tin xuất hóa đơn</h3>
      <Facts
        size="md"
        label="Thông tin xuất hóa đơn"
        facts={[
          { name: "Đơn vị mua", value: buyer.name },
          buyer.taxCode ? { name: "Mã số thuế", value: buyer.taxCode } : null,
          buyer.address ? { name: "Địa chỉ", value: buyer.address } : null,
        ]}
      />
      <p className="text-note text-ink-secondary max-w-[44em] text-pretty">
        Lấy theo hợp đồng của đơn. Nếu có thay đổi, Quý khách báo cho chúng tôi bằng văn bản.
      </p>
    </div>
  );
}

/** The newest first, and below them all those another one took the place of. */
const inOrder = (invoices: readonly CustomerEInvoice[]): CustomerEInvoice[] =>
  [...invoices].sort(
    (a, b) =>
      Number(a.status === "REPLACED") - Number(b.status === "REPLACED") ||
      Date.parse(b.issueDate) - Date.parse(a.issueDate),
  );

/**
 * The electronic invoices of the order (kltn-docs 21 §4.3 step 9, §5.2): one per successful delivery, with those that
 * adjust or replace it; the PDF to read and the XML that has legal value. An account without `einvoices:READ` is told
 * so, and nothing is asked for it. The sheet is never blank: it is one of the six the customer can open.
 */
export function OrderInvoicesCard({
  order,
  buyer,
}: {
  order: Order;
  /** The buyer as the order's contract names it. */
  buyer?: Contract["buyer"];
}) {
  // Nothing is asked before the permissions are known.
  const permissions = useMyPermissions();
  const allowed = useHasPermission(EINVOICES_PERMISSION) && !permissions.isPending;
  const query = useMyOrderEInvoices(order.orderId, allowed);
  const invoices = inOrder(query.data ?? []);
  const deliveries = new Map(deliveriesOf(order).map(({ code, index }) => [code, index]));
  // A "replaced by" link shows the number the customer sees on the other row, not the BE's own `code`.
  const numbers = new Map(invoices.map((invoice) => [invoice.id, invoiceNumberText(invoice)]));
  const numberOf = (id: string) => numbers.get(id);

  return (
    <section className="@container space-y-7" aria-labelledby="order-invoices-heading">
      {/* The tab right above says it to those who see it. */}
      <h2 id="order-invoices-heading" className="sr-only">
        Hóa đơn
      </h2>
      {!allowed && !permissions.isPending ? (
        <p className="text-support max-w-[44em] text-pretty">
          Tài khoản của Quý khách không có quyền xem hóa đơn.
        </p>
      ) : query.isPending ? (
        <Skeleton
          role="status"
          aria-label="Đang tải"
          className="h-28 w-full rounded-[var(--r-sm)]"
        />
      ) : query.error ? (
        <p role="alert" className="text-danger-ink text-support">
          {describeApiError(query.error)}
        </p>
      ) : invoices.length === 0 ? (
        <>
          <p className="text-support max-w-[44em] text-pretty">{emptyText(order)}</p>
          {buyer && order.status !== "CANCELLED" ? <InvoicedTo buyer={buyer} /> : null}
        </>
      ) : (
        <ul
          className="border-border-default divide-border-default divide-y border-y"
          aria-label="Hóa đơn của đơn"
        >
          {invoices.map((invoice) => (
            <InvoiceRow
              key={invoice.id}
              invoice={invoice}
              delivery={deliveries.get(invoice.shipmentCode ?? null)}
              numberOf={numberOf}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
