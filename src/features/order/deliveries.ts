/**
 * The deliveries of an order as its delivery sheet tells them: each time goods left for the customer is one, with the
 * truck that took them, how it ended and what is still open about it. The BE answers this in four places (the order's
 * shipments and its failed deliveries, the vehicles, the cards of missing cartons), tied by the shipment's code. Pure.
 */

import { shortfallReasonText, type CustomerShortfallCard } from "@/lib/domain/shortfall-card";

import { customerMilestones, orderLineName } from "./selectors";

import type { CustomerDeliveryFailure } from "./delivery-failure-schemas";
import type { DeliveryFailureReason, Order, OrderShipment, OrderVehicle } from "./types";

export interface Delivery {
  key: string;
  /** Its place among the order's deliveries in the order they left, from 1. */
  index: number;
  /** READY_TO_DISPATCH, HANDED_OVER, DELIVERED, DELIVERED_WITH_EXCEPTIONS, DELIVERY_FAILED, RETURNED, CANCELLED. */
  status: string;
  code: string | null;
  lines: NonNullable<OrderShipment["lines"]>;
  vehicle: OrderVehicle | null;
  leftAt: string | null;
  arrivedAt: string | null;
  endedAt: string | null;
  /** Why it was not taken; kept on a shipment a retry then delivered. */
  reason: DeliveryFailureReason | null;
  /** Cartons not taken, refused and missing together. */
  missing: number;
  failures: CustomerDeliveryFailure[];
  shortfalls: CustomerShortfallCard[];
}

type Entry = Omit<Delivery, "key" | "index">;
type DeliveredOrder = Pick<Order, "shipments" | "deliveryFailures" | "deliveryState" | "timeline">;

const blank = (status: string): Entry => ({
  status,
  code: null,
  lines: [],
  vehicle: null,
  leftAt: null,
  arrivedAt: null,
  endedAt: null,
  reason: null,
  missing: 0,
  failures: [],
  shortfalls: [],
});

const LEFT = new Set(["DEPARTED", "PICKED_UP"]);

/** The last truck that carried this shipment: a second try is a trip of its own. */
const lastTripOf = (code: string | null, vehicles: readonly OrderVehicle[]) =>
  vehicles.findLast(({ shipments }) =>
    (shipments ?? []).some((shipment) => shipment.shipmentCode === code),
  );

function onTruck(entry: Entry, vehicle: OrderVehicle | undefined): Entry {
  if (!vehicle) return entry;
  const moments = customerMilestones(vehicle);
  const carried = (vehicle.shipments ?? []).find(({ shipmentCode }) => shipmentCode === entry.code);
  return {
    ...entry,
    vehicle,
    leftAt:
      moments.find(({ milestone }) => LEFT.has(milestone))?.at ??
      vehicle.handedOverAt ??
      entry.leftAt,
    arrivedAt:
      moments.find(
        ({ milestone, shipmentCode }) =>
          milestone === "ARRIVED" && (!shipmentCode || shipmentCode === entry.code),
      )?.at ?? null,
    endedAt: entry.endedAt ?? carried?.outcomeAt ?? null,
    missing: carried?.notReceivedCartons ?? entry.missing,
  };
}

/** An order whose shipments nobody lists still says when it left and when it arrived. */
function fromTimeline({ deliveryState, timeline }: DeliveredOrder): Entry[] {
  const at = (status: string) =>
    timeline?.findLast((entry) => entry.status === status)?.occurredAt ?? null;
  const [leftAt, endedAt] = [at("SHIPPED"), at("DELIVERED")];
  if (deliveryState === "DELIVERED" || endedAt) return [{ ...blank("DELIVERED"), leftAt, endedAt }];
  return deliveryState === "IN_TRANSIT" ? [{ ...blank("HANDED_OVER"), leftAt }] : [];
}

/** Gives `one` to the delivery it names; what names none goes to the last one that ended that way, else stands alone. */
function settle(entries: Entry[], code: string | null | undefined, status: string): Entry {
  const known = code
    ? entries.find((entry) => entry.code === code)
    : entries.findLast((entry) => entry.status === status);
  if (known) return known;
  const alone = { ...blank(status), code: code ?? null };
  entries.push(alone);
  return alone;
}

/** Every delivery of the order, the newest first. */
export function deliveriesOf(
  order: DeliveredOrder,
  vehicles: readonly OrderVehicle[] = [],
  cards: readonly CustomerShortfallCard[] = [],
): Delivery[] {
  const loaded = new Map(
    vehicles.flatMap(({ shipments }) => (shipments ?? []).map((one) => [one.shipmentCode, one])),
  );
  // The one shipment without a code is made up by the BE from the order's milestones: a truck that names its load knows better.
  const recorded = (order.shipments ?? []).filter(
    ({ shipmentCode }) => shipmentCode || loaded.size === 0,
  );
  for (const { shipmentCode } of recorded) if (shipmentCode) loaded.delete(shipmentCode);
  const entries: Entry[] = [
    ...recorded.map((shipment) => ({
      ...blank(shipment.status),
      code: shipment.shipmentCode ?? null,
      lines: shipment.lines ?? [],
      leftAt: shipment.handedOverAt ?? null,
      endedAt: shipment.outcomeAt ?? null,
      reason: shipment.failureReason ?? null,
    })),
    ...[...loaded.values()].map(({ shipmentCode, status }) => ({
      ...blank(status),
      code: shipmentCode,
    })),
  ];
  if (entries.length === 0) entries.push(...fromTimeline(order));
  entries.forEach((entry, at) => {
    entries[at] = onTruck(entry, entry.code ? lastTripOf(entry.code, vehicles) : undefined);
  });
  // A truck of an older BE names no load: it carried the delivery nothing else is known of, else one of its own.
  for (const vehicle of vehicles.filter(({ shipments }) => !shipments?.length)) {
    const without = entries.findIndex((entry) => !entry.vehicle);
    if (without < 0) entries.push(onTruck(blank("HANDED_OVER"), vehicle));
    else entries[without] = onTruck(entries[without]!, vehicle);
  }

  for (const failure of order.deliveryFailures ?? []) {
    settle(entries, failure.shipmentCode, "DELIVERY_FAILED").failures.push(failure);
  }
  // A card another one took the place of has nothing left to say.
  for (const card of cards.filter(({ status }) => status !== "SUPERSEDED")) {
    const entry = settle(entries, card.shipmentCode, "DELIVERED_WITH_EXCEPTIONS");
    entry.shortfalls.push(card);
    entry.endedAt ??= card.deliveredOn ?? null;
    entry.missing = card.missingCartons;
  }

  const time = ({ leftAt, endedAt }: Entry) => Date.parse(leftAt ?? endedAt ?? "") || 0;
  return entries
    .map((entry, at) => ({ entry, at }))
    .sort((a, b) => time(a.entry) - time(b.entry) || a.at - b.at)
    .map(({ entry, at }, index) => ({
      ...entry,
      key: entry.code ?? `delivery-${at}`,
      index: index + 1,
    }))
    .reverse();
}

/** What a delivery carried of one good, and what of it was not taken. */
export interface DeliveredGoods {
  key: string;
  said: (string | null | undefined)[];
  src: string | null | undefined;
  name: string;
  cartons: number | null;
  pieces: number | null;
  short: { received: number; missing: number; reason: string | null } | null;
}

/** The goods of one delivery, by the names the customer knows them; a card of missing cartons knows more than the shipment. */
export function goodsOfDelivery(
  { lines, shortfalls }: Delivery,
  ordered: Order["lines"],
): DeliveredGoods[] {
  const missing = new Map(
    shortfalls.flatMap((card) => card.lines.map((line) => [line.orderLineId, line])),
  );
  const carried = new Map(lines.map((line) => [line.orderLineId, line]));
  return [...new Set([...carried.keys(), ...missing.keys()])].map((key) => {
    const line = carried.get(key);
    const short = missing.get(key);
    const good = ordered.find(({ lineId }) => lineId === key);
    const inCarton = good?.unitsPerCarton;
    const cartons = line && inCarton ? line.quantity / inCarton : null;
    const names = { productName: line?.productName ?? short?.productName };
    return {
      key,
      said: [good?.designName, good?.productName, good?.variantName, names.productName, good?.sku],
      src: good?.previewUrl,
      name:
        (good && orderLineName(good)) ??
        names.productName ??
        good?.sku ??
        line?.sku ??
        short?.sku ??
        "Hàng của đơn",
      cartons: short?.shipmentCartons ?? (Number.isInteger(cartons) ? cartons : null),
      pieces: line?.quantity ?? null,
      short: short
        ? {
            received: short.receivedCartons,
            missing: short.missingCartons,
            reason: shortfallReasonText(short.reasons),
          }
        : null,
    };
  });
}
