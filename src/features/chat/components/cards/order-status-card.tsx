"use client";

import { STORE_ROUTES } from "@/constants";
import { deliveryFailureLabel } from "@/lib/domain/delivery-labels";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { Facts } from "@/components/storefront/desk/paper";

import { closedCardMeta, shipmentStatusMeta, tripOf } from "../../labels";
import { useGoods } from "../use-goods";

import { orderPlace, Slip, SlipLink } from "./slip";

import type { OrderStatusCardPayload } from "../../card-payloads";
import type { ChatCard } from "../../types";

const WHEN: Readonly<Record<string, string>> = {
  // Handed to the driver: the truck leaves somewhat later, at the time the order's page tells.
  HANDED_OVER: "Lên xe lúc",
  DELIVERED: "Giao lúc",
  DELIVERY_FAILED: "Lúc",
};

/** ORDER_STATUS card (plan B.7.7): a shipment's hand-over, delivery or failure; no action. */
export function OrderStatusCard({
  card,
  payload,
}: {
  card: ChatCard;
  payload: OrderStatusCardPayload;
}) {
  const { goods, name } = useGoods({ orderId: payload.orderId });
  // BE supersedes every earlier ORDER_STATUS card of the order on a new shipment event, even those of
  // other shipments; the card has no action, so its own shipment status stays the truth.
  const closed = card.state === "SUPERSEDED" ? null : closedCardMeta(card.state);
  return (
    <Slip
      kind="Giao hàng"
      number={tripOf(payload.shipmentCode)}
      state={closed ?? shipmentStatusMeta(payload.status)}
      title={name ?? payload.orderNumber}
      goods={goods}
      actions={
        <SlipLink
          href={orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "shipping")}
        >
          Theo dõi giao hàng
        </SlipLink>
      }
    >
      <Facts
        size="md"
        facts={[
          payload.packageCount
            ? { name: "Số lượng", value: `${formatNumber(payload.packageCount)} thùng` }
            : null,
          payload.occurredAt
            ? {
                name: WHEN[payload.status] ?? "Lúc",
                value: formatDateTime(payload.occurredAt),
              }
            : null,
          payload.status === "DELIVERY_FAILED"
            ? { name: "Lý do", value: deliveryFailureLabel(payload.failureReasonCode) }
            : null,
        ]}
      />
    </Slip>
  );
}
