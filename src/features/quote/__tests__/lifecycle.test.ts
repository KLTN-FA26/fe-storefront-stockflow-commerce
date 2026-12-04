import { describe, expect, it } from "vitest";

import {
  allowedQuoteActions,
  effectiveStatus,
  quoteListHint,
  quoteStatusHint,
  QUOTE_STATUS_META,
} from "../lifecycle";
import { QUOTE_STATUSES } from "../schemas";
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
    expect(QUOTE_STATUS_META.SENT.label).toBe("Chờ bạn phản hồi");
    expect(QUOTE_STATUS_META.CHANGES_REQUESTED.label).toBe("Đã yêu cầu sửa");
    expect(QUOTE_STATUS_META.ACCEPTED.label).toBe("Đã chấp nhận");
    expect(QUOTE_STATUS_META.EXPIRED.label).toBe("Hết hiệu lực");
    expect(QUOTE_STATUS_META.CANCELLED.label).toBe("Đã huỷ");
    expect(QUOTE_STATUS_META.CONVERTED.label).toBe("Đã tạo đơn");
    for (const status of QUOTE_STATUSES) expect(QUOTE_STATUS_META[status].label).not.toBe(status);
  });
});

describe("CONVERTED hint", () => {
  it("CONVERTED chưa có đơn: nhắc Sale đang lập hợp đồng", () => {
    expect(quoteStatusHint("CONVERTED", {})).toMatch(
      /Sale đang lập hợp đồng; bạn sẽ nhận hợp đồng để ký/,
    );
  });

  it("CONVERTED có đơn: nêu số đơn và trạng thái thật của đơn (sf-05)", () => {
    const convertedOrder = {
      orderId: "0c0e0000-0000-4000-8000-000000000001",
      orderNumber: "SO-20260910-900001",
      status: "COMPLETED",
      total: 1,
    };
    const hint = quoteStatusHint("CONVERTED", { convertedOrder });
    expect(hint).toMatch(/SO-20260910-900001/);
    expect(hint).toMatch(/“Hoàn tất”/);
    expect(hint).not.toMatch(/gửi hợp đồng/);
    expect(
      quoteStatusHint("CONVERTED", { convertedOrder: { ...convertedOrder, status: "SHIPPED" } }),
    ).toMatch(/“Đang giao hàng”/);
    expect(
      quoteStatusHint("CONVERTED", { convertedOrder: { ...convertedOrder, status: "NEW_ONE" } }),
    ).toMatch(/“Đang xử lý”/);
  });

  it("a list row names the order once the BE does, never promising a contract (sf-04)", () => {
    expect(quoteListHint("CONVERTED", { convertedOrderNumber: "SO-20260910-900001" })).toBe(
      "Đã tạo đơn SO-20260910-900001; theo dõi hợp đồng, thanh toán và giao hàng ở trang đơn.",
    );
    // Its order is still a draft: Sales are drawing the contract up.
    expect(quoteListHint("CONVERTED", {})).toMatch(/Sale đang lập hợp đồng/);
    expect(quoteListHint("SENT")).toBe(QUOTE_STATUS_META.SENT.hint);
    expect(
      quoteListHint("CONVERTED", {
        kind: "SUPPLEMENT",
        convertedOrderNumber: "SO-20260910-900001",
      }),
    ).toBe(
      "Đơn SO-20260910-900001 đã được sửa theo báo giá bổ sung này. Hợp đồng đang được soạn lại và sẽ gửi bạn ký lại.",
    );
  });

  it("a list row follows the order's real status when the BE sends it (BE PR #497)", () => {
    const row = { convertedOrderNumber: "SO-20260910-900001" };
    expect(quoteListHint("CONVERTED", { ...row, convertedOrderStatus: "PENDING_CONTRACT" })).toBe(
      "Đơn SO-20260910-900001 đang ở trạng thái “Chờ ký hợp đồng”.",
    );
    expect(quoteListHint("CONVERTED", { ...row, convertedOrderStatus: "SHIPPED" })).toMatch(
      /“Đang giao hàng”/,
    );
    // A status newer than this FE still reads as an order under way.
    expect(quoteListHint("CONVERTED", { ...row, convertedOrderStatus: "NEW_ONE" })).toMatch(
      /“Đang xử lý”/,
    );
    // Null (older BE): where to follow the order, as before.
    expect(quoteListHint("CONVERTED", { ...row, convertedOrderStatus: null })).toMatch(
      /^Đã tạo đơn SO-20260910-900001; theo dõi/,
    );
  });
});
