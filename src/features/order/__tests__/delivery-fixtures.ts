/**
 * One order sent in two deliveries, as the BE answers about it: the first left on 21/12 and came three cartons short, the
 * second left on 24/12 and found nobody. Its parts come from three endpoints and are tied by the shipments' codes.
 */
import { customerShortfallCardSchema } from "@/lib/domain/shortfall-card";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { customerDeliveryFailureDtoSchema } from "../delivery-failure-schemas";
import { orderDtoSchema, orderVehiclesDtoSchema } from "../schemas";

import { beOrder, orderId } from "./fixtures";

export const CUP = "1a2b3c4d-0000-4000-8000-000000000001";
export const BAG = "1a2b3c4d-0000-4000-8000-000000000002";

/** Lines the way the customer named them, in cartons of a thousand cups and of 250 bags. */
export const beLines = [
  {
    ...beOrder.lines[0],
    designName: "Ly cà phê Nhà Mình",
    productName: "Ly giấy 12oz",
    quantity: 60_000,
    cartons: 60,
    unitsPerCarton: 1000,
  },
  {
    ...beOrder.lines[1],
    designName: null,
    productName: "Túi kraft",
    variantName: "Cỡ vừa",
    quantity: 5000,
    cartons: 20,
    unitsPerCarton: 250,
  },
];

export const FIRST = "SH-0001";
export const SECOND = "SH-0002";

const beFirst = {
  shipmentId: "7d51f000-0000-4000-8000-000000000001",
  shipmentCode: FIRST,
  status: "DELIVERED_WITH_EXCEPTIONS",
  handedOverAt: "2026-12-21T01:00:00Z",
  outcomeAt: "2026-12-21T03:20:00Z",
  lines: [{ orderLineId: CUP, sku: "CUP", quantity: 40_000, returnableQuantity: 0 }],
};
const beSecond = {
  shipmentId: "7d51f000-0000-4000-8000-000000000002",
  shipmentCode: SECOND,
  status: "DELIVERY_FAILED",
  handedOverAt: "2026-12-24T01:15:00Z",
  outcomeAt: "2026-12-24T02:40:00Z",
  failureReason: "CUSTOMER_ABSENT",
  lines: [
    { orderLineId: CUP, sku: "CUP", quantity: 20_000, returnableQuantity: 0 },
    { orderLineId: BAG, sku: "BAG", quantity: 5000, returnableQuantity: 0 },
  ],
};

export const beFailure = {
  shipmentId: beSecond.shipmentId,
  shipmentCode: SECOND,
  state: "OPEN",
  replyDueOn: "2026-12-31",
};

export const beTrips = [
  {
    loadCode: "CX-20261221-01",
    vehiclePlate: "51C-482.16",
    handedOverAt: "2026-12-21T01:00:00Z",
    milestones: [
      { milestone: "DEPARTED", at: "2026-12-21T01:05:00Z" },
      { milestone: "ARRIVED", at: "2026-12-21T03:05:00Z", shipmentCode: FIRST },
      { milestone: "RETURNED", at: "2026-12-21T06:00:00Z" },
    ],
    shipments: [
      {
        shipmentCode: FIRST,
        status: "DELIVERED_WITH_EXCEPTIONS",
        outcomeAt: "2026-12-21T03:20:00Z",
        receivedCartons: 37,
        notReceivedCartons: 3,
      },
    ],
  },
  {
    loadCode: "CX-20261224-02",
    vehiclePlate: "51D-127.90",
    milestones: [
      { milestone: "DEPARTED", at: "2026-12-24T01:20:00Z" },
      { milestone: "ARRIVED", at: "2026-12-24T02:35:00Z", shipmentCode: SECOND },
    ],
    shipments: [{ shipmentCode: SECOND, status: "DELIVERY_FAILED" }],
  },
];

/** Three of the first delivery's forty cartons, waiting for the customer's word until 28/12. */
export const beCard = {
  ...RAW_SHORTFALL,
  orderId,
  shipmentCode: FIRST,
  chooseDueOn: "2026-12-28",
  lines: [
    {
      ...RAW_SHORTFALL.lines[0]!,
      orderLineId: CUP,
      shipmentCartons: 40,
      receivedCartons: 37,
      missingCartons: 3,
    },
  ],
};

export const beTroubled = {
  ...beOrder,
  status: "SHIPPED",
  statusGroup: "SHIPPING",
  deliveryState: "DELIVERY_FAILED",
  lines: beLines,
  shipments: [beFirst, beSecond],
  deliveryFailures: [beFailure],
};

export const orderOf = (over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({ ...beTroubled, ...over });
export const tripsOf = (trips: unknown = beTrips) => orderVehiclesDtoSchema.parse(trips);
export const cardOf = (over: Record<string, unknown> = {}) =>
  customerShortfallCardSchema.parse({ ...beCard, ...over });
export const failureOf = (over: Record<string, unknown> = {}) =>
  customerDeliveryFailureDtoSchema.parse({ ...beFailure, ...over });
