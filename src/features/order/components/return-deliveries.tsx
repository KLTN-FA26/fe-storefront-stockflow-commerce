"use client";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatDate } from "@/lib/format/date";

import type { NumberedDelivery } from "../return-form";
import type { ReturnableShipment } from "@/lib/returns";
import type { ReactNode } from "react";

/**
 * Until when goods of a delivery can go back. Whether they can is the BE's answer (`returnable`, from
 * `returnableQuantity`, SF-05); our own count only gives the last day, and only while that day is still ahead: a delivery
 * the BE takes past that count says nothing of a date. Within its days a delivery is refused for one reason only: its
 * goods are claimed already (`ReturnRequest.claimable`).
 */
export function windowText(shipment: ReturnableShipment): string {
  const lastDay = shipment.windowEnd
    ? formatDate(new Date(shipment.windowEnd.getTime() - 1).toISOString())
    : null;
  if (!shipment.returnable) {
    if (shipment.windowOpen) return "Đã có yêu cầu trả hàng";
    return lastDay ? `Đã hết hạn trả ngày ${lastDay}` : "Không còn hàng nào trả được";
  }
  return shipment.windowOpen && lastDay ? `Trả được đến hết ${lastDay}` : "Vẫn trả được";
}

/**
 * The goods by the delivery they came on (WF-05 TH-1): an order delivered in several takes each request for one of them,
 * and the days to return are counted from its own. Goods are picked where they stand, and that picks their delivery. One
 * that takes nothing back any more (too late, all returned, refunded: Q-15) stays in sight with the reason, but cannot
 * be chosen.
 */
export function ReturnDeliveries({
  deliveries,
  value,
  onChange,
  disabled,
  children,
}: {
  deliveries: readonly NumberedDelivery[];
  value: string | undefined;
  onChange: (shipmentId: string) => void;
  disabled: boolean;
  /** The goods of a delivery; nothing where they are not known before it is chosen (an older BE). */
  children: (shipment: ReturnableShipment) => ReactNode;
}) {
  return (
    <RadioGroup
      value={value ?? ""}
      onValueChange={onChange}
      aria-label="Lần giao có hàng muốn trả"
      className="border-border-default divide-border-default block divide-y border-t"
      disabled={disabled}
    >
      {deliveries.map(({ shipment, number }) => {
        const id = shipment.shipmentId ?? "";
        const htmlId = `return-shipment-${number}`;
        return (
          <div
            key={number}
            role="group"
            aria-labelledby={`${htmlId}-name`}
            className="grid gap-x-3 gap-y-5 py-6 lg:grid-cols-3"
          >
            <label
              htmlFor={htmlId}
              className="flex cursor-pointer items-start gap-3 self-start py-1 pr-4 has-[:disabled]:cursor-default"
            >
              <RadioGroupItem
                id={htmlId}
                value={id}
                disabled={!shipment.returnable}
                className="mt-1"
              />
              <span className="min-w-0">
                <span id={`${htmlId}-name`} className="text-support block font-semibold">
                  Lần giao {number}
                </span>
                <span className="text-note block text-pretty tabular-nums">
                  {shipment.deliveredAt ? (
                    <span className="text-ink-secondary block">
                      Giao ngày {formatDate(shipment.deliveredAt)}
                    </span>
                  ) : null}
                  {windowText(shipment)}
                </span>
              </span>
            </label>
            <div className="min-w-0 lg:col-span-2">{children(shipment)}</div>
          </div>
        );
      })}
    </RadioGroup>
  );
}
