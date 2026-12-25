/**
 * The accepted quotes the seeded orders were made from, so the first paper of every order opens (14 BR-01: no order
 * without a quote). Each is the order itself read backwards: its lines at the price they were ordered at.
 */

import { MOCK_PENDING_CONTRACT_ORDER_ID, type MockOrder } from "./orders";
import { MOCK_AMENDED_ORDER } from "./quote-supplements";
import type { MockQuote } from "./quotes";

const DAY = 86_400_000;
const VAT = { taxClass: "STANDARD", taxRate: 8 };

/** What was accepted of an order a supplement has changed since: the lines it has now are the supplement's. */
const FIRST_ACCEPTED = new Map([
  [MOCK_AMENDED_ORDER.orderId as string, { cartons: 40, unitPrice: 1_250 }],
]);

function quoteOf(order: MockOrder): MockQuote | null {
  const { sourceQuoteId, sourceQuoteNumber } = order;
  if (!sourceQuoteId || !sourceQuoteNumber) return null;
  const accepted = FIRST_ACCEPTED.get(order.orderId);
  const at = (days: number) => new Date(Date.parse(order.placedAt) + days * DAY).toISOString();
  return {
    id: sourceQuoteId,
    quoteNumber: sourceQuoteNumber,
    customerId: order.customerId,
    status: "CONVERTED",
    revision: 1,
    createdAt: at(-6),
    sentAt: at(-5),
    respondedAt: at(-2),
    validUntil: at(9),
    lines: order.lines.map((line, index) => ({
      id: `5a1e11${String(index).padStart(2, "0")}${order.orderId.slice(8)}`,
      lineNo: index + 1,
      sku: line.sku,
      ...(line.designName ? { designName: line.designName } : {}),
      ...(line.productName ? { productName: line.productName } : {}),
      ...(line.variantName ? { variantName: line.variantName } : {}),
      ...(line.previewUrl ? { previewUrl: line.previewUrl } : {}),
      cartons: accepted?.cartons ?? line.cartons ?? line.quantity,
      unitsPerCarton: line.unitsPerCarton ?? 1,
      tiers: [{ minQuantity: 1, unitPrice: accepted?.unitPrice ?? line.unitPrice }],
      ...VAT,
      acceptedCartons: accepted?.cartons ?? line.cartons ?? line.quantity,
      acceptedUnitPrice: accepted?.unitPrice ?? line.unitPrice,
    })),
    fees: (order.fees ?? [])
      .filter((fee) => fee.kind === "PLATE_FEE")
      .map((fee, index) => ({
        id: `5a1ef${String(index).padStart(3, "0")}${order.orderId.slice(8)}`,
        kind: "PLATE_FEE" as const,
        ...(fee.sku ? { sku: fee.sku } : {}),
        amount: fee.amount,
        ...VAT,
      })),
    convertedOrder: {
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      status: order.status,
      total: order.totalAmount,
    },
    convertedAt: order.placedAt,
    history: [
      { revision: 1, toStatus: "DRAFT", changedAt: at(-6) },
      { revision: 1, fromStatus: "DRAFT", toStatus: "SENT", changedAt: at(-5) },
      { revision: 1, fromStatus: "SENT", toStatus: "ACCEPTED", changedAt: at(-2) },
      { revision: 1, fromStatus: "ACCEPTED", toStatus: "CONVERTED", changedAt: order.placedAt },
    ],
    version: 4,
  };
}

/** The quotes of the orders but the one whose quote is a story of its own (quotes.ts, `converted`). */
export const mockQuotesOfOrders = (orders: readonly MockOrder[]): MockQuote[] =>
  orders
    .filter(({ orderId }) => orderId !== MOCK_PENDING_CONTRACT_ORDER_ID)
    .flatMap((order) => quoteOf(order) ?? []);
