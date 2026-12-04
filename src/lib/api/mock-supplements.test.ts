import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getMyOrderContract } from "@/features/order/contract-api";
import { getOrder, getMyOrders } from "@/features/order/api";
import { acceptQuote, getQuote } from "@/features/quote/api";
import { signIn, signOut } from "@/test/render";

import { activateMockAdapter } from "./mock-adapter";
import {
  MOCK_AMENDED_ORDER,
  MOCK_SUPPLEMENT_IDS,
  MOCK_SUPPLEMENTED_ORDER,
} from "./mock-fixtures/quote-supplements";
import { MOCK_QUOTE_IDS } from "./mock-fixtures/wf02";

activateMockAdapter();

beforeEach(() => {
  signIn();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  signOut();
  vi.restoreAllMocks();
});

// UX round 3 "chưa kiểm được trong mock": supplementary quotes, the contract they block, an amended order.
describe("mock supplementary quotes through the feature parsers", () => {
  it("seeds an order amended by an accepted supplement, its contract being redrawn", async () => {
    const order = await getOrder(MOCK_AMENDED_ORDER.orderId);
    expect(order.amendments?.map((a) => a.supplementNumber)).toEqual([
      MOCK_AMENDED_ORDER.supplementNumber,
    ]);
    const contract = await getMyOrderContract(MOCK_AMENDED_ORDER.orderId);
    expect(contract?.status).toBe("CHANGES_REQUESTED");
    expect(contract?.revisingFor?.supplementNumber).toBe(MOCK_AMENDED_ORDER.supplementNumber);
  });

  it("names the line by its design, the SKU code kept beside it", async () => {
    const quote = await getQuote(MOCK_QUOTE_IDS.sent);
    expect(quote.lines[0]?.designName).toBe("Ly giấy 16oz đỏ in logo");
    expect(quote.lines[0]?.sku).toBe("LY-GIAY-DEMO-16OZ-DO");
  });

  it("blocks the contract while the supplement is open, then reopens it once accepted", async () => {
    const before = await getMyOrderContract(MOCK_SUPPLEMENTED_ORDER.orderId);
    expect(before?.status).toBe("SENT");
    expect(before?.openSupplement?.quoteNumber).toBe("QT-20260905-9001-BS1");
    expect((await getOrder(MOCK_SUPPLEMENTED_ORDER.orderId)).openSupplement?.quoteId).toBe(
      MOCK_SUPPLEMENT_IDS.open,
    );

    const supplement = await getQuote(MOCK_SUPPLEMENT_IDS.open);
    expect(supplement.supplement?.kind).toBe("SUPPLEMENT");
    expect(supplement.supplement?.amendsOrderNumber).toBe(MOCK_SUPPLEMENTED_ORDER.orderNumber);
    const accepted = await acceptQuote({ quoteId: supplement.id, version: supplement.version });
    expect(accepted.status).toBe("CONVERTED");

    const after = await getMyOrderContract(MOCK_SUPPLEMENTED_ORDER.orderId);
    expect(after?.openSupplement ?? null).toBeNull();
    expect(after?.status).toBe("CHANGES_REQUESTED");
    expect(after?.revisingFor?.supplementNumber).toBe("QT-20260905-9001-BS1");
    const order = await getOrder(MOCK_SUPPLEMENTED_ORDER.orderId);
    expect(order.openSupplement ?? null).toBeNull();
    expect(order).toMatchObject({ status: "DRAFT", statusGroup: "CONTRACT_UPDATING" });
    expect(order.amendments?.at(-1)?.supplementNumber).toBe("QT-20260905-9001-BS1");
    const base = await getQuote(MOCK_QUOTE_IDS.converted);
    expect(base.supplement?.amendments.map((a) => a.supplementQuoteId)).toEqual([
      MOCK_SUPPLEMENT_IDS.open,
    ]);
  });

  it("filters the order list by status", async () => {
    const page = await getMyOrders({ page: 1, size: 50, statuses: ["DRAFT"] });
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((o) => o.statusGroup === "CONTRACT_UPDATING")).toBe(true);
    const needsAction = await getMyOrders({
      page: 1,
      size: 50,
      statuses: ["PENDING_CONTRACT", "PENDING_PAYMENT"],
    });
    expect(needsAction.items.some((o) => o.statusGroup === "CONTRACT_UPDATING")).toBe(false);
  });
});
