import { describe, expect, it } from "vitest";

import { contractDtoSchema } from "../contract-schemas";
import {
  contractSigningActions,
  contractStanding,
  supplementBeforeSigning,
} from "../contract-signing-rules";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

const QUOTE = "QT-20260905-9001";
const SUPPLEMENT = {
  quoteId: "5a1e0000-0000-4000-8000-000000000009",
  quoteNumber: `${QUOTE}-BS1`,
  status: "SENT",
  visibleToCustomer: true,
};

const order = (over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({
    ...beOrder,
    status: "PENDING_CONTRACT",
    statusGroup: "AWAITING_CONTRACT",
    sourceQuoteNumber: QUOTE,
    ...over,
  });

/** The same order once both sides have signed. */
const underWay = (over: Record<string, unknown> = {}) =>
  order({ status: "CONFIRMED", statusGroup: "CONFIRMED", ...over });

const contract = (over: Record<string, unknown> = {}) =>
  contractDtoSchema.parse({
    id: "c0a70000-0000-4000-8000-000000000001",
    contractNumber: "HD-20260910-900001-1",
    orderId,
    orderNumber: beOrder.orderNumber,
    status: "SENT",
    totals: { netAmount: 100, taxAmount: 8, totalAmount: 108 },
    version: 1,
    canSign: true,
    canRequestChanges: true,
    ...over,
  });

const ANSWER_FIRST = {
  says: "Quý khách trả lời báo giá bổ sung trước, sau đó ký hợp đồng.",
};

describe("a supplementary quote to answer before signing (flow audit §6.4)", () => {
  it("is found whichever of the order and its contract names it", () => {
    const number = { quoteNumber: SUPPLEMENT.quoteNumber };
    expect(supplementBeforeSigning(order({ openSupplement: SUPPLEMENT }), null)).toMatchObject(
      number,
    );
    expect(
      supplementBeforeSigning(order(), contract({ openSupplement: SUPPLEMENT })),
    ).toMatchObject(number);
    // The contract is out to be signed while the order was read before that.
    expect(
      supplementBeforeSigning(underWay({ openSupplement: SUPPLEMENT }), contract()),
    ).toMatchObject(number);
  });

  it("is not asked for while the customer cannot open it", () => {
    const hidden = { ...SUPPLEMENT, visibleToCustomer: false };
    expect(supplementBeforeSigning(order({ openSupplement: hidden }), contract())).toBeNull();
    expect(supplementBeforeSigning(order(), contract({ openSupplement: hidden }))).toBeNull();
  });

  it("holds nothing back once the contract is signed", () => {
    expect(
      supplementBeforeSigning(
        underWay({ openSupplement: SUPPLEMENT }),
        contract({ status: "SIGNED" }),
      ),
    ).toBeNull();
  });
});

describe("where the contract stands", () => {
  it("asks for the supplementary quote first, whatever else the contract waits for", () => {
    expect(
      contractStanding(
        order({ openSupplement: SUPPLEMENT }),
        contract({ mergeAskPending: true, supplementInPreparation: true }),
      ),
    ).toEqual(ANSWER_FIRST);
  });

  it("names what the contract waits for on our side (BE audit 2026-12-04)", () => {
    expect(contractStanding(order(), contract({ mergeAskPending: true }))).toEqual({
      says: `Đang chờ yêu cầu gộp vào ${QUOTE}`,
    });
    expect(
      contractStanding(order({ sourceQuoteNumber: null }), contract({ mergeAskPending: true })),
    ).toEqual({ says: "Đang chờ yêu cầu gộp" });
    expect(contractStanding(order(), contract({ supplementInPreparation: true }))).toEqual({
      says: "Đơn đang được điều chỉnh",
    });
  });

  it("says that only the company's signature is missing, in place of 'waiting to be signed'", () => {
    expect(contractStanding(order(), contract({ status: "CUSTOMER_SIGNED" }))).toEqual({
      state: "Chờ công ty ký hợp đồng",
      says: "Quý khách đã ký. Hợp đồng có hiệu lực khi công ty hoàn tất ký.",
    });
  });

  it("leaves the word to the order's own state when it has nothing to add", () => {
    // To be signed, with nothing in the way.
    expect(contractStanding(order(), contract())).toBeNull();
    // No contract yet, or not read yet.
    expect(contractStanding(order(), null)).toBeNull();
    expect(contractStanding(order(), undefined)).toBeNull();
    // The order has moved on while an older copy of its contract is still on the page.
    expect(contractStanding(underWay(), contract({ status: "CUSTOMER_SIGNED" }))).toBeNull();
    expect(contractStanding(underWay(), contract({ status: "SIGNED" }))).toBeNull();
  });
});

describe("signing", () => {
  it("is not offered while a supplementary quote is open or the contract is being redrawn", () => {
    expect(contractSigningActions(contract(), true).sign).toBe(true);
    const inTheWay = [
      { openSupplement: SUPPLEMENT },
      {
        revisingFor: {
          supplementQuoteId: SUPPLEMENT.quoteId,
          supplementNumber: SUPPLEMENT.quoteNumber,
          revision: 2,
          appliedAt: "2026-09-12T03:00:00Z",
        },
      },
    ];
    for (const over of inTheWay) {
      expect(contractSigningActions(contract(over), true).sign).toBe(false);
    }
  });
});
