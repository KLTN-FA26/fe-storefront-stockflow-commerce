import { describe, expect, it } from "vitest";

import { mockInstallmentsOf, mockPaymentProgress } from "./installments";
import { seedMockOrders } from "./orders";

import type { MockOrderStatus } from "./orders";

describe("mock payment progress", () => {
  const depositOrder = (status: MockOrderStatus) =>
    seedMockOrders("customer").find(
      (order) => order.status === status && order.paymentTerm === "DEPOSIT",
    )!;

  it("asks for the installment before delivery once the goods are ready to leave, without a day (as BE does)", () => {
    const order = depositOrder("READY_TO_FULFILL");
    const before = mockInstallmentsOf(order)?.[1];
    expect(before).toMatchObject({ milestone: "BEFORE_DELIVERY", status: "DUE" });
    expect(mockPaymentProgress(order)).toEqual({
      installmentsPaid: 1,
      installmentsTotal: 2,
      nextDueDate: null,
      nextDueAmount: before?.outstanding,
    });
  });

  it("asks for nothing while they are not", () => {
    expect(mockPaymentProgress(depositOrder("CONFIRMED"))).toEqual({
      installmentsPaid: 1,
      installmentsTotal: 2,
      nextDueDate: null,
      nextDueAmount: null,
    });
  });
});
