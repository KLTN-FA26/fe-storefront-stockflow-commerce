"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { deliveryFailureLabel } from "@/lib/domain/delivery-labels";

import {
  deliveryFailureHelp,
  deliveryFailureDueText,
  deliveryFailureMeta,
  redeliveryText,
} from "../../after-sales-labels";
import type { DeliveryFailureCardPayload } from "../../card-payloads-after-sales";
import { CARD_LINK, CardFrame, Fact, Facts, cardMoney } from "./card-frame";

/**
 * DELIVERY_FAILURE card (CHAT-HOP-DONG D11.3, 17 §4.15): a shipment the carrier brought back, from the case being
 * opened to its redelivery or cancellation. No button: the customer agrees the way forward with Sales in this
 * conversation, and Sales record it.
 */
export function DeliveryFailureCard({ payload }: { payload: DeliveryFailureCardPayload }) {
  const status = deliveryFailureMeta(payload.status);
  const help = deliveryFailureHelp(payload);
  const redelivery = redeliveryText(payload.redeliveryMode, payload.travelsWithBatchSeq);
  const fee = payload.feeGross ?? 0;
  return (
    <CardFrame
      eyebrow="Giao không thành công"
      title={payload.orderNumber ?? "Đơn hàng"}
      status={status}
      footer={
        <Link
          href={`${STORE_ROUTES.account.orders.detail(payload.orderId)}?tab=shipping`}
          className={CARD_LINK}
        >
          Xem đơn hàng
        </Link>
      }
    >
      {help ? <p className="text-ink-secondary">{help}</p> : null}
      {payload.dueAt ? (
        <p className="text-ink-secondary">
          {deliveryFailureDueText(formatDateTime(payload.dueAt))}
        </p>
      ) : null}
      <Facts>
        {payload.shipmentCode ? (
          <Fact label="Chuyến hàng">
            <span className="font-mono">{payload.shipmentCode}</span>
          </Fact>
        ) : null}
        <Fact label="Lý do">{deliveryFailureLabel(payload.reasonCode)}</Fact>
        {redelivery && payload.status !== "CANCELLED" ? (
          <Fact label="Giao lại">{redelivery}</Fact>
        ) : null}
        {fee > 0 ? (
          <Fact label="Phí chuyến giao không thành công" numeric>
            {cardMoney(fee, payload.currency)}
          </Fact>
        ) : null}
        {payload.redeliveredShipmentCode ? (
          <Fact label="Chuyến giao lại">
            <span className="font-mono">{payload.redeliveredShipmentCode}</span>
          </Fact>
        ) : null}
      </Facts>
    </CardFrame>
  );
}
