/**
 * A trial order whose delivery does not go smoothly, so every part of the delivery sheet has something to show: two
 * batches, the first three cartons short (its card waits for an agreement), the second brought back because nobody was
 * there to receive it, its day moved once before. The vehicles, the batches and the cards are what the BE would answer.
 */

import { MOCK_BROWN_BAG, MOCK_RED_CUP } from "./deal-goods";

import type { MockContractBatch } from "./contracts";
import type { MockOrder, MockOrderAddress } from "./orders";

export const MOCK_ROUGH_ORDER_ID = "0c0e0000-0000-4000-8000-000000000004";
const ORDER_NUMBER = "SO-20261205-900004";
const LINES = {
  cup: "1a2b3c4d-0000-4000-8000-000000009005",
  bag: "1a2b3c4d-0000-4000-8000-000000009006",
} as const;
const SHIPMENTS = {
  first: { id: "5b1d0e00-0000-4000-8000-000000009041", code: `${ORDER_NUMBER}-S1` },
  second: { id: "5b1d0e00-0000-4000-8000-000000009042", code: `${ORDER_NUMBER}-S2` },
} as const;

/** A moment of December 2026, Vietnam time. */
const at = (day: number, time: string) =>
  new Date(`2026-12-${String(day).padStart(2, "0")}T${time}:00+07:00`).toISOString();

/** 60 cartons of the red cup and 20 of the brown bag, VAT 8 %, paid in full before the first batch left. */
export function seedRoughOrder(
  customerId: string,
  shippingAddress: MockOrderAddress,
  sourceQuoteId: string,
): MockOrder {
  return {
    orderId: MOCK_ROUGH_ORDER_ID,
    orderNumber: ORDER_NUMBER,
    customerId,
    status: "SHIPPED",
    netAmount: 97_000_000,
    taxAmount: 7_760_000,
    totalAmount: 104_760_000,
    sourceQuoteId,
    sourceQuoteNumber: "QT-20261202-0117",
    currency: "VND",
    lines: [
      {
        lineId: LINES.cup,
        ...MOCK_RED_CUP,
        designSnapshotId: "9c0d1e2f-0000-4000-8000-000000009041",
        quantity: 60_000,
        unitPrice: 1350,
        lineTotal: 81_000_000,
        cartons: 60,
        unitsPerCarton: 1000,
        reservationIds: [],
      },
      {
        lineId: LINES.bag,
        ...MOCK_BROWN_BAG,
        designSnapshotId: "9c0d1e2f-0000-4000-8000-000000009042",
        quantity: 5_000,
        unitPrice: 3200,
        lineTotal: 16_000_000,
        cartons: 20,
        unitsPerCarton: 250,
        reservationIds: [],
      },
    ],
    placedAt: at(5, "09:20"),
    createdBy: "sales",
    lastModifiedAt: at(24, "09:50"),
    lastModifiedBy: "warehouse",
    shippingAddress,
    paymentTerm: "DEPOSIT",
    depositRequired: 31_428_000,
    paidAmount: 104_760_000,
    shipments: [
      {
        shipmentId: SHIPMENTS.first.id,
        shipmentCode: SHIPMENTS.first.code,
        status: "DELIVERED_WITH_EXCEPTIONS",
        packageCount: 40,
        carrierName: "Xe công ty",
        handedOverAt: at(21, "07:45"),
        outcomeAt: at(21, "10:20"),
        lines: [{ lineId: LINES.cup, quantity: 40_000 }],
      },
      {
        shipmentId: SHIPMENTS.second.id,
        shipmentCode: SHIPMENTS.second.code,
        status: "DELIVERY_FAILED",
        failureReason: "CUSTOMER_ABSENT",
        packageCount: 40,
        carrierName: "Xe công ty",
        handedOverAt: at(24, "07:50"),
        outcomeAt: at(24, "09:50"),
        lines: [
          { lineId: LINES.cup, quantity: 20_000 },
          { lineId: LINES.bag, quantity: 5_000 },
        ],
      },
    ],
    deliveryFailures: [
      {
        shipmentId: SHIPMENTS.second.id,
        shipmentCode: SHIPMENTS.second.code,
        deliveryBatchSeq: 2,
        state: "OPEN",
        replyDueOn: "2026-12-31",
      },
    ],
    history: [
      { status: "DRAFT", occurredAt: at(5, "09:20") },
      { status: "PENDING_CONTRACT", occurredAt: at(5, "11:05") },
      { status: "PENDING_PAYMENT", occurredAt: at(6, "10:12") },
      { status: "CONFIRMED", occurredAt: at(7, "14:10") },
      { status: "IN_PRODUCTION", occurredAt: at(8, "08:30") },
      { status: "READY_TO_FULFILL", occurredAt: at(18, "16:00") },
      { status: "IN_FULFILMENT", occurredAt: at(19, "08:10") },
      { status: "SHIPPED", occurredAt: at(21, "07:45") },
    ],
  };
}

const WINDOWS = {
  first: { windowStart: "2026-12-19", windowEnd: "2026-12-21" },
  signed: { windowStart: "2026-12-22", windowEnd: "2026-12-23" },
  second: { windowStart: "2026-12-24", windowEnd: "2026-12-26" },
} as const;

/** The two batches its signed contract names. */
export const roughContractBatches: MockContractBatch[] = [
  {
    seq: 1,
    ...WINDOWS.first,
    value: 58_320_000,
    lines: [
      {
        orderLineId: LINES.cup,
        sku: MOCK_RED_CUP.sku,
        cartons: 40,
        units: 40_000,
        designName: MOCK_RED_CUP.designName,
        previewUrl: MOCK_RED_CUP.previewUrl,
      },
    ],
  },
  {
    seq: 2,
    ...WINDOWS.signed,
    value: 46_440_000,
    lines: [
      {
        orderLineId: LINES.cup,
        sku: MOCK_RED_CUP.sku,
        cartons: 20,
        units: 20_000,
        designName: MOCK_RED_CUP.designName,
        previewUrl: MOCK_RED_CUP.previewUrl,
      },
      {
        orderLineId: LINES.bag,
        sku: MOCK_BROWN_BAG.sku,
        cartons: 20,
        units: 5_000,
        designName: MOCK_BROWN_BAG.designName,
        previewUrl: MOCK_BROWN_BAG.previewUrl,
      },
    ],
  },
];

const batchId = (seq: number) => `0c0e0000-0000-4000-b00${seq}-000000000004`;

/** GET /orders/me/{orderId}/delivery-batches: the second batch once moved, two days on. */
export const roughSchedule = {
  orderId: MOCK_ROUGH_ORDER_ID,
  orderNumber: ORDER_NUMBER,
  batches: [
    {
      batchId: batchId(1),
      seq: 1,
      state: "DELIVERED",
      late: false,
      deliveredAt: at(21, "10:20"),
      contractWindowStart: WINDOWS.first.windowStart,
      contractWindowEnd: WINDOWS.first.windowEnd,
      ...WINDOWS.first,
      windowChanges: [],
    },
    {
      batchId: batchId(2),
      seq: 2,
      state: "IN_DELIVERY",
      late: false,
      contractWindowStart: WINDOWS.signed.windowStart,
      contractWindowEnd: WINDOWS.signed.windowEnd,
      ...WINDOWS.second,
      windowChanges: [
        {
          id: "c4a90000-0000-4000-8000-000000000001",
          oldStart: WINDOWS.signed.windowStart,
          oldEnd: WINDOWS.signed.windowEnd,
          newStart: WINDOWS.second.windowStart,
          newEnd: WINDOWS.second.windowEnd,
          reason: "CUSTOMER_REQUEST",
          changedAt: at(20, "15:30"),
        },
      ],
    },
  ],
};

const done = (key: string, moment: string) => ({ key, state: "DONE", at: moment, yourTurn: false });

/** GET /fulfillment/orders/me/{orderId}/progress. */
export const roughProgress = {
  orderId: MOCK_ROUGH_ORDER_ID,
  orderNumber: ORDER_NUMBER,
  batches: [
    {
      batchId: batchId(1),
      seq: 1,
      ...WINDOWS.first,
      late: false,
      stages: [
        done("CONTRACT", at(6, "10:12")),
        done("PAYMENT", at(7, "14:10")),
        done("PREPARING", at(21, "07:45")),
        done("SHIPPING", at(21, "10:20")),
        done("DELIVERED", at(21, "10:20")),
      ],
    },
    {
      batchId: batchId(2),
      seq: 2,
      ...WINDOWS.second,
      late: true,
      stages: [
        done("CONTRACT", at(6, "10:12")),
        done("PAYMENT", at(18, "16:00")),
        done("PREPARING", at(24, "07:50")),
        {
          key: "SHIPPING",
          state: "CURRENT",
          at: at(24, "07:50"),
          expectedAt: WINDOWS.second.windowEnd,
          yourTurn: false,
        },
        {
          key: "DELIVERED",
          state: "TODO",
          expectedAt: WINDOWS.second.windowEnd,
          yourTurn: false,
        },
      ],
    },
  ],
};

/** GET /fulfillment/orders/me/{orderId}/vehicles: one trip a batch. */
export const roughVehicles = [
  {
    loadCode: "CX-20261221-01",
    vehiclePlate: "51C-482.16",
    handedOverAt: at(21, "07:45"),
    milestones: [
      { milestone: "DEPARTED", at: at(21, "08:05") },
      { milestone: "ARRIVED", at: at(21, "10:05"), shipmentCode: SHIPMENTS.first.code },
    ],
    shipments: [
      {
        shipmentCode: SHIPMENTS.first.code,
        status: "DELIVERED_WITH_EXCEPTIONS",
        outcomeAt: at(21, "10:20"),
        receivedCartons: 37,
        notReceivedCartons: 3,
      },
    ],
  },
  {
    loadCode: "CX-20261224-02",
    vehiclePlate: "51D-127.90",
    handedOverAt: at(24, "07:50"),
    milestones: [
      { milestone: "DEPARTED", at: at(24, "08:20") },
      { milestone: "ARRIVED", at: at(24, "09:35"), shipmentCode: SHIPMENTS.second.code },
    ],
    shipments: [
      {
        shipmentCode: SHIPMENTS.second.code,
        status: "DELIVERY_FAILED",
        outcomeAt: at(24, "09:50"),
      },
    ],
  },
];

/** GET /orders/me/{orderId}/shortfall-cards: three of forty cartons, over the contract's 5 %. */
export const roughShortfallCards = [
  {
    cardId: "5a0f0000-0000-4000-8000-000000000002",
    code: "GT-20261221-0002",
    orderId: MOCK_ROUGH_ORDER_ID,
    orderNumber: ORDER_NUMBER,
    shipmentCode: SHIPMENTS.first.code,
    deliveryBatchSeq: 1,
    tripCode: "CX-20261221-01",
    deliveredOn: "2026-12-21",
    status: "SENT",
    missingCartons: 3,
    thresholdPercent: 5,
    thresholdCartons: 2,
    aboveThreshold: true,
    legacyContract: false,
    lines: [
      {
        orderLineId: LINES.cup,
        sku: MOCK_RED_CUP.sku,
        productName: MOCK_RED_CUP.designName,
        shipmentCartons: 40,
        receivedCartons: 37,
        missingCartons: 3,
        reasons: ["CRUSHED", "MISSING"],
      },
    ],
    options: [
      { choice: "MAKE_UP_WITH_NEXT_BATCH", available: true, targetBatchSeq: 2 },
      { choice: "MAKE_UP_SEPARATE", available: true },
      { choice: "REDUCE", available: true },
    ],
    chooseDueOn: "2026-12-28",
    version: 1,
  },
];
