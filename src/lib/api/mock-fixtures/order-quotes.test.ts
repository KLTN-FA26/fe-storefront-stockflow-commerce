import { describe, expect, it } from "vitest";

import { mockQuotesOfOrders } from "./order-quotes";
import { seedMockOrders } from "./orders";
import { createMockQuoteBook, mockQuoteSeed, mockQuoteView } from "./quotes";

const CUSTOMER = "CUS-TEST";
const NOW = new Date("2026-12-25T03:00:00Z");
const orders = seedMockOrders(CUSTOMER).filter((order) => order.customerId === CUSTOMER);
/** What the trial pages read: the quotes that wait or ended, and those the orders were made from. */
const quotes = [...mockQuoteSeed(CUSTOMER, NOW), ...mockQuotesOfOrders(orders)];
const book = createMockQuoteBook(CUSTOMER, quotes, { now: () => NOW });

it("has no two quotes under one address", () => {
  const seen = new Map<string, string>();
  const clashes = quotes.flatMap(({ id, quoteNumber }) => {
    const other = seen.get(id);
    seen.set(id, quoteNumber);
    return other ? [`${other} and ${quoteNumber}`] : [];
  });
  expect(clashes).toEqual([]);
});

// 14 BR-01: there is no order without a quote.
describe.each(orders.map((order) => [order.orderNumber, order] as const))(
  "the quote order %s was made from",
  (_, order) => {
    const quote = quotes.find((one) => one.quoteNumber === order.sourceQuoteNumber)!;

    it("opens under the number the order names", () => {
      expect(book.get(order.sourceQuoteId ?? "")).toMatchObject({
        status: 200,
        data: { data: { status: "CONVERTED", quoteNumber: order.sourceQuoteNumber } },
      });
    });

    it("was accepted at the total the order was made at, and names the order", () => {
      expect(mockQuoteView(quote, NOW)).toMatchObject({
        // A supplement accepted since has changed the order, not the quote it came from.
        acceptedTotal: order.amendments?.[0]?.totalBefore ?? order.totalAmount,
        convertedOrder: { orderId: order.orderId, orderNumber: order.orderNumber },
      });
    });

    it("was sent, answered while it was good, and then became the order", () => {
      const days = [quote.sentAt, quote.respondedAt, quote.convertedAt].map((day) =>
        Date.parse(day ?? ""),
      );
      expect(days).toEqual([...days].sort((a, b) => a - b));
      expect(days[1]).toBeLessThan(Date.parse(quote.validUntil));
      expect(days[2]).toBe(Date.parse(order.placedAt));
    });
  },
);
