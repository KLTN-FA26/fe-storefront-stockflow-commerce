import { describe, expect, it } from "vitest";

import { latestDocumentTitle, latestStatusView } from "../latest-status";

const latest = (cardKind: string, status: string | null, number: string | null = "HD-1") => ({
  cardKind,
  status,
  number,
  messageId: "m-1",
  seq: 3,
  sentAt: "2026-12-03T02:00:00Z",
});

describe("the list row's latest status line (UX round 3 K6)", () => {
  it("names every BE card kind in words, then its number", () => {
    for (const [kind, words] of [
      ["QUOTE_REQUEST", "Yêu cầu báo giá"],
      ["QUOTE", "Báo giá"],
      ["CONTRACT", "Hợp đồng"],
      ["PAYMENT_INFO", "Thông tin chuyển khoản"],
      ["PAYMENT_REMINDER", "Nhắc thanh toán"],
      ["SAMPLE_APPROVAL", "Mẫu in"],
      ["INVOICE", "Hóa đơn"],
      ["ORDER_STATUS", "Đơn hàng"],
      ["PRODUCTION_PROGRESS", "Tiến độ sản xuất"],
      ["CANCELLATION_REQUEST", "Yêu cầu hủy đơn"],
      ["RETURN_REQUEST", "Yêu cầu trả hàng"],
      ["DELIVERY_FAILURE", "Giao hàng không thành công"],
    ] as const) {
      expect(latestStatusView(latest(kind, "OPEN"))?.title).toBe(`${words} HD-1`);
    }
  });

  it("reads the transfer card's status as an instalment's, never the line's own heading", () => {
    const view = latestStatusView(latest("PAYMENT_INFO", "DUE", "HD-20261102-000014-1"));
    expect(view).toEqual({
      title: "Thông tin chuyển khoản HD-20261102-000014-1",
      badge: { label: "Chờ thanh toán", tone: "info" },
    });
  });

  it("says the card waits on someone for a status or kind it has no word for", () => {
    expect(latestStatusView(latest("SOMETHING_NEW", "WHATEVER", null))).toEqual({
      title: "Chứng từ",
      badge: { label: "Đang chờ xử lý", tone: "warning" },
    });
    expect(latestStatusView(latest("CONTRACT", "SENT"))?.badge.label).toBe("Chờ bạn ký");
    expect(latestStatusView(latest("SAMPLE_APPROVAL", "WAITING"))?.badge.label).toBe(
      "Chờ bạn duyệt",
    );
  });

  it("shows no line without a card or without a status", () => {
    expect(latestStatusView(null)).toBeNull();
    expect(latestStatusView(undefined)).toBeNull();
    expect(latestStatusView(latest("PAYMENT_INFO", null))).toBeNull();
  });
});

describe("a project row's name: its newest document (owner review 2026-12-04)", () => {
  it("is the card's kind in words and its number, whatever its status", () => {
    expect(latestDocumentTitle(latest("CONTRACT", null, "HD-7"))).toBe("Hợp đồng HD-7");
    expect(latestDocumentTitle(latest("QUOTE", "SENT", "BG-2"))).toBe("Báo giá BG-2");
    expect(latestDocumentTitle(latest("SAMPLE_APPROVAL", "WAITING", null))).toBe("Mẫu in");
  });

  it("is none for no card or a kind the FE has no word for", () => {
    expect(latestDocumentTitle(null)).toBeNull();
    expect(latestDocumentTitle(undefined)).toBeNull();
    expect(latestDocumentTitle(latest("FUTURE", "OPEN"))).toBeNull();
  });
});
