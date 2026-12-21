/**
 * Mock routes for the BE orders a customer reaches: /orders/me,
 * /orders/me/{orderId} and /orders/{orderId}/cancellation, and the customer's
 * contract installments (GET /installments/me, /installments/me/orders/{orderId},
 * /installments/me/{installmentId}/transfer-instructions), and the customer's returns
 * (/orders/{orderId}/returns, /returns/me…, mock-fixtures/returns). Responses use the real ApiResponse
 * envelope; the mock adapter rejects error statuses so the client interceptor turns them into
 * ApiError. `GET /orders` (the back-office list) is not mocked here.
 */

import type { AxiosRequestConfig } from "axios";

import { mockContractCardPayload } from "./mock-contracts";
import { registerMockRoute } from "./mock-adapter";
import { registerDocumentMockRoutes } from "./mock-documents";
import { registerBankTransferMockRoutes } from "./mock-bank-transfers";
import { downloadableMockLink } from "./mock-file-link";
import { MOCK_CUSTOMER_ID } from "./mock-customer-addresses";
import { MOCK_DESIGN_IDS, MOCK_PROJECT_IDS } from "./mock-fixtures/design-seed";
import {
  createMockOrderBook,
  seedMockOrders,
  seededMockOrderId,
  seededMockOrderIndex,
  type MockOrderBook,
  type MockOrderDeps,
  type MockResult,
} from "./mock-fixtures/orders";
import {
  createMockReturnBook,
  seedMockReturns,
  type MockReturnBook,
} from "./mock-fixtures/returns";
import { mockOrderProgress } from "./mock-fixtures/order-progress";
import { onMockChatEvent, type MockChatEvent } from "./mock-fixtures/wf02";

const respond = (result: MockResult) => ({ status: result.status, data: result.data, headers: {} });

function pathParams(config: AxiosRequestConfig): Record<string, string> {
  return (
    (config as AxiosRequestConfig & { _mockParams?: Record<string, string> })._mockParams ?? {}
  );
}

function queryParams(config: AxiosRequestConfig): Record<string, unknown> {
  const raw: unknown = config.params;
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function bodyOf(config: AxiosRequestConfig): Record<string, unknown> | undefined {
  const raw: unknown = typeof config.data === "string" ? safeParse(config.data) : config.data;
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : undefined;
}

const safeParse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

let unsubscribe: (() => void) | undefined;

/** A supplementary quote accepted on the quote mock amends its order here (BE SupplementApplication). */
function amendOnSupplement(book: MockOrderBook) {
  return (event: MockChatEvent) => {
    if (event.type !== "SUPPLEMENT_APPLIED") return;
    book.applySupplement(event.orderId, {
      supplementQuoteId: event.supplementQuoteId,
      supplementNumber: event.quoteNumber,
      appliedAt: event.appliedAt,
      totalBefore: event.totalBefore,
      totalAfter: event.totalAfter,
      contractRevision: event.contractRevision,
    });
  };
}

export function registerOrderMockRoutes(
  deps: MockOrderDeps = {},
  book: MockOrderBook = createMockOrderBook(
    MOCK_CUSTOMER_ID,
    seedMockOrders(MOCK_CUSTOMER_ID),
    deps,
  ),
): void {
  unsubscribe?.();
  unsubscribe = onMockChatEvent(amendOnSupplement(book));
  registerMockRoute("GET", "/orders/credit-position/me", () => respond(book.creditPosition()));
  registerMockRoute("GET", "/orders/me", (config) =>
    respond(book.page(queryParams(config), (orderId) => mockContractCardPayload(orderId)?.status)),
  );
  registerMockRoute("GET", "/orders/me/:orderId", (config) =>
    respond(book.get(pathParams(config).orderId ?? "")),
  );
  // "Đặt lại" (HOP-DONG-API-B §B6): an order the customer sees, read as the quote request of the cups project with the
  // approved cup; one line is blocked for its design and one is plain goods. Another customer's order is a 404, as is a
  // DRAFT (the order book hides those).
  registerMockRoute("GET", "/orders/me/:orderId/reorder-draft", (config) => {
    const orderId = pathParams(config).orderId ?? "";
    const found = book.get(orderId);
    if (found.status !== 200) return respond(found);
    return respond({
      status: 200,
      data: {
        success: true,
        data: {
          orderId,
          deliveryAddressId: null,
          desiredBatchCount: 2,
          projects: [
            {
              projectId: MOCK_PROJECT_IDS.cups,
              projectName: "Bộ ly quán Nhà Mình",
              projectStatus: "ACTIVE",
              lines: [
                {
                  sku: "CUP-PAPER-12OZ-WHT",
                  designName: "Ly cà phê Nhà Mình 12oz",
                  designId: MOCK_DESIGN_IDS.approved,
                  designSnapshotId: MOCK_DESIGN_IDS.approvedSnapshot,
                  cartons: 14,
                  unitsPerCarton: 1000,
                  requestable: true,
                  blockedReason: null,
                  purchasability: "PURCHASABLE",
                },
                {
                  sku: "CUP-PAPER-8OZ-WHT",
                  designName: "Ly cà phê Sáng 8oz",
                  designId: MOCK_DESIGN_IDS.pending,
                  designSnapshotId: null,
                  cartons: 6,
                  unitsPerCarton: 1000,
                  requestable: false,
                  blockedReason: "DESIGN_NOT_APPROVED",
                  purchasability: "PURCHASABLE",
                },
              ],
            },
          ],
          withoutProject: [
            {
              sku: "LID-90-PP",
              designName: null,
              designId: null,
              designSnapshotId: null,
              cartons: 4,
              unitsPerCarton: 1000,
              requestable: false,
              blockedReason: "NO_DESIGN",
              purchasability: "PURCHASABLE",
            },
          ],
        },
        timestamp: new Date().toISOString(),
      },
    });
  });
  // BE CustomerShippingController: the mock books no vehicle, so an order of the customer has none
  // (the page then shows no tracking instead of a failed read on every shipped order).
  registerMockRoute("GET", "/fulfillment/orders/me/:orderId/vehicles", (config) => {
    const found = book.get(pathParams(config).orderId ?? "");
    return found.status === 200
      ? { status: 200, data: { success: true, data: [] }, headers: {} }
      : respond(found);
  });
  // BE OrderProgressController#mine: the order by delivery batch (mock-fixtures/order-progress.ts).
  registerMockRoute("GET", "/fulfillment/orders/me/:orderId/progress", (config) => {
    const found = book.get(pathParams(config).orderId ?? "");
    if (found.status !== 200) return respond(found);
    const order = (found.data as { data: Parameters<typeof mockOrderProgress>[0] }).data;
    return {
      status: 200,
      data: { success: true, data: mockOrderProgress(order) },
      headers: {},
    };
  });
  registerMockRoute("GET", "/einvoices/me", (config) =>
    respond(book.myEInvoices(queryParams(config))),
  );
  registerMockRoute("GET", "/einvoices/me/:id", (config) =>
    respond(book.myEInvoice(pathParams(config).id ?? "")),
  );
  registerMockRoute("GET", "/einvoices/me/:id/error-notices", (config) =>
    respond(book.myEInvoiceErrorNotices(pathParams(config).id ?? "")),
  );
  registerMockRoute("GET", "/einvoices/me/:id/files/:kind", (config) =>
    respond(
      downloadableMockLink(
        book.myEInvoiceFile(pathParams(config).id ?? "", pathParams(config).kind ?? "PDF"),
      ),
    ),
  );
  registerMockRoute("GET", "/refunds/me/orders/:orderId", (config) =>
    respond(book.myOrderRefund(pathParams(config).orderId ?? "")),
  );
  registerMockRoute("GET", "/installments/me", (config) =>
    respond(book.myInstallments(queryParams(config))),
  );
  registerMockRoute("GET", "/installments/me/orders/:orderId", (config) =>
    respond(book.orderInstallments(pathParams(config).orderId ?? "")),
  );
  registerMockRoute("GET", "/installments/me/:installmentId/transfer-instructions", (config) =>
    respond(book.installmentTransfer(pathParams(config).installmentId ?? "")),
  );
  // Before `/installments/me/:installmentId`: the first registered pattern that matches wins.
  registerDocumentMockRoutes();
  registerBankTransferMockRoutes(book);
  registerMockRoute("GET", "/installments/me/:installmentId", (config) =>
    respond(book.installment(pathParams(config).installmentId ?? "")),
  );
  // P7 (hợp đồng API P7 §C): mock không ghi kết quả giao nên không lập thẻ "Giao thiếu N thùng" — không bịa thẻ.
  registerMockRoute("GET", "/orders/me/:orderId/shortfall-cards", (config) => {
    const found = book.get(pathParams(config).orderId ?? "");
    return found.status === 200
      ? { status: 200, data: { success: true, data: [] }, headers: {} }
      : respond(found);
  });
  // P8 (hợp đồng API P8 §D1): mock không sinh số phải trả khách nên không có khoản trừ — không bịa khoản trừ.
  registerMockRoute("GET", "/customer-credits/me/summary", () => ({
    status: 200,
    data: { success: true, data: { currency: "VND", openCount: 0, remaining: 0 } },
    headers: {},
  }));
  registerMockRoute("GET", "/customer-credits/me", () => ({
    status: 200,
    data: {
      success: true,
      data: {
        items: [],
        page: 0,
        size: 200,
        totalElements: 0,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      },
    },
    headers: {},
  }));
  registerMockRoute("POST", "/orders/:orderId/cancellation", (config) =>
    respond(book.cancel(pathParams(config).orderId ?? "", bodyOf(config))),
  );
  registerReturnMockRoutes(defaultReturnBook(book));
}

function defaultReturnBook(book: MockOrderBook): MockReturnBook {
  const orderOf = (orderId: string) => book.ownOrder(orderId);
  const returns = createMockReturnBook(
    book.customerId,
    orderOf,
    seedMockReturns(book.customerId, orderOf, {
      awaiting: seededMockOrderId(seededMockOrderIndex("DELIVERED")),
      resolved: seededMockOrderId(seededMockOrderIndex("RETURNED")),
    }),
  );
  // The order detail's shipments say what a return may still claim, net of these returns.
  book.attachReturnClaims(returns.claimsOf);
  return returns;
}

export function registerReturnMockRoutes(returns: MockReturnBook): void {
  registerMockRoute("POST", "/orders/:orderId/returns", (config) =>
    respond(returns.open(pathParams(config).orderId ?? "", bodyOf(config))),
  );
  registerMockRoute("GET", "/returns/me", (config) => respond(returns.mine(queryParams(config))));
  registerMockRoute("GET", "/returns/me/:returnId", (config) =>
    respond(returns.one(pathParams(config).returnId ?? "")),
  );
  registerMockRoute("POST", "/returns/:returnId/evidence/uploads", (config) =>
    respond(returns.beginUpload(pathParams(config).returnId ?? "", bodyOf(config))),
  );
  registerMockRoute("PUT", "/__mock-storage/:uploadId", (config) =>
    respond(returns.receiveUpload(pathParams(config).uploadId ?? "")),
  );
  // One path, two bodies as on the BE: multipart `file`, or JSON `{uploadId}` of a signed upload.
  registerMockRoute("POST", "/returns/:returnId/evidence", (config) => {
    const returnId = pathParams(config).returnId ?? "";
    if (!(config.data instanceof FormData))
      return respond(returns.attachUpload(returnId, bodyOf(config)));
    const file = config.data.get("file");
    const name = file instanceof File ? file.name : undefined;
    return respond(returns.addEvidence(returnId, name));
  });
  registerMockRoute("GET", "/returns/:returnId/evidence/:evidenceId/download-url", (config) =>
    respond(
      returns.evidenceLink(pathParams(config).returnId ?? "", pathParams(config).evidenceId ?? ""),
    ),
  );
  registerMockRoute("POST", "/returns/:returnId/cancellation", (config) =>
    respond(returns.cancel(pathParams(config).returnId ?? "")),
  );
}
