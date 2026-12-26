import { describe, expect, it } from "vitest";

import {
  allowedQuoteActions,
  effectiveStatus,
  quoteListHint,
  quoteSays,
  quoteStatusHint,
  QUOTE_STATUS_META,
} from "../lifecycle";
import { quoteDtoSchema, QUOTE_STATUSES } from "../schemas";
import { beSentQuote } from "./fixtures";

import type { QuoteLine } from "../types";

const sent = {
  status: "SENT" as const,
  validUntil: "2026-12-04T02:00:00Z",
  legacy: false,
  lines: [] as Pick<QuoteLine, "purchasability">[],
};
const before = new Date("2026-12-04T01:59:59Z");
const after = new Date("2026-12-04T02:00:00Z");

describe("TC-F03-03: a quote past its validity cannot be answered", () => {
  it("reads a SENT quote at or past validUntil as EXPIRED (BE Quote.statusAt)", () => {
    expect(effectiveStatus(sent, before)).toBe("SENT");
    expect(effectiveStatus(sent, after)).toBe("EXPIRED");
  });

  it("offers accept and change request only on a SENT quote still valid", () => {
    expect(allowedQuoteActions(sent, { canAnswer: true, now: before })).toEqual({
      accept: true,
      requestChanges: true,
    });
    expect(allowedQuoteActions(sent, { canAnswer: true, now: after }).accept).toBe(false);
  });

  it.each([
    "EXPIRED",
    "CANCELLED",
    "CONVERTED",
    "CHANGES_REQUESTED",
    "ACCEPTED",
    "UNKNOWN",
  ] as const)("keeps a %s quote read only", (status) => {
    expect(allowedQuoteActions({ ...sent, status }, { canAnswer: true, now: before })).toEqual({
      accept: false,
      requestChanges: false,
    });
  });

  it("offers nothing without sales-quotes:APPROVE, or on a legacy quote", () => {
    expect(allowedQuoteActions(sent, { canAnswer: false, now: before }).accept).toBe(false);
    expect(
      allowedQuoteActions({ ...sent, legacy: true }, { canAnswer: true, now: before }).accept,
    ).toBe(false);
  });
});

describe("WF-02 FE-1: a line that can no longer be bought", () => {
  const withLines = (...purchasability: QuoteLine["purchasability"][]) => ({
    ...sent,
    lines: purchasability.map((value) => ({ purchasability: value })),
  });

  it.each([
    "PRODUCT_INACTIVE",
    "PRODUCT_DISCONTINUED",
    "PRODUCT_NOT_APPROVED",
    "VARIANT_NOT_ACTIVE",
    "SOURCE_VARIANT_NOT_ACTIVE",
  ] as const)("blocks accepting but keeps the change request open when a line is %s", (verdict) => {
    expect(
      allowedQuoteActions(withLines("PURCHASABLE", verdict), { canAnswer: true, now: before }),
    ).toEqual({ accept: false, requestChanges: true });
  });

  it("accepts when every line is PURCHASABLE, or has no verdict (a legacy line, an older BE)", () => {
    expect(
      allowedQuoteActions(withLines("PURCHASABLE", null, undefined), {
        canAnswer: true,
        now: before,
      }),
    ).toEqual({ accept: true, requestChanges: true });
  });

  it("accepts a line whose verdict this FE does not know yet (owner decision 13: the BE still refuses)", () => {
    expect(
      allowedQuoteActions(withLines("PURCHASABLE", "UNKNOWN"), { canAnswer: true, now: before }),
    ).toEqual({ accept: true, requestChanges: true });
  });

  it("still offers nothing once the quote is past its validity", () => {
    expect(
      allowedQuoteActions(withLines("PRODUCT_DISCONTINUED"), { canAnswer: true, now: after }),
    ).toEqual({ accept: false, requestChanges: false });
  });
});

describe("status labels", () => {
  it("names every BE status in Vietnamese", () => {
    expect(QUOTE_STATUS_META.SENT.label).toBe("Chờ Quý khách trả lời");
    expect(QUOTE_STATUS_META.CHANGES_REQUESTED.label).toBe("Đã yêu cầu sửa");
    expect(QUOTE_STATUS_META.ACCEPTED.label).toBe("Đã chấp nhận");
    expect(QUOTE_STATUS_META.EXPIRED.label).toBe("Hết hiệu lực");
    expect(QUOTE_STATUS_META.CANCELLED.label).toBe("Đã hủy");
    expect(QUOTE_STATUS_META.CONVERTED.label).toBe("Đã tạo đơn");
    for (const status of QUOTE_STATUSES) expect(QUOTE_STATUS_META[status].label).not.toBe(status);
  });
});

describe("CONVERTED hint", () => {
  it("CONVERTED chưa có đơn: nhắc chúng tôi đang lập hợp đồng", () => {
    expect(quoteStatusHint("CONVERTED", {})).toMatch(
      /Chúng tôi đang lập hợp đồng\. Quý khách sẽ nhận hợp đồng để ký/,
    );
  });

  it("CONVERTED có đơn: nói trạng thái thật của đơn (sf-05)", () => {
    const convertedOrder = {
      orderId: "0c0e0000-0000-4000-8000-000000000001",
      orderNumber: "SO-20260910-900001",
      status: "COMPLETED",
      total: 1,
    };
    const hintAt = (status: string) =>
      quoteStatusHint("CONVERTED", { convertedOrder: { ...convertedOrder, status } });
    expect(hintAt("COMPLETED")).toBe("Đơn hoàn tất.");
    expect(hintAt("SHIPPED")).toBe("Đơn đang ở bước giao hàng.");
    // Not "đang giao hàng": the trip came back, and nothing is on the road.
    expect(hintAt("DELIVERY_FAILED")).toBe("Đơn đang ở bước giao hàng.");
    // A status newer than this FE still reads as an order under way.
    expect(hintAt("NEW_ONE")).toBe("Đơn đang xử lý.");
  });

  it("a list row follows the order's real status when the BE sends it, never promising a contract (sf-04)", () => {
    const row = { convertedOrderNumber: "SO-20260910-900001", validUntil: "2026-09-20T02:00:00Z" };
    const hintAt = (convertedOrderStatus: string | null) =>
      quoteListHint("CONVERTED", { ...row, convertedOrderStatus });
    expect(hintAt("PENDING_CONTRACT")).toBe("Đơn chờ ký hợp đồng");
    expect(hintAt("SHIPPED")).toBe("Đơn đang ở bước giao hàng");
    expect(hintAt("NEW_ONE")).toBe("Đơn đang xử lý");
    // Null (older BE): where to follow the order.
    expect(hintAt(null)).toBe("Theo dõi ở trang đơn");
    // Its order is still a draft: the contract is being drawn up.
    expect(quoteListHint("CONVERTED", { validUntil: row.validUntil })).toMatch(/đang lập hợp đồng/);
    // Its state says it was applied, and the way to its order stands on the row.
    expect(quoteListHint("CONVERTED", { ...row, kind: "SUPPLEMENT" })).toBe("");
  });
});

describe("what a quote says of its time", () => {
  const quote = (over: Record<string, unknown> = {}) =>
    quoteDtoSchema.parse({ ...beSentQuote, validUntil: "2026-12-04T02:00:00Z", ...over });
  const now = new Date("2026-12-01T02:00:00Z");

  it("holds the price up to a day, with the days left", () => {
    expect(quoteSays("SENT", quote(), now)).toBe("Hiệu lực đến 04/12/2026 09:00 (còn 3 ngày).");
  });

  it("names the day it ran out, on the page and in the list", () => {
    expect(quoteSays("EXPIRED", quote(), now)).toMatch(/^Báo giá hết hạn ngày 04\/12\/2026\./);
    expect(quoteListHint("EXPIRED", { validUntil: "2026-12-04T02:00:00Z" })).toBe(
      "Hết hạn ngày 04/12/2026",
    );
  });

  it("promises no day while we are changing it ourselves", () => {
    const withdrawn = quote({ revising: true, revisionCause: "SALES_WITHDRAWN" });
    expect(quoteSays("SENT", withdrawn, now)).not.toMatch(/Hiệu lực đến/);
  });
});
