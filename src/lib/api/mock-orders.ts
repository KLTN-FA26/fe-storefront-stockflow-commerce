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
import { MOCK_PROJECT_IDS } from "./mock-fixtures/design-seed";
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
import { MOCK_FRESH_ORDER_ID } from "./mock-fixtures/order-fresh";
import { mockOrderProgress } from "./mock-fixtures/order-progress";
import {
  MOCK_ROUGH_ORDER_ID,
  roughProgress,
  roughShortfallCards,
  roughVehicles,
} from "./mock-fixtures/order-rough";
import { onMockChatEvent, type MockChatEvent } from "./mock-fixtures/wf02";

/** The part of an order's detail its progress is worked out from. */
type ProgressOf = Omit<Parameters<typeof mockOrderProgress>[0], "history"> & {
  timeline: { status: string; occurredAt: string }[];
};

/** A line of an order as `book.get` answers it: what "Đặt lại" reads of it. */
interface OrderedLine {
  sku: string;
  designName?: string;
  cartons?: number;
  unitsPerCarton?: number;
}

/** The designs the old orders were printed from (the closed project of design-seed-projects.ts), by their goods. */
const REORDER_DESIGNS = [
  ["CUP-PET", "7d51f000-0000-4000-8000-000000000602"],
  ["CUP-KR", "7d51f000-0000-4000-8000-000000000603"],
  ["LY-GIAY-DEMO-12OZ", "7d51f000-0000-4000-8000-000000000603"],
  ["LY-GIAY-DEMO-16OZ", "7d51f000-0000-4000-8000-000000000601"],
  ["BAG-", "7d51f000-0000-4000-8000-000000000604"],
  ["TUI-", "7d51f000-0000-4000-8000-000000000604"],
  ["CUP-", "7d51f000-0000-4000-8000-000000000601"],
] as const;

/** An old order's goods as lines of a request: each design once, so a second paper cup is one not approved yet. */
function reorderLines(lines: readonly OrderedLine[]) {
  const taken = new Set<string>();
  return lines.map(({ sku, designName, cartons, unitsPerCarton }) => {
    const designId =
      REORDER_DESIGNS.find(([start, id]) => sku.startsWith(start) && !taken.has(id))?.[1] ?? null;
    if (designId) taken.add(designId);
    return {
      sku,
      designName: designName ?? null,
      designId,
      designSnapshotId: null,
      cartons: cartons ?? 0,
      unitsPerCarton: unitsPerCarton ?? null,
      requestable: designId !== null,
      blockedReason: designId ? null : "DESIGN_NOT_APPROVED",
      purchasability: "PURCHASABLE",
    };
  });
}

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
  // "Đặt lại" (HOP-DONG-API-B §B6): the goods of an order the customer sees, read as a quote request of the project
  // they were designed in. Another customer's order is a 404, as is a DRAFT (the order book hides those).
  registerMockRoute("GET", "/orders/me/:orderId/reorder-draft", (config) => {
    const orderId = pathParams(config).orderId ?? "";
    const found = book.get(orderId);
    if (found.status !== 200) return respond(found);
    const { lines } = (found.data as { data: { lines: OrderedLine[] } }).data;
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
              projectId: MOCK_PROJECT_IDS.closed,
              projectName: "Ly và túi mang đi",
              // Closed, and still asked for: a closed project takes designs already approved.
              projectStatus: "ARCHIVED",
              lines: reorderLines(lines),
            },
          ],
          withoutProject: [],
        },
        timestamp: new Date().toISOString(),
      },
    });
  });
  // BE CustomerShippingController: the mock books no vehicle, so an order of the customer has none, but for the one
  // whose delivery is told in full (mock-fixtures/order-rough.ts). The page of the others shows no tracking.
  registerMockRoute("GET", "/fulfillment/orders/me/:orderId/vehicles", (config) => {
    const orderId = pathParams(config).orderId ?? "";
    const found = book.get(orderId);
    return found.status === 200
      ? {
          status: 200,
          data: { success: true, data: orderId === MOCK_ROUGH_ORDER_ID ? roughVehicles : [] },
          headers: {},
        }
      : respond(found);
  });
  // BE OrderProgressController#mine: the order by delivery batch (mock-fixtures/order-progress.ts).
  registerMockRoute("GET", "/fulfillment/orders/me/:orderId/progress", (config) => {
    const found = book.get(pathParams(config).orderId ?? "");
    if (found.status !== 200) return respond(found);
    const order = (found.data as { data: ProgressOf }).data;
    const progress =
      order.orderId === MOCK_ROUGH_ORDER_ID
        ? roughProgress
        : mockOrderProgress({ ...order, history: order.timeline });
    return { status: 200, data: { success: true, data: progress }, headers: {} };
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
  registerMockRoute("POST", "/orders/me/:orderId/payables/:payableId/choice", (config) => {
    const { orderId = "", payableId = "" } = pathParams(config);
    return respond(book.choosePayable(orderId, payableId, bodyOf(config)));
  });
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
  // P7 (hợp đồng API P7 §C): the mock records no result of a delivery, so only the order whose delivery is told in full
  // (mock-fixtures/order-rough.ts) has a "Giao thiếu N thùng" card.
  registerMockRoute("GET", "/orders/me/:orderId/shortfall-cards", (config) => {
    const orderId = pathParams(config).orderId ?? "";
    const found = book.get(orderId);
    return found.status === 200
      ? {
          status: 200,
          data: { success: true, data: orderId === MOCK_ROUGH_ORDER_ID ? roughShortfallCards : [] },
          headers: {},
        }
      : respond(found);
  });
  registerMockRoute("GET", "/customer-credits/me/summary", () => respond(book.myCreditTotals()));
  registerMockRoute("GET", "/customer-credits/me", () => respond(book.myCredits()));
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
      awaiting: MOCK_FRESH_ORDER_ID,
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
    respond(
      returns.receiveUpload(
        pathParams(config).uploadId ?? "",
        config.data instanceof Blob ? URL.createObjectURL?.(config.data) : undefined,
      ),
    ),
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
