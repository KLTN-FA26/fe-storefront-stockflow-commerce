import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { GoodsLine } from "@/components/storefront/desk/paper";
import { ToneWord } from "@/components/storefront/tone-badge";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { formatDate, vnDayOf } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { goodsOfDelivery, type DeliveredGoods, type Delivery } from "../deliveries";
import { deliveryFailureFeeText, deliveryFailureStateText } from "../delivery-failure-labels";
import {
  awaitsCustomer,
  deliveryDay,
  deliveryHeadline,
  deliveryReason,
  deliveryStanding,
  deliveryWay,
} from "../delivery-words";

import { DeliveryRoad } from "./delivery-road";
import { DeliveryShortfall } from "./delivery-shortfall";

import type { Order } from "../types";

/** What it carried, by the customer's names; under a good that did not come whole, what of it was taken and why not all. */
function CarriedGoods({ goods }: { goods: readonly DeliveredGoods[] }) {
  return (
    <ul aria-label="Hàng trong lần giao" className="flex flex-wrap gap-x-12 gap-y-4">
      {goods.map(({ key, said, src, name, cartons, pieces, short }) => (
        <li key={key}>
          <GoodsLine said={said} src={src} name={name}>
            <p className="text-ink-secondary tabular-nums">
              {[
                cartons == null ? null : `${formatNumber(cartons)} thùng`,
                pieces == null ? null : `${formatNumber(pieces)} cái`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {short ? (
              <p className="text-warning-ink font-semibold tabular-nums">
                Nhận {formatNumber(short.received)}, thiếu {formatNumber(short.missing)} thùng
                {short.reason ? ` (${short.reason.toLocaleLowerCase("vi")})` : ""}
              </p>
            ) : null}
          </GoodsLine>
        </li>
      ))}
    </ul>
  );
}

/** How the trip is called when asking about it; an old trip of an outside carrier has its waybill beside it. */
function TripNote({ vehicle, plate }: { vehicle: Delivery["vehicle"]; plate: boolean }) {
  if (!vehicle) return null;
  const { vehiclePlate, loadCode, carrierName, waybillNo } = vehicle;
  return (
    <p className="text-note text-ink-secondary tabular-nums">
      {[
        plate && vehiclePlate ? `Xe ${vehiclePlate}` : null,
        `Chuyến ${loadCode}`,
        carrierName ?? null,
        waybillNo ? `mã vận đơn ${waybillNo}` : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}

/**
 * One delivery of an order: which and when, where it stands, the way it took, what it carried where that is not all of the
 * order, and what is still open about it with the way to talk to us. The latest stands on its road; proof of delivery,
 * photographs, incidents and the trip's way back are never the customer's (09 §2, 17 BR-27).
 */
export function DeliveryItem({
  delivery,
  order,
  claim,
  paidUp = false,
  latest = false,
  only = false,
}: {
  delivery: Delivery;
  order: Pick<Order, "orderId" | "lines" | "currency" | "deliveryFailures">;
  /** Until when its goods can be claimed for, or that they were. */
  claim?: string | undefined;
  /** Nothing of the order is left to pay. */
  paidUp?: boolean;
  latest?: boolean;
  /** The order's one delivery: it took all there is, and the slip beside it lists that. */
  only?: boolean;
}) {
  const id = `delivery-${delivery.index}`;
  const day = deliveryDay(delivery);
  const standing = deliveryStanding(delivery);
  const goods = goodsOfDelivery(delivery, order.lines).filter(({ short }) => short || !only);
  const headline = deliveryHeadline(delivery);
  const said = [
    deliveryReason(delivery),
    latest ? headline.way : deliveryWay(delivery),
    claim,
  ].filter((line) => typeof line === "string");
  const heading = (
    <h3 id={id} className={cn("font-semibold tabular-nums", latest ? "text-support" : "text-sub")}>
      {only ? "Lần giao" : `Lần giao ${delivery.index}`}
      {day ? ` ngày ${formatDate(day)}` : ""}
    </h3>
  );
  return (
    <article aria-labelledby={id} className="text-support space-y-5">
      {latest ? (
        <DeliveryRoad
          heading={heading}
          state={headline.state}
          plate={delivery.vehicle?.vehiclePlate}
        >
          <div className="text-read text-pretty tabular-nums">
            {said.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <TripNote vehicle={delivery.vehicle} plate={false} />
        </DeliveryRoad>
      ) : (
        <div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            {heading}
            <ToneWord {...standing} />
          </div>
          {said.map((line) => (
            <p key={line} className="text-pretty tabular-nums">
              {line}
            </p>
          ))}
          <TripNote vehicle={delivery.vehicle} plate />
        </div>
      )}
      {goods.length > 0 ? <CarriedGoods goods={goods} /> : null}
      {delivery.failures.map((failure, index) => {
        const fee = deliveryFailureFeeText(failure, order.currency);
        return (
          <p key={failure.shipmentId ?? index} className="max-w-[44em] text-pretty tabular-nums">
            {[deliveryFailureStateText(failure), fee ? `${fee}.` : null].filter(Boolean).join(" ")}
          </p>
        );
      })}
      {delivery.shortfalls.map((card) => (
        <DeliveryShortfall
          key={card.cardId}
          card={card}
          paidUp={paidUp}
          redelivered={(order.deliveryFailures ?? []).flatMap(({ deliveryBatchSeq }) =>
            deliveryBatchSeq == null ? [] : [deliveryBatchSeq],
          )}
        />
      ))}
      {awaitsCustomer(delivery) ? (
        <Link
          href={STORE_ROUTES.chat.aboutDelivery(
            order.orderId,
            delivery.index,
            day ? vnDayOf(new Date(day)) : null,
          )}
          className={cta({ look: "outline" })}
        >
          Nhắn về lần giao này
        </Link>
      ) : null}
    </article>
  );
}
