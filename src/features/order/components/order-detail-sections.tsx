import { MapPin } from "lucide-react";

import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { getMyContractAppendix } from "@/lib/documents";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatPhone } from "@/lib/format/phone";

import { DELIVERY_STATE_LABEL } from "../labels";
import type { Order, OrderAddress } from "../types";
import { OrderDeliveryDecisions } from "./order-delivery-decisions";
import { OrderDeliveryFailures } from "./order-delivery-failures";

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";

// The lines card moved to its own file with the fee lines; re-exported for the callers of this one.
export { OrderLinesCard, lineQuantityText } from "./order-lines-card";

/**
 * The order total, at the top of the detail aside: "Tổng có VAT", the one name the contract and the
 * payment card use too, with its VAT split shown here once (SF-UX-32).
 */
export function OrderTotalCard({ order }: { order: Order }) {
  const money = (amount: number) => formatMoney(amount, order.currency);
  return (
    <div className={`${CARD} space-y-1`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-ink-secondary">Tổng có VAT</span>
        <span className="font-display text-ink-primary text-xl font-bold tabular-nums">
          {money(order.total)}
        </span>
      </div>
      {order.netAmount != null && order.taxAmount != null ? (
        <p className="text-ink-secondary text-right text-xs tabular-nums">
          Chưa VAT {money(order.netAmount)} · VAT {money(order.taxAmount)}
        </p>
      ) : null}
    </div>
  );
}

const addressLine = (address: OrderAddress) =>
  [address.line1, address.line2, address.wardName, address.provinceName].filter(Boolean).join(", ");

/**
 * The address was moved after signing (E-SF2, QUYET-DINH C3): the change is recorded by the contract's
 * appendix, so the note says when and offers that appendix - the same download as the contract card's.
 */
function AddressChangedNote({
  order,
  changedAt,
  contractNumber,
}: {
  order: Pick<Order, "orderId" | "orderNumber">;
  changedAt: string;
  contractNumber: string | undefined;
}) {
  return (
    <div className="space-y-2 text-sm">
      <p className="text-ink-secondary">
        Địa chỉ giao đã đổi theo phụ lục ngày{" "}
        <span className="text-ink-primary font-medium tabular-nums">{formatDate(changedAt)}</span>
      </p>
      <DocumentDownloadButton
        kind="contractAppendix"
        size="sm"
        label="Tải phụ lục hợp đồng"
        ariaLabel={
          contractNumber ? `Tải phụ lục hợp đồng ${contractNumber}` : "Tải phụ lục hợp đồng"
        }
        // The number only names the file when the BE sends no name; the order's stands in while the
        // contract is not read.
        load={() => getMyContractAppendix(order.orderId, contractNumber ?? order.orderNumber)}
      />
    </div>
  );
}

/**
 * Where the order goes and where delivery stands. The customer view carries the shipping address
 * only (no contact or billing block), and NON_NULL omits it when the BE has none. The delivery
 * state is only what staff recorded: nothing is tracked after handover to the carrier. Every order
 * ships as a full truckload, so there is no delivery method to show (SF-UX-33). An address changed
 * after signing says so, with the appendix that records it (E-SF2).
 */
export function OrderDeliveryCard({
  order,
  contractNumber,
}: {
  order: Order;
  /** The order's contract number, naming the appendix file; undefined while it is not read. */
  contractNumber?: string | undefined;
}) {
  const ship = order.shippingAddress;
  if (!ship && !order.deliveryState && !order.deliveryFailures?.length) return null;

  return (
    <section className={`${CARD} space-y-3`} aria-labelledby="order-delivery-heading">
      <h2
        id="order-delivery-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        Giao hàng
      </h2>
      {order.deliveryState ? (
        <p className="text-ink-primary text-sm font-medium">
          {DELIVERY_STATE_LABEL[order.deliveryState]}
        </p>
      ) : null}
      <OrderDeliveryFailures shipments={order.shipments ?? []} />
      <OrderDeliveryDecisions failures={order.deliveryFailures ?? []} currency={order.currency} />
      {ship ? (
        <div className="flex gap-3">
          <MapPin aria-hidden className="text-ink-tertiary mt-0.5 size-5 shrink-0" />
          <address className="text-sm not-italic">
            <span className="text-ink-primary font-semibold">{ship.recipientName}</span>
            <span className="text-ink-secondary tabular-nums"> · {formatPhone(ship.phone)}</span>
            <span className="text-ink-secondary block">{addressLine(ship)}</span>
          </address>
        </div>
      ) : null}
      {order.shippingAddressChangedAt ? (
        <AddressChangedNote
          order={order}
          changedAt={order.shippingAddressChangedAt}
          contractNumber={contractNumber}
        />
      ) : null}
    </section>
  );
}
