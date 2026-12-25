/**
 * Seed ids and stand-in card payloads of the chat mock (plan Phụ lục B §B.7). The QUOTE and CONTRACT
 * cards are read from the quote and contract mocks when those answer; until they do (or for a
 * document they do not know), the local payloads below keep the demo story whole, with DS-02a's numbers:
 * 60 cartons × 1.000 × 1.150 đ + plate fee 1.500.000 + VAT 8% = 76.140.000 đ.
 *
 * Mock layer only.
 */

import { mockSentContract } from "./contracts";
import { MOCK_GREEN_CUP } from "./deal-goods";
import { seedMockOrders } from "./orders";
import { MOCK_CONTRACT_ORDER_IDS, MOCK_QUOTE_IDS } from "./wf02";

const DAY = 86_400_000;
const isoDate = (at: Date) => at.toISOString().slice(0, 10);

export const MOCK_CHAT_IDS = {
  /** "Báo giá ly logo xanh": the request, quote and contract cards and one internal note. */
  quoteThread: "c4a70000-0000-4000-8000-000000000001",
  /** Resolved, inside its reopen window, with an open CSAT survey. */
  resolvedThread: "c4a70000-0000-4000-8000-000000000002",
  /** Closed for good: writing again starts a new conversation (C9). */
  closedThread: "c4a70000-0000-4000-8000-000000000003",
  /** The deposit of the signed order: its PAYMENT_INFO card (UX round 3 K16: not in the quote thread). */
  paymentThread: "c4a70000-0000-4000-8000-000000000007",
  /** Another customer's: answers 404 to this customer. */
  foreignThread: "c4a70000-0000-4000-8000-000000000009",
} as const;

/** The approved design of the demo customer the quote request card is about. */
export const MOCK_CHAT_DESIGN_ID = "de510000-0000-4000-8000-000000000001";
/** A document of another customer: every context check refuses it (16 BR-02). */
export const MOCK_FOREIGN_CONTEXT_ID = "f0e10000-0000-4000-8000-000000000099";
export const MOCK_OTHER_CUSTOMER_ID = "c0ffee00-0000-4000-8000-000000000099";

/** The customer's salesperson: the one the account names too (`sales-owner.ts`, UX round 3 K11). */
export const MOCK_AGENT = {
  id: "5a1e5000-0000-4000-8000-000000000001",
  name: "Trần Minh Khoa",
};
/** Who is signed in while the trial data is on (`mock-auth.ts`), and signs its contracts. */
export const MOCK_CUSTOMER_NAME = "Nguyễn Hoài Nam";

/** The quote mock's price tiers for the demo SKU (plan §0.2): 20 / 50 / 100 cartons. */
const UNITS_PER_CARTON = 1000;
const PLATE_FEE = 1_500_000;
const VAT = 0.08;
const tierPrice = (cartons: number) => (cartons >= 100 ? 1050 : cartons >= 50 ? 1150 : 1250);

export const MOCK_QUOTE_LINE_ID = "5a1e1100-0000-4000-8000-000000000001";
/** The number the quote mock gives `MOCK_QUOTE_IDS.converted` (mock-fixtures/quotes.ts). */
const QUOTE_NUMBER = "QT-20260905-9001";

function quoteTotals(cartons: number) {
  const lineTotal = cartons * UNITS_PER_CARTON * tierPrice(cartons);
  const subtotal = lineTotal + PLATE_FEE;
  return { lineTotal, total: Math.round(subtotal * (1 + VAT)) };
}

/** B.7.3 QUOTE payload of the demo quote while it still waits for its answer, as the quote module would post it. */
export function localQuotePayload(now: Date): Record<string, unknown> {
  const cartons = 60;
  const { lineTotal, total } = quoteTotals(cartons);
  return {
    id: MOCK_QUOTE_IDS.converted,
    quoteId: MOCK_QUOTE_IDS.converted,
    number: QUOTE_NUMBER,
    status: "SENT",
    revision: 1,
    validUntil: new Date(now.getTime() + 14 * DAY).toISOString(),
    requestedDeliveryDate: isoDate(new Date(now.getTime() + 21 * DAY)),
    lines: [
      {
        id: MOCK_QUOTE_LINE_ID,
        lineNo: 1,
        sku: MOCK_GREEN_CUP.sku,
        // BE QuoteCards.Line: the design's name leads; the product and variant come along.
        name: MOCK_GREEN_CUP.designName,
        designName: MOCK_GREEN_CUP.designName,
        productName: MOCK_GREEN_CUP.productName,
        variantName: null,
        cartons,
        unitsPerCarton: UNITS_PER_CARTON,
        units: cartons * UNITS_PER_CARTON,
        unitPrice: tierPrice(cartons),
        lineTotal,
      },
    ],
    proposedTotal: total,
    sentAt: new Date(now.getTime() - DAY).toISOString(),
    version: 3,
    currency: "VND",
  };
}

type Lines = Array<Record<string, unknown> & { id: string; lineNo: number; sku: string }>;

/** What the quote module would answer to a card action on the local quote (A.1 rules). */
export function localQuoteAction(
  payload: Record<string, unknown>,
  action: "ACCEPT" | "REQUEST_CHANGES",
  body: { version: number; cartons?: Record<string, unknown> },
  now: Date,
):
  | { ok: true; payload: Record<string, unknown> }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      details?: Record<string, unknown>;
    } {
  if (payload.status !== "SENT") {
    return {
      ok: false,
      status: 409,
      code: "INVALID_QUOTE_TRANSITION",
      message: "Báo giá không còn chờ Quý khách trả lời.",
    };
  }
  if (typeof payload.validUntil === "string" && new Date(payload.validUntil) <= now) {
    return {
      ok: false,
      status: 409,
      code: "QUOTE_EXPIRED",
      message: "Báo giá đã hết hiệu lực. Quý khách nhắn cho chúng tôi để có báo giá mới.",
    };
  }
  if (body.version !== payload.version) {
    return {
      ok: false,
      status: 409,
      code: "OPTIMISTIC_LOCK",
      message: "Báo giá vừa được cập nhật, vui lòng xem lại bản mới nhất.",
    };
  }
  const version = Number(payload.version) + 1;
  if (action === "REQUEST_CHANGES") {
    return { ok: true, payload: { ...payload, status: "CHANGES_REQUESTED", version } };
  }
  const lines = (payload.lines as Lines).map((line) => ({ ...line }));
  let accepted = 0;
  for (const line of lines) {
    const asked = body.cartons?.[line.id] ?? line.cartons;
    if (typeof asked !== "number" || !Number.isInteger(asked) || asked < 1) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_FAILED",
        message: `Dòng ${line.lineNo}: số thùng phải là số nguyên từ 1.`,
      };
    }
    // VC-16: Sales alone decide the quantities; a line is accepted only at its proposed cartons.
    if (asked !== line.cartons) {
      return {
        ok: false,
        status: 409,
        code: "QUOTE_ACCEPTANCE_CARTONS_FIXED",
        message:
          "Quý khách chấp nhận đúng số thùng trong báo giá, hoặc yêu cầu chúng tôi sửa báo giá.",
      };
    }
    const { total } = quoteTotals(asked);
    line.acceptedCartons = asked;
    accepted = total;
  }
  return {
    ok: true,
    payload: { ...payload, lines, status: "ACCEPTED", acceptedTotal: accepted, version },
  };
}

/** B.7.4 CONTRACT payload of the contract waiting to be signed, with the totals and the plan its order's page has. */
export function localContractPayload(now: Date): Record<string, unknown> {
  const order = seedMockOrders("").find((one) => one.orderId === MOCK_CONTRACT_ORDER_IDS.sent);
  if (!order) throw new Error("The order mock seeds no order with a contract to sign");
  const { contractNumber, freeSampleRounds, paymentPlan, sentAt } = mockSentContract(order, now);
  return {
    id: "c0e70000-0000-4000-8000-000000000001",
    contractId: "c0e70000-0000-4000-8000-000000000001",
    number: contractNumber,
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    status: "SENT",
    totalAmount: order.totalAmount,
    currency: order.currency,
    freeSampleRounds,
    paymentPlan,
    sentAt,
    version: 2,
    documentPath: `/api/v1/orders/me/${order.orderId}/contract/document`,
  };
}

/** B.7.1 QUOTE_REQUEST, design scope: the quote was already drawn up from it (ACTED). */
export const localDesignRequestPayload = (requestedAt: string): Record<string, unknown> => ({
  scope: "DESIGN",
  requestId: "d5e00000-0000-4000-8000-000000000001",
  designId: MOCK_CHAT_DESIGN_ID,
  designName: MOCK_GREEN_CUP.designName,
  designStatus: "APPROVED",
  sku: "CUP-KRAFT-12OZ",
  customerSku: MOCK_GREEN_CUP.sku,
  returnReason: null,
  cartons: 60,
  desiredDeliveryDate: isoDate(new Date(Date.parse(requestedAt) + 21 * DAY)),
  requestStatus: "CLOSED",
  requestedAt,
  quoteId: MOCK_QUOTE_IDS.converted,
  quoteNumber: QUOTE_NUMBER,
});
