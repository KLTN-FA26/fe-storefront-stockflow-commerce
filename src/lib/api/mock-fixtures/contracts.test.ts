import { describe, expect, it } from "vitest";

import { createDefaultMockContractBook } from "../mock-contracts";
import { MOCK_CUSTOMER_ID } from "../mock-customer-addresses";

import { mockInstallmentsOf } from "./installments";
import { seedMockOrders } from "./orders";

import type { MockContract } from "./contracts";
import type { MockOrder } from "./orders";

const NOW = new Date("2026-12-25T03:00:00Z");
/** The book the trial pages read. */
const contracts = new Map(
  createDefaultMockContractBook(NOW)
    .list()
    .map((contract) => [contract.orderId, contract]),
);
const orders = seedMockOrders(MOCK_CUSTOMER_ID, undefined, NOW).filter(
  (order) => order.customerId === MOCK_CUSTOMER_ID,
);
const named = (list: readonly MockOrder[]) =>
  list.map((order) => [order.orderNumber, order] as const);
const sum = (amounts: readonly number[]) => amounts.reduce((total, amount) => total + amount, 0);

/** What the order comes to beside its goods: the plate fee and the like, their tax in. */
const feesOf = (order: MockOrder) =>
  sum((order.fees ?? []).map((fee) => fee.amount + fee.taxAmount));
/** The whole of the order's goods, in batches, paid by the parts of the plan. */
function expectToCover(contract: MockContract, order: MockOrder) {
  expect(contract.totals.totalAmount).toBe(order.totalAmount);
  expect(contract.totals.netAmount + contract.totals.taxAmount).toBe(order.totalAmount);
  expect(sum(contract.paymentPlan.map((part) => part.amount))).toBe(order.totalAmount);
  expect(sum(contract.deliverySchedule.map((batch) => batch.value ?? 0)) + feesOf(order)).toBe(
    order.totalAmount,
  );
  const delivered = contract.deliverySchedule.flatMap((batch) => batch.lines);
  for (const line of order.lines) {
    const ofLine = delivered.filter((part) => part.orderLineId === line.lineId);
    expect(sum(ofLine.map((part) => part.units))).toBe(line.quantity);
  }
}

describe.each(named(orders.filter((order) => mockInstallmentsOf(order, NOW))))(
  "order %s, which is paid in installments",
  (_, order) => {
    const contract = contracts.get(order.orderId)!;
    const installments = mockInstallmentsOf(order, NOW)!;

    it("has the signed contract they come from, over the same total", () => {
      expect(["SIGNED", "COMPLETED"]).toContain(contract.status);
      expect(contract.customerSignature).toBeDefined();
      expect(contract.companySignature).toBeDefined();
      expectToCover(contract, order);
      expect(installments.map((part) => part.contractNumber)).toEqual(
        installments.map(() => contract.contractNumber),
      );
      expect(contract.paymentPlan.map(({ seq, amount }) => ({ seq, amount }))).toEqual(
        installments.map(({ seq, amount }) => ({ seq, amount })),
      );
    });

    it("asks for nothing before it was signed, and was paid no earlier than it was asked for", () => {
      for (const part of installments) {
        for (const moment of [part.reachedAt, part.paidAt]) {
          if (moment) {
            expect(Date.parse(moment)).toBeGreaterThanOrEqual(Date.parse(contract.signedAt!));
          }
        }
        if (part.dueDate) expect(part.dueDate >= part.reachedAt!.slice(0, 10)).toBe(true);
      }
    });
  },
);

describe.each(named(orders.filter((order) => order.status === "PENDING_CONTRACT")))(
  "order %s, whose contract waits to be signed",
  (_, order) => {
    it("has it sent, over its own total, and nothing to pay yet", () => {
      const contract = contracts.get(order.orderId)!;
      expect(contract.status).toBe("SENT");
      expectToCover(contract, order);
      expect(mockInstallmentsOf(order, NOW)).toBeUndefined();
    });
  },
);
