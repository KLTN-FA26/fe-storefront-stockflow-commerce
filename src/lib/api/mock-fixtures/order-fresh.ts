/**
 * A trial order delivered in the last days, so a return can be asked for on whatever day one looks (the contract gives
 * seven): its days run back from today. The first batch came six days ago and two of its cartons are on their way back
 * (`returns-seed.ts`); the second came two days ago.
 */

import { vnDayOf } from "@/lib/format/date";

import { MOCK_CARRY_BAG, MOCK_COFFEE_CUP } from "./deal-goods";

import type { MockContractBatch } from "./contracts";
import type { MockOrder, MockOrderAddress } from "./orders";

export const MOCK_FRESH_ORDER_ID = "0c0e0000-0000-4000-8000-000000000005";
const DAY = 86_400_000;
const LINES = {
  cup: "1a2b3c4d-0000-4000-8000-000000009007",
  bag: "1a2b3c4d-0000-4000-8000-000000009008",
} as const;

const dayAgo = (now: Date, days: number) => vnDayOf(new Date(now.getTime() - days * DAY));

/** 16 cartons of the carrier bag and 48 of the kraft cup, VAT 8 %, paid in full, delivered in two batches. */
export function seedFreshOrder(
  customerId: string,
  shippingAddress: MockOrderAddress,
  sourceQuoteId: string,
  now: Date = new Date(),
): MockOrder {
  /** So many days ago at this hour, Vietnam time. */
  const ago = (days: number, time: string) =>
    new Date(`${dayAgo(now, days)}T${time}:00+07:00`).toISOString();
  const orderNumber = `SO-${dayAgo(now, 32).replaceAll("-", "")}-900005`;
  return {
    orderId: MOCK_FRESH_ORDER_ID,
    orderNumber,
    customerId,
    status: "DELIVERED",
    netAmount: 64_640_000,
    taxAmount: 5_171_200,
    totalAmount: 69_811_200,
    sourceQuoteId,
    sourceQuoteNumber: `QT-${dayAgo(now, 36).replaceAll("-", "")}-0104`,
    currency: "VND",
    lines: [
      {
        lineId: LINES.bag,
        ...MOCK_CARRY_BAG,
        designSnapshotId: "9c0d1e2f-0000-4000-8000-000000009052",
        quantity: 4_000,
        unitPrice: 3200,
        lineTotal: 12_800_000,
        cartons: 16,
        unitsPerCarton: 250,
        reservationIds: [],
      },
      {
        lineId: LINES.cup,
        ...MOCK_COFFEE_CUP,
        designSnapshotId: "9c0d1e2f-0000-4000-8000-000000009051",
        quantity: 48_000,
        unitPrice: 1080,
        lineTotal: 51_840_000,
        cartons: 48,
        unitsPerCarton: 1000,
        reservationIds: [],
      },
    ],
    placedAt: ago(32, "09:15"),
    createdBy: "sales",
    lastModifiedAt: ago(2, "10:05"),
    lastModifiedBy: "warehouse",
    shippingAddress,
    paymentTerm: "DEPOSIT",
    depositRequired: 20_943_360,
    paidAmount: 69_811_200,
    shipments: [
      {
        shipmentId: "5b1d0e00-0000-4000-8000-000000009051",
        shipmentCode: `${orderNumber}-S1`,
        status: "DELIVERED",
        packageCount: 30,
        carrierName: "Xe công ty",
        handedOverAt: ago(6, "07:40"),
        outcomeAt: ago(6, "10:20"),
        lines: [{ lineId: LINES.cup, quantity: 30_000 }],
      },
      {
        shipmentId: "5b1d0e00-0000-4000-8000-000000009052",
        shipmentCode: `${orderNumber}-S2`,
        status: "DELIVERED",
        packageCount: 34,
        carrierName: "Xe công ty",
        handedOverAt: ago(2, "07:30"),
        outcomeAt: ago(2, "10:05"),
        lines: [
          { lineId: LINES.cup, quantity: 18_000 },
          { lineId: LINES.bag, quantity: 4_000 },
        ],
      },
    ],
    history: [
      { status: "DRAFT", occurredAt: ago(32, "09:15") },
      { status: "PENDING_CONTRACT", occurredAt: ago(32, "10:40") },
      { status: "PENDING_PAYMENT", occurredAt: ago(31, "09:30") },
      { status: "CONFIRMED", occurredAt: ago(30, "14:20") },
      { status: "IN_PRODUCTION", occurredAt: ago(27, "08:30") },
      { status: "READY_TO_FULFILL", occurredAt: ago(9, "16:00") },
      { status: "IN_FULFILMENT", occurredAt: ago(8, "08:10") },
      { status: "SHIPPED", occurredAt: ago(6, "07:40") },
      { status: "DELIVERED", occurredAt: ago(2, "10:05") },
    ],
  };
}

/** The two batches its signed contract names, each kept to its days. */
export function freshContractBatches(now: Date = new Date()): MockContractBatch[] {
  const cups = (cartons: number) => ({
    orderLineId: LINES.cup,
    sku: MOCK_COFFEE_CUP.sku,
    cartons,
    units: cartons * 1000,
    designName: MOCK_COFFEE_CUP.designName,
    previewUrl: MOCK_COFFEE_CUP.previewUrl,
  });
  return [
    {
      seq: 1,
      windowStart: dayAgo(now, 7),
      windowEnd: dayAgo(now, 5),
      value: 34_992_000,
      lines: [cups(30)],
    },
    {
      seq: 2,
      windowStart: dayAgo(now, 3),
      windowEnd: dayAgo(now, 1),
      value: 34_819_200,
      lines: [
        cups(18),
        {
          orderLineId: LINES.bag,
          sku: MOCK_CARRY_BAG.sku,
          cartons: 16,
          units: 4_000,
          designName: MOCK_CARRY_BAG.designName,
          previewUrl: MOCK_CARRY_BAG.previewUrl,
        },
      ],
    },
  ];
}
