"use client";

import { Skeleton } from "@/components/shared";
import { Notice } from "@/components/storefront/desk/notice";
import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { getMyContractAppendix } from "@/lib/documents";
import type { CustomerShortfallCard } from "@/lib/domain/shortfall-card";
import { formatDate } from "@/lib/format/date";
import { formatPhone } from "@/lib/format/phone";

import { deliveriesOf } from "../deliveries";
import { describeError } from "../errors";
import { displayGroup } from "../lifecycle";
import { useOrderVehicles } from "../queries";

import { DeliveryItem } from "./delivery-item";
import { DeliveryRoad } from "./delivery-road";

import type { Order, OrderAddress } from "../types";
import type { ReactNode } from "react";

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
    <div className="mt-3 space-y-3">
      <p className="text-note text-ink-secondary">
        Địa chỉ giao đã đổi theo phụ lục ngày{" "}
        <span className="text-ink-primary font-semibold tabular-nums">{formatDate(changedAt)}</span>
      </p>
      <DocumentDownloadButton
        kind="contractAppendix"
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

/** Where the order goes. The customer's view has the shipping address only, and none when the BE has none. */
function ShipTo({ order, contractNumber }: { order: Order; contractNumber: string | undefined }) {
  const ship = order.shippingAddress;
  if (!ship) return null;
  return (
    <div>
      <h3 className="text-support font-semibold">Giao tới</h3>
      <address className="text-support mt-2 not-italic">
        <span>{ship.recipientName}</span>
        <span className="tabular-nums">, {formatPhone(ship.phone)}</span>
        <span className="text-ink-secondary block max-w-[36em] text-pretty">
          {addressLine(ship)}
        </span>
      </address>
      {order.shippingAddressChangedAt ? (
        <AddressChangedNote
          order={order}
          changedAt={order.shippingAddressChangedAt}
          contractNumber={contractNumber}
        />
      ) : null}
    </div>
  );
}

/**
 * The delivery sheet: the delivery that is on now, or the next one planned, on its road; under it the ones before, each
 * with what is still open about it; then what comes of it (`children`) and where the goods go. The vehicles are read
 * beside the order, so while they are not, or cannot be, the sheet says what the order itself knows.
 */
export function OrderDeliveryCard({
  order,
  tracked,
  cards,
  claims,
  paidUp = false,
  planned,
  contractNumber,
  children,
}: {
  order: Order;
  /** Goods have left for this order: only then is there a vehicle to ask for (17 §4.9). */
  tracked: boolean;
  cards?: readonly CustomerShortfallCard[] | undefined;
  /** What each delivery says of returns, by its shipment's code. */
  claims?: ReadonlyMap<string, string> | undefined;
  /** Every installment of the order is paid. */
  paidUp?: boolean;
  /** The first batch still to come, before any left: its name, its days and what is in it. */
  planned?: { name: string; window: string; goods: string } | null | undefined;
  /** The order's contract number, naming the appendix file; undefined while it is not read. */
  contractNumber?: string | undefined;
  children?: ReactNode;
}) {
  const vehicles = useOrderVehicles(order.orderId, tracked);
  const deliveries = deliveriesOf(order, vehicles.data, cards);
  const reading = tracked && vehicles.isPending && !vehicles.error;
  const calledOff = displayGroup(order) === "CANCELLED";
  return (
    <section aria-labelledby="order-delivery-heading" className="@container space-y-8">
      {/* The tab right above says it to those who see it. */}
      <h2 id="order-delivery-heading" className="sr-only">
        Giao hàng
      </h2>
      {deliveries.length > 0 ? (
        <ol
          aria-label="Các lần giao, lần mới nhất trước"
          className="divide-border-strong divide-y [&>li]:py-8 [&>li:first-child]:pt-0 [&>li:last-child]:pb-0"
        >
          {deliveries.map((delivery, at) => (
            <li key={delivery.key}>
              <DeliveryItem
                delivery={delivery}
                order={order}
                claim={claims?.get(delivery.code ?? "")}
                paidUp={paidUp}
                latest={at === 0}
                only={deliveries.length === 1}
              />
            </li>
          ))}
        </ol>
      ) : reading ? (
        <div role="status" aria-label="Đang tải thông tin giao hàng">
          <Skeleton className="h-72 w-full rounded-[var(--r-sm)]" />
        </div>
      ) : planned ? (
        <DeliveryRoad
          heading={<h3 className="text-support font-semibold">{planned.name} dự kiến giao</h3>}
          state={planned.window}
        >
          <p className="text-read tabular-nums">{planned.goods}</p>
        </DeliveryRoad>
      ) : (
        <p className="text-support">
          {calledOff
            ? "Đơn đã hủy nên không giao hàng."
            : "Lịch giao sẽ có trong hợp đồng của đơn này."}
        </p>
      )}
      {tracked && vehicles.error && !vehicles.data ? (
        <Notice
          title="Chưa tải được thông tin xe giao hàng"
          onRetry={() => void vehicles.refetch()}
          retrying={vehicles.isFetching}
        >
          {describeError(vehicles.error)}
        </Notice>
      ) : null}
      {children}
      {calledOff && deliveries.length === 0 ? null : (
        <ShipTo order={order} contractNumber={contractNumber} />
      )}
    </section>
  );
}
