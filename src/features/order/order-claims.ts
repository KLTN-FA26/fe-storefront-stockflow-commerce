/**
 * The returns of an order as its own page tells them: which one still waits for the goods, and what each delivery says of
 * its complaint period. Pure.
 */

import { lastDayToSendBack, lastReturnDay } from "@/lib/domain/return-window";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { returnEligibility, type CustomerReturn } from "@/lib/returns";

import type { Order } from "./types";

type Amounts = Pick<CustomerReturn, "lines">;

/**
 * How much a return is about, all its lines: goods go back by the whole carton, so it reads in cartons; in pieces where a
 * line's carton is not known. `approved`: what we agreed to take, where that has been settled.
 */
export function returnAmount(
  { lines }: Amounts,
  order: Pick<Order, "lines">,
  approved = false,
): string {
  const pieces = lines.map(({ orderLineId, requestedQuantity, approvedQuantity }) => ({
    count: (approved ? approvedQuantity : null) ?? requestedQuantity,
    per: order.lines.find(({ lineId }) => lineId === orderLineId)?.unitsPerCarton,
  }));
  const cartons = pieces.map(({ count, per }) => (per ? count / per : Number.NaN));
  const sum = (numbers: number[]) => formatNumber(numbers.reduce((total, one) => total + one, 0));
  return cartons.every(Number.isInteger)
    ? `${sum(cartons)} thùng`
    : `${sum(pieces.map(({ count }) => count))} cái`;
}

/** A return we agreed to, whose goods the customer has still to send. */
export interface ReturnToSend {
  id: string;
  /** "2 thùng". */
  amount: string;
  /** The last day the warehouse takes them (`2027-01-04`). */
  by: string | null;
}

/** Of the returns that wait for their goods, the one with the nearest day. */
export function returnToSend(
  returns: readonly CustomerReturn[],
  order: Pick<Order, "lines">,
): ReturnToSend | null {
  const waiting = returns
    .filter(({ status }) => status === "AWAITING_RETURN")
    .map((request) => ({
      id: request.id,
      amount: returnAmount(request, order, true),
      by: lastDayToSendBack(request.returnDeadline),
    }));
  return waiting.sort((a, b) => (a.by ?? "9").localeCompare(b.by ?? "9"))[0] ?? null;
}

export const sendBackText = ({ amount, by }: ReturnToSend): string =>
  `Gửi ${amount} trả về kho${by ? ` chậm nhất ngày ${formatDate(by)}` : ""}.`;

/**
 * What each delivery says of claims, by its shipment's code: that one was made, else until when one can be. The days run
 * for each delivery on its own.
 */
export function claimsOf(
  order: Pick<Order, "status" | "shipments">,
  returns: readonly CustomerReturn[],
  windowDays: number,
  now = new Date(),
): ReadonlyMap<string, string> {
  const eligible = returnEligibility(
    { status: order.status, shipments: order.shipments },
    windowDays,
    now,
  );
  const claims = new Map<string, string>();
  if (eligible.kind === "open") {
    for (const { shipmentCode, returnable, windowOpen, deliveredAt } of eligible.shipments) {
      if (!shipmentCode || !returnable || !windowOpen || !deliveredAt) continue;
      const last = lastReturnDay(deliveredAt, windowDays).toISOString();
      claims.set(shipmentCode, `Báo hàng lỗi đến hết ${formatDate(last)}.`);
    }
  }
  const claimed = new Set(
    returns.filter(({ status }) => status !== "CANCELLED").map(({ shipmentId }) => shipmentId),
  );
  for (const { shipmentId, shipmentCode } of order.shipments ?? []) {
    if (shipmentCode && shipmentId && claimed.has(shipmentId)) {
      claims.set(shipmentCode, "Đã có yêu cầu trả hàng.");
    }
  }
  return claims;
}
