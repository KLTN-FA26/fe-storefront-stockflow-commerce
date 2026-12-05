import { describe, expect, it } from "vitest";

import { seedMockCustomerNotifications } from "./notifications";
import { MOCK_SAMPLE_ROUND_IDS } from "./print-samples-seed";
import { mockInstallmentsOf, mockPaymentProgress } from "./installments";
import { seedMockOrders } from "./orders";

describe("mock bell notices", () => {
  it("links the payment reminder to an unpaid installment with money under review in the same book", () => {
    const notice = seedMockCustomerNotifications().find((n) => n.category === "PAYMENT_REMINDER")!;
    const orders = seedMockOrders("customer");
    const installment = orders
      .flatMap((order) => mockInstallmentsOf(order) ?? [])
      .find((row) => row.installmentId === notice.sourceId)!;
    expect(installment).toBeDefined();
    expect(installment.outstanding).toBeGreaterThan(0);
    expect(installment.receivedUnderReview).toBeGreaterThan(0);
    expect(installment.status).not.toBe("PAID");
    expect(notice.sourceType).toBe("INSTALLMENT");
    expect(notice.link).toBe(`/account/payments?installment=${installment.installmentId}`);
    const order = orders.find((order) => order.orderId === installment.orderId)!;
    expect(mockPaymentProgress(order)).toMatchObject({
      installmentsPaid: 0,
      installmentsTotal: 1,
      nextDueDate: installment.dueDate,
      nextDueAmount: installment.outstanding,
    });
  });

  it("links a print sample to its round as BE does (SampleRoundNotificationListener)", () => {
    const notice = seedMockCustomerNotifications().find((n) => n.category === "PRINT_SAMPLE");
    expect(notice).toMatchObject({
      link: `/my-designs/print-samples?round=${MOCK_SAMPLE_ROUND_IDS.waiting}`,
      sourceType: "PRINT_SAMPLE_ROUND",
      sourceId: MOCK_SAMPLE_ROUND_IDS.waiting,
    });
  });
});
