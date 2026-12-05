import type { CustomerTransfer } from "@/lib/installments";

import { registerMockRoute } from "./mock-adapter";
import { mockInstallmentsOf } from "./mock-fixtures/installments";
import { seededMockOrderId, type MockOrderBook } from "./mock-fixtures/orders";

/** A few matched transfers of this mock customer's signed contracts; no unmatched bank feed. */
export function mockCustomerTransfers(book: MockOrderBook): CustomerTransfer[] {
  return [0, 1, 2].flatMap((index) => {
    const order = book.ownOrder(seededMockOrderId(index));
    // A transfer is money that came in: only an installment with something paid has one.
    const installment =
      order && mockInstallmentsOf(order)?.find((candidate) => candidate.paidAmount > 0);
    if (!order || !installment) return [];
    return [
      {
        id: `ba000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        transactionAt: new Date(Date.UTC(2026, 11, 3 - index, 3, 15)).toISOString(),
        amount: installment.paidAmount,
        content: `${installment.contractNumber} DOT ${installment.seq}`,
        bankReference: `FT26337${1000 + index}`,
        status: "RECORDED",
        installmentSeq: installment.seq,
        installmentName: installment.name,
        contractNumber: installment.contractNumber,
        orderNumber: installment.orderNumber,
        receiptNumber: `PT-202612-${index}`,
        matchedInstallments: [
          {
            installmentId: installment.installmentId,
            installmentSeq: installment.seq,
            installmentName: installment.name,
            contractNumber: installment.contractNumber,
            orderId: order.orderId,
            orderNumber: order.orderNumber,
            customerId: book.customerId,
          },
        ],
      } satisfies CustomerTransfer,
    ];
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
