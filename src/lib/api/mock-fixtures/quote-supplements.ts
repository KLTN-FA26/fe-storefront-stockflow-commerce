/**
 * The supplementary quotes of the demo story (flow audit 2026-12-03 §6, UX round 3 "chưa kiểm được"):
 *
 * - `open` (QT-20260905-9001-BS1) is SENT for the order made from the converted quote, whose contract is
 *   SENT: while it is open the contract cannot be signed (§6.4, `openSupplement`). Accepting it applies it to
 *   the order and reopens the contract for redrawing (`revisingFor`), as BE QuoteService.accept does.
 * - `applied` (QT-20261012-0071-BS1) was accepted earlier on another order (`MOCK_AMENDED_ORDER_ID`): that
 *   order carries the amendment and its contract is being redrawn.
 *
 * Mock layer only. No value imports from the other fixtures, so orders.ts, contracts.ts and quotes.ts can all
 * read it without a cycle.
 */

import type { MockQuote, MockQuoteTier } from "./quotes";

export const MOCK_SUPPLEMENT_IDS = {
  /** SENT, waiting for the customer: blocks the signing of the order's contract. */
  open: "5a1e0000-0000-4000-8000-000000000009",
  /** Accepted (CONVERTED) and applied to `MOCK_AMENDED_ORDER_ID`. */
  applied: "5a1e0000-0000-4000-8000-00000000000a",
} as const;

/** The order the open supplement amends (the converted quote's, `MOCK_PENDING_CONTRACT_ORDER_ID`). */
export const MOCK_SUPPLEMENTED_ORDER = {
  orderId: "0c0e0000-0000-4000-8000-000000000001",
  orderNumber: "SO-20260910-900001",
  /** 60 cartons × 1.000 × 1.150 đ + plate fee 1.500.000 đ, VAT 8 %. */
  totalBefore: 76_140_000,
} as const;

/** The order a supplement was already applied to; its contract is being redrawn (revision 2). */
export const MOCK_AMENDED_ORDER = {
  orderId: "0c0e0000-0000-4000-8000-000000000002",
  orderNumber: "SO-20261015-900002",
  supplementNumber: "QT-20261012-0071-BS1",
  appliedAt: "2026-11-20T03:00:00Z",
  /** 40 cartons of the 12oz cup at 1.250 đ, VAT 8 %. */
  totalBefore: 54_000_000,
  /** 60 cartons at 1.150 đ, VAT 8 %. */
  totalAfter: 74_520_000,
  contractRevision: 2,
} as const;

/** The open supplement's base quote (`MOCK_QUOTE_IDS.converted` of wf02.ts) and its number. */
const BASE = { id: "5a1e0000-0000-4000-8000-000000000004", number: "QT-20260905-9001" } as const;

const CUP_TIERS: MockQuoteTier[] = [
  { minQuantity: 20, unitPrice: 1250 },
  { minQuantity: 50, unitPrice: 1150 },
  { minQuantity: 100, unitPrice: 1050 },
];
const VAT = { taxClass: "STANDARD", taxRate: 8 };
const lineId = (n: number) => `5a1e1100-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
const CUP_ORDER_LINE = "1a2b3c4d-0000-4000-8000-000000002329";

/** The two supplementary quotes; dates of the open one follow `now`. */
export function mockSupplementQuotes(customerId: string, now: Date): MockQuote[] {
  const at = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();
  return [
    {
      // 60 → 80 cartons of the cup, and a lid added: Sales re-priced the order before it was signed.
      id: MOCK_SUPPLEMENT_IDS.open,
      quoteNumber: `${BASE.number}-BS1`,
      customerId,
      status: "SENT",
      revision: 1,
      createdAt: at(-2),
      sentAt: at(-1),
      validUntil: at(13),
      supplement: {
        kind: "SUPPLEMENT",
        baseQuoteId: BASE.id,
        baseQuoteNumber: BASE.number,
        amendsOrderId: MOCK_SUPPLEMENTED_ORDER.orderId,
        amendsOrderNumber: MOCK_SUPPLEMENTED_ORDER.orderNumber,
        supplementNo: 1,
        orderTotalBefore: MOCK_SUPPLEMENTED_ORDER.totalBefore,
      },
      lines: [
        {
          id: lineId(20),
          lineNo: 1,
          amendment: {
            role: "CHANGE",
            orderLineId: CUP_ORDER_LINE,
            cartonsBefore: 60,
            unitPriceBefore: 1150,
          },
          sku: "LY-GIAY-DEMO-12OZ-XANH",
          designName: "Ly giấy 12oz logo xanh",
          productName: "Ly giấy 12oz",
          cartons: 80,
          unitsPerCarton: 1000,
          tiers: CUP_TIERS,
          ...VAT,
        },
        {
          id: lineId(21),
          lineNo: 2,
          amendment: { role: "ADD" },
          sku: "NAP-LY-DEMO-90-TRANG",
          designName: "Nắp ly 90mm in logo",
          productName: "Nắp ly 90mm",
          cartons: 30,
          unitsPerCarton: 2000,
          tiers: [
            { minQuantity: 10, unitPrice: 180 },
            { minQuantity: 50, unitPrice: 160 },
          ],
          ...VAT,
        },
      ],
      fees: [],
      history: [
        { revision: 1, toStatus: "DRAFT", changedAt: at(-2) },
        { revision: 1, fromStatus: "DRAFT", toStatus: "SENT", changedAt: at(-1) },
      ],
      version: 2,
    },
    {
      // Accepted on 20/11: the amended order's contract is redrawn at revision 2.
      id: MOCK_SUPPLEMENT_IDS.applied,
      quoteNumber: MOCK_AMENDED_ORDER.supplementNumber,
      customerId,
      status: "CONVERTED",
      revision: 1,
      createdAt: "2026-11-17T02:00:00Z",
      sentAt: "2026-11-18T02:00:00Z",
      validUntil: "2026-12-02T02:00:00Z",
      respondedAt: MOCK_AMENDED_ORDER.appliedAt,
      supplement: {
        kind: "SUPPLEMENT",
        amendsOrderId: MOCK_AMENDED_ORDER.orderId,
        amendsOrderNumber: MOCK_AMENDED_ORDER.orderNumber,
        supplementNo: 1,
        orderTotalBefore: MOCK_AMENDED_ORDER.totalBefore,
      },
      lines: [
        {
          id: lineId(22),
          amendment: {
            role: "CHANGE",
            orderLineId: CUP_ORDER_LINE,
            cartonsBefore: 40,
            unitPriceBefore: 1250,
          },
          lineNo: 1,
          sku: "LY-GIAY-DEMO-12OZ-XANH",
          designName: "Ly giấy 12oz logo xanh",
          productName: "Ly giấy 12oz",
          cartons: 60,
          unitsPerCarton: 1000,
          tiers: CUP_TIERS,
          ...VAT,
          acceptedCartons: 60,
          acceptedUnitPrice: 1150,
        },
      ],
      fees: [],
      history: [
        { revision: 1, toStatus: "DRAFT", changedAt: "2026-11-17T02:00:00Z" },
        {
          revision: 1,
          fromStatus: "DRAFT",
          toStatus: "SENT",
          changedAt: "2026-11-18T02:00:00Z",
        },
        {
          revision: 1,
          fromStatus: "SENT",
          toStatus: "ACCEPTED",
          changedAt: MOCK_AMENDED_ORDER.appliedAt,
        },
        {
          revision: 1,
          fromStatus: "ACCEPTED",
          toStatus: "CONVERTED",
          changedAt: MOCK_AMENDED_ORDER.appliedAt,
        },
      ],
      version: 3,
    },
  ];
}
