import type { CustomerTransfer } from "@/lib/installments";

import { registerMockRoute } from "./mock-adapter";
import type { mockInstallmentsOf } from "./mock-fixtures/installments";
import type { MockOrderBook } from "./mock-fixtures/orders";

type MockInstallment = NonNullable<ReturnType<typeof mockInstallmentsOf>>[number];

/**
 * The transfers behind the money on this customer's installments, one for each that has any: on the day and under the
 * reference its receipt bears (`installment` in orders.ts), so the two never tell a different story. No unmatched feed.
 */
export function mockCustomerTransfers(book: MockOrderBook): CustomerTransfer[] {
  const { items } = (
    book.myInstallments({ size: 200 }).data as { data: { items: MockInstallment[] } }
  ).data;
  return items
    .filter(({ paidAmount }) => paidAmount > 0)
    .map((installment, index) => {
      const { seq, name, contractNumber, orderId, orderNumber, paidAt, reachedAt } = installment;
      const transactionAt = paidAt ?? reachedAt ?? new Date().toISOString();
      return {
        id: `ba000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        transactionAt,
        amount: installment.paidAmount,
        // What the transfer slip asks for, letter by letter.
        content: `${contractNumber} DOT${seq}`,
        bankReference: `FT${contractNumber.replace(/\D/g, "").slice(-8)}${seq}`,
        status: "RECORDED",
        installmentSeq: seq,
        installmentName: name,
        contractNumber,
        orderNumber,
        receiptNumber: `PT-${transactionAt.slice(0, 7).replace("-", "")}-${String(index + 1).padStart(4, "0")}`,
        matchedInstallments: [
          {
            installmentId: installment.installmentId,
            installmentSeq: seq,
            installmentName: name,
            contractNumber,
            orderId,
            orderNumber,
            customerId: book.customerId,
          },
        ],
      } satisfies CustomerTransfer;
    });
}

/** Registered before /installments/me/:installmentId, as the adapter matches in registration order. */
export function registerBankTransferMockRoutes(book: MockOrderBook) {
  registerMockRoute("GET", "/installments/me/bank-transactions", (config) => {
    const params = config.params ?? {};
    const page = Math.max(0, Number(params.page) || 0);
    const size = Math.min(200, Math.max(1, Number(params.size) || 20));
    const rows = mockCustomerTransfers(book)
      .filter((row) =>
        row.matchedInstallments.some(
          (match) =>
            (!params.orderId || match.orderId === params.orderId) &&
            (!params.installmentId || match.installmentId === params.installmentId),
        ),
      )
      .sort((a, b) => b.transactionAt.localeCompare(a.transactionAt));
    return {
      status: 200,
      headers: {},
      data: {
        success: true,
        data: {
          items: rows.slice(page * size, (page + 1) * size),
          page,
          size,
          totalElements: rows.length,
          totalPages: Math.ceil(rows.length / size),
          hasPrevious: page > 0,
          hasNext: (page + 1) * size < rows.length,
        },
      },
    };
  });
}
