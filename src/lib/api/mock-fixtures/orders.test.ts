import { describe, expect, it } from "vitest";

import { vnDayOf } from "@/lib/format/date";

import { createMockOrderBook, foreignMockOrderId, seedMockOrders } from "./orders";

import type { MockOrder } from "./orders";

const CUSTOMER = "CUS-TEST";
const book = () => createMockOrderBook(CUSTOMER, seedMockOrders(CUSTOMER));
const dataOf = (result: { data: unknown }) => (result.data as { data: unknown }).data;
// The page body as the BE sends it; that it satisfies the FE zod schemas is checked from the
// feature side (features/order/__tests__/mock-contract.test.ts) — lib must not import features.
interface MockPage {
  items: Array<{
    orderId: string;
    placedAt: string;
    status: string;
    statusGroup: string;
    lineCount: number;
  }>;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}
const pageOf = (result: { data: unknown }) => dataOf(result) as MockPage;
const byStatus = (status: MockOrder["status"]) =>
  seedMockOrders(CUSTOMER).find((o) => o.customerId === CUSTOMER && o.status === status)!;

describe("mock order book mirrors the BE order rules", () => {
  it("seeds more than one page of orders covering every status", () => {
    const orders = seedMockOrders(CUSTOMER).filter((o) => o.customerId === CUSTOMER);
    expect(orders.length).toBeGreaterThan(20);
    // The 12 statuses of the cycle, and the WF-02 order awaiting its contract.
    expect(new Set(orders.map((o) => o.status)).size).toBe(13);
  });

  it("pages zero-based like PageResponse, newest change first", () => {
    const first = pageOf(book().page({ page: 0, size: 10 }));
    const visibleCount = seedMockOrders(CUSTOMER).filter(
      (o) =>
        o.customerId === CUSTOMER &&
        (o.status !== "DRAFT" || o.history.some((step) => step.status === "PENDING_CONTRACT")),
    ).length;
    expect(first).toMatchObject({ page: 0, size: 10, totalElements: visibleCount, totalPages: 3 });
    expect(first).toMatchObject({ hasNext: true, hasPrevious: false });
    // A row does not say when it was last changed: the order it stands for does.
    const changedAt = new Map(seedMockOrders(CUSTOMER).map((o) => [o.orderId, o.lastModifiedAt]));
    const stamps = first.items.map((o) => changedAt.get(o.orderId));
    expect(stamps).toEqual([...stamps].sort().reverse());

    const last = pageOf(book().page({ page: "2", size: "10" }));
    expect(last.items).toHaveLength(visibleCount - 20);
    expect(last).toMatchObject({ hasNext: false, hasPrevious: true });
  });

  it("filters by the repeated `status` param like BE myOrders, every status when it is left out", () => {
    const one = pageOf(book().page({ size: 200, status: "PENDING_PAYMENT" }));
    expect(one.totalElements).toBeGreaterThan(0);
    const some = pageOf(book().page({ size: 200, status: ["PENDING_PAYMENT", "ON_HOLD"] }));
    expect(some.totalElements).toBeGreaterThan(one.totalElements);
    const all = pageOf(book().page({ size: 200 }));
    expect(all.totalElements).toBeGreaterThan(some.totalElements);
    const statuses = new Set(some.items.map((o) => o.status));
    expect([...statuses].sort()).toEqual(["ON_HOLD", "PENDING_PAYMENT"]);
  });

  it("answers 400 UNSUPPORTED_PARAMETER for page < 0 or size < 1", () => {
    expect(book().page({ page: -1 }).status).toBe(400);
    expect(book().page({ size: 0 }).status).toBe(400);
    expect(book().page({ size: 201 }).status).toBe(400);
    expect(book().page({ size: 200 }).status).toBe(200);
  });

  it("never lists or reveals another customer's order (404 NOT_FOUND)", () => {
    const { items } = pageOf(book().page({ size: 200 }));
    expect(items.map((o) => o.orderId)).not.toContain(foreignMockOrderId());
    expect(book().get(foreignMockOrderId()).status).toBe(404);
    expect(book().cancel(foreignMockOrderId()).status).toBe(404);
  });

  it("cancels a CONFIRMED order at once: 200 CANCELLED, with the reason code on its timeline", () => {
    const b = book();
    const confirmed = byStatus("CONFIRMED");
    const result = b.cancel(confirmed.orderId, { reasonCode: "DUPLICATE_ORDER" });
    expect(result.status).toBe(200);
    expect(dataOf(result)).toMatchObject({ result: "CANCELLED", order: { status: "CANCELLED" } });
    expect(dataOf(result)).not.toHaveProperty("requestId");
    const detail = dataOf(b.get(confirmed.orderId)) as DetailBody;
    expect(detail.status).toBe("CANCELLED");
    expect(detail.timeline.at(-1)).toMatchObject({
      status: "CANCELLED",
      reasonCode: "DUPLICATE_ORDER",
    });
  });

  it.each(["IN_PRODUCTION", "READY_TO_FULFILL", "IN_FULFILMENT", "ON_HOLD"] as const)(
    "records a request for Sales from %s: 202 REQUESTED, the order itself unchanged",
    (status) => {
      const b = book();
      const order = byStatus(status);
      const result = b.cancel(order.orderId, { reasonCode: "CUSTOMER_REQUEST" });
      expect(result.status).toBe(202);
      expect(dataOf(result)).toMatchObject({ result: "REQUESTED", order: { status } });
      expect((dataOf(result) as { requestId: string }).requestId).toMatch(/^[0-9a-f-]{36}$/);
      expect((dataOf(b.get(order.orderId)) as DetailBody).status).toBe(status);
    },
  );

  it("refuses a second request while one is waiting (409 ORDER_CANCELLATION_REQUEST_PENDING)", () => {
    const b = book();
    const order = byStatus("IN_PRODUCTION");
    expect(b.cancel(order.orderId).status).toBe(202);
    const again = b.cancel(order.orderId);
    expect(again.status).toBe(409);
    expect(again.data).toMatchObject({ errorCode: "ORDER_CANCELLATION_REQUEST_PENDING" });
  });

  it.each(["SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "RETURNED"] as const)(
    "answers 409 ORDER_NOT_CANCELLABLE from %s: it is a return, not a cancellation (BR-031)",
    (status) => {
      const result = book().cancel(byStatus(status).orderId);
      expect(result.status).toBe(409);
      expect(result.data).toMatchObject({ errorCode: "ORDER_NOT_CANCELLABLE" });
    },
  );

  it("refuses a body the BE refuses: unknown code 400 MALFORMED_REQUEST, note too long or OTHER without a note 400 VALIDATION_FAILED", () => {
    const id = byStatus("CONFIRMED").orderId;
    expect(book().cancel(id, { reasonCode: "CHANGED_MIND" })).toMatchObject({
      status: 400,
      data: { errorCode: "MALFORMED_REQUEST" },
    });
    expect(book().cancel(id, { note: "x".repeat(1001) })).toMatchObject({
      status: 400,
      data: { errorCode: "VALIDATION_FAILED" },
    });
    expect(book().cancel(id, { reasonCode: "OTHER" })).toMatchObject({
      status: 400,
      data: { errorCode: "VALIDATION_FAILED" },
    });
  });

  it("gives every line a production block and omits fields that do not apply (NON_NULL)", () => {
    const b = book();
    const detail = dataOf(b.get(byStatus("IN_PRODUCTION").orderId)) as DetailBody;
    expect(detail.lines.every((line) => line.production)).toBe(true);
    const printed = detail.lines.find((line) => line.designSnapshotId);
    // The BE goes by the order's status alone: nothing is counted before the goods are in the warehouse.
    expect(printed?.production).toEqual({ state: "NOT_STARTED", goodQuantity: 0 });
    expect(detail).not.toHaveProperty("holdReasonPublic");
    const held = dataOf(b.get(byStatus("ON_HOLD").orderId)) as DetailBody;
    expect(held.holdReasonPublic).toBeDefined();
  });

  // CustomerOrdersService#production: NOT_REQUIRED is said of stock goods alone, a line made to a design is always printed.
  it("has every line that was made to a design printed", () => {
    const b = book();
    const unprinted = seedMockOrders(CUSTOMER).flatMap(({ orderId, orderNumber }) => {
      const detail = b.get(orderId);
      if (detail.status !== 200) return [];
      return (dataOf(detail) as DetailBody).lines
        .filter((line) => line.designName && line.production?.state === "NOT_REQUIRED")
        .map((line) => `${orderNumber}: ${line.designName}`);
    });
    expect(unprinted).toEqual([]);
  });
});

describe("the money the company owes on an order", () => {
  type Refund = {
    refundable: number;
    refunded: number;
    credited: number;
    remaining: number;
    payables: { payableId: string; sourceLabel: string; canChooseCredit: boolean }[];
    credits: { remaining: number }[];
    records: { amount: number }[];
  };
  const paidAndCancelled = seedMockOrders(CUSTOMER).find(
    (o) => o.customerId === CUSTOMER && o.status === "CANCELLED" && o.paidAmount > 0,
  )!;

  it("went back in full once the goods had come back", () => {
    const order = byStatus("RETURNED");
    const refund = dataOf(book().myOrderRefund(order.orderId)) as Refund;
    expect(refund).toMatchObject({ refundable: order.paidAmount, remaining: 0 });
    expect(refund.records.map(({ amount }) => amount)).toEqual([order.paidAmount]);
    expect(refund.payables[0]).toMatchObject({
      sourceLabel: "GOODS_RETURNED",
      canChooseCredit: false,
    });
  });

  it("waits for the customer's choice on an order cancelled after it was paid, and may be kept", () => {
    const mine = book();
    const before = dataOf(mine.myOrderRefund(paidAndCancelled.orderId)) as Refund;
    expect(before).toMatchObject({ remaining: paidAndCancelled.paidAmount, credited: 0 });
    const { payableId } = before.payables[0]!;
    const after = dataOf(
      mine.choosePayable(paidAndCancelled.orderId, payableId, { choice: "CREDIT", version: 0 }),
    ) as Refund;
    expect(after).toMatchObject({ remaining: 0, credited: paidAndCancelled.paidAmount });
    expect(after.credits[0]!.remaining).toBe(paidAndCancelled.paidAmount);
    expect(
      mine.choosePayable(paidAndCancelled.orderId, "another", { choice: "REFUND" }).status,
    ).toBe(404);
  });

  it("is none on an order that goes on", () => {
    const refund = dataOf(book().myOrderRefund(byStatus("SHIPPED").orderId)) as Refund;
    expect(refund).toMatchObject({ refundable: 0, remaining: 0, payables: [] });
  });
});

describe("the days of the trial orders", () => {
  const mine = seedMockOrders(CUSTOMER).filter((o) => o.customerId === CUSTOMER);
  const each = mine.map((order) => [order.orderNumber, order] as const);

  it.each(each)("%s goes forward from the day it was placed", (_, order) => {
    const days = order.history.map((step) => step.occurredAt);
    expect(days[0]).toBe(order.placedAt);
    expect(days).toEqual([...new Set(days)].sort());
  });

  // The BE cuts some days out of a UTC instant, the pages count in Vietnam: before 07:00 there the two differ.
  it.each(each)("%s falls on one day, in Vietnam as in UTC", (_, order) => {
    const moments = [
      ...order.history.map((step) => step.occurredAt),
      ...(order.shipments ?? []).flatMap((s) => [s.handedOverAt, s.outcomeAt ?? s.handedOverAt]),
    ];
    for (const moment of moments) expect(vnDayOf(new Date(moment))).toBe(moment.slice(0, 10));
    // Its number carries the day it was placed.
    expect(order.orderNumber).toContain(vnDayOf(new Date(order.placedAt)).replaceAll("-", ""));
  });
});

interface DetailBody {
  status: string;
  holdReasonPublic?: string;
  timeline: Array<{ status: string; reasonCode?: string }>;
  lines: Array<{ designSnapshotId?: string; designName?: string; production?: { state: string } }>;
}

describe("mock e-invoices (BE CustomerEInvoiceController.list)", () => {
  type Invoice = {
    id: string;
    orderId: string;
    status: string;
    type: string;
    shipmentCode: string;
    issueDate: string;
    replaces?: { id: string; code: string };
    replacedBy?: { id: string; code: string };
  };
  const invoices = (query: { orderId?: unknown } = {}) =>
    (dataOf(book().myEInvoices(query)) as { items: Invoice[] }).items;

  it("narrows to one order with orderId, and finds nothing for another customer's order", () => {
    const delivered = byStatus("DELIVERED");
    const mine = invoices({ orderId: delivered.orderId });
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((invoice) => invoice.orderId === delivered.orderId)).toBe(true);
    expect(invoices({ orderId: foreignMockOrderId() })).toEqual([]);
    expect(invoices().length).toBeGreaterThan(mine.length);
  });

  it("invoices each delivery of an order delivered in two, newest first", () => {
    const mine = invoices({ orderId: byStatus("DELIVERED").orderId });
    expect(mine.map((invoice) => invoice.shipmentCode.slice(-2))).toEqual(["S2", "S1"]);
  });

  it("names both ends of a replacement, and omits the links elsewhere (NON_NULL)", () => {
    const chain = invoices({ orderId: byStatus("COMPLETED").orderId });
    const replaced = chain.find((invoice) => invoice.status === "REPLACED")!;
    const replacement = chain.find((invoice) => invoice.type === "REPLACEMENT")!;
    expect(replaced.replacedBy?.id).toBe(replacement.id);
    expect(replacement.replaces?.id).toBe(replaced.id);
    expect(replacement.replaces?.code).toMatch(/^EINV-/);
    expect(replaced).not.toHaveProperty("replaces");
    expect(replacement).not.toHaveProperty("replacedBy");
    expect(invoices({ orderId: byStatus("DELIVERED").orderId })[0]).not.toHaveProperty("code");
  });
});
