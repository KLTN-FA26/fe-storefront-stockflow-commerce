import { describe, expect, it, vi } from "vitest";

import {
  contractStatusMeta,
  installmentStatusMeta as chatInstallmentStatusMeta,
  milestoneLabel,
  quoteStatusMeta,
} from "@/features/chat/labels";
import { CONTRACT_STATUS_META } from "@/features/order/contract-labels";
import { QUOTE_STATUS_META } from "@/features/quote/lifecycle";
import { INSTALLMENT_MILESTONE_LABEL, installmentStatusMeta } from "@/lib/installments";

import {
  CONTRACT_STATUS,
  DELIVERY_BATCH_STATE,
  INSTALLMENT_MILESTONE,
  INSTALLMENT_STATUS,
  QUOTE_STATUS,
  QUOTE_SUPPLEMENT_APPLIED_STATUS,
  deliveryBatchStateOf,
  installmentStatusOf,
  milestoneLabelOf,
  quoteStatusMetaOf,
  statusMetaOf,
} from "./status-map";

describe("one status map per domain (SF-UX-2)", () => {
  it("words the statuses that wait on the customer from their side", () => {
    expect(QUOTE_STATUS.SENT).toEqual({ label: "Chờ Quý khách trả lời", tone: "warning" });
    expect(CONTRACT_STATUS.SENT).toEqual({ label: "Chờ Quý khách ký", tone: "warning" });
  });

  it("gives the quote page and the chat card the same label and tone", () => {
    for (const status of Object.keys(QUOTE_STATUS) as (keyof typeof QUOTE_STATUS)[]) {
      if (status === "UNKNOWN") continue;
      const page = QUOTE_STATUS_META[status];
      expect(quoteStatusMeta(status)).toEqual({ label: page.label, tone: page.tone });
    }
  });

  it("gives the contract card and the chat card the same label and tone", () => {
    for (const status of ["SENT", "SIGNED", "COMPLETED", "CANCELLED"] as const) {
      expect(contractStatusMeta(status)).toEqual(CONTRACT_STATUS_META[status]);
    }
  });

  it("gives installments and milestones the same words on the page and in chat", () => {
    for (const status of ["NOT_DUE", "DUE", "PARTIALLY_PAID", "PAID", "CANCELLED"] as const) {
      expect(chatInstallmentStatusMeta(status, false)).toEqual(
        installmentStatusMeta({ status, overdue: false }),
      );
    }
    expect(chatInstallmentStatusMeta("DUE", true)).toEqual({ label: "Quá hạn", tone: "danger" });
    for (const milestone of ["ON_SIGNING", "BEFORE_DELIVERY", "AFTER_DELIVERY"] as const) {
      expect(milestoneLabel(milestone)).toBe(INSTALLMENT_MILESTONE_LABEL[milestone]);
    }
  });

  it("never calls a paid or cancelled installment overdue", () => {
    expect(installmentStatusOf("PAID", true)).toEqual(INSTALLMENT_STATUS.PAID);
    expect(installmentStatusOf("CANCELLED", true)).toEqual(INSTALLMENT_STATUS.CANCELLED);
    expect(installmentStatusOf("PARTIALLY_PAID", true).label).toBe("Quá hạn");
  });

  it("reads a due installment as waiting, and as due only in its last three days", () => {
    vi.useFakeTimers({ now: new Date("2026-12-23T03:00:00Z") });
    try {
      expect(installmentStatusOf("DUE", false, "2027-01-19").label).toBe("Chờ thanh toán");
      expect(installmentStatusOf("DUE", false, "2026-12-27").label).toBe("Chờ thanh toán");
      expect(installmentStatusOf("DUE", false, "2026-12-26").label).toBe("Đến hạn");
      expect(installmentStatusOf("DUE", false, null).label).toBe("Chờ thanh toán");
      expect(installmentStatusOf("NOT_DUE", false, "2026-12-24").label).toBe("Chưa đến hạn");
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back to neutral wording for a value newer than this FE", () => {
    expect(statusMetaOf(QUOTE_STATUS, "SOMETHING_NEW", "Báo giá")).toEqual({
      label: "Báo giá",
      tone: "neutral",
    });
    expect(milestoneLabelOf("SOMETHING_NEW")).toBe(INSTALLMENT_MILESTONE.UNKNOWN);
    expect(installmentStatusOf("SOMETHING_NEW", false).tone).toBe("neutral");
  });
});

describe("an accepted supplementary quote (flow audit §6)", () => {
  it("reads 'Đã áp dụng vào đơn' only for a CONVERTED supplement", () => {
    expect(QUOTE_SUPPLEMENT_APPLIED_STATUS).toEqual({
      label: "Đã áp dụng vào đơn",
      tone: "positive",
    });
    expect(quoteStatusMetaOf("CONVERTED", "SUPPLEMENT")).toBe(QUOTE_SUPPLEMENT_APPLIED_STATUS);
    expect(quoteStatusMetaOf("CONVERTED", "STANDARD")).toEqual(QUOTE_STATUS.CONVERTED);
    expect(quoteStatusMetaOf("CONVERTED")).toEqual(QUOTE_STATUS.CONVERTED);
    expect(quoteStatusMetaOf("SENT", "SUPPLEMENT")).toEqual(QUOTE_STATUS.SENT);
    expect(quoteStatusMetaOf("NEW_ONE", "SUPPLEMENT", "Báo giá")).toEqual({
      label: "Báo giá",
      tone: "neutral",
    });
  });
});

describe("trạng thái đợt giao và mốc phụ phí đổi địa điểm giao (E-SF1, E-SF3)", () => {
  // "Đang chuẩn bị hàng" is an order whose goods are being packed: those of a batch that waits are not there yet.
  it("nhãn đợt giao đúng như hợp đồng E-SF1", () => {
    expect(
      (["AWAITING_STOCK", "READY", "IN_DELIVERY", "DELIVERED", "CLOSED"] as const).map(
        (state) => DELIVERY_BATCH_STATE[state].label,
      ),
    ).toEqual(["Chờ hàng", "Sẵn sàng giao", "Đang giao", "Đã giao", "Đã đóng"]);
    expect(DELIVERY_BATCH_STATE.UNKNOWN.label).toBe("Đang cập nhật");
  });

  it("đợt trễ còn chờ giao chuyển tông cảnh báo; đợt đã giao hay đã đóng thì không", () => {
    expect(deliveryBatchStateOf("AWAITING_STOCK", true)).toEqual({
      label: "Chờ hàng",
      tone: "warning",
    });
    expect(deliveryBatchStateOf("DELIVERED", true)).toEqual(DELIVERY_BATCH_STATE.DELIVERED);
    expect(deliveryBatchStateOf("CLOSED", true)).toEqual(DELIVERY_BATCH_STATE.CLOSED);
    expect(deliveryBatchStateOf("READY", false)).toEqual(DELIVERY_BATCH_STATE.READY);
  });

  it("mốc ADDRESS_CHANGE_FEE đọc là Phụ phí đổi địa điểm giao, ở trang lẫn thẻ chat", () => {
    expect(INSTALLMENT_MILESTONE.ADDRESS_CHANGE_FEE).toBe("Phụ phí đổi địa điểm giao");
    expect(milestoneLabelOf("ADDRESS_CHANGE_FEE")).toBe("Phụ phí đổi địa điểm giao");
    expect(milestoneLabel("ADDRESS_CHANGE_FEE")).toBe("Phụ phí đổi địa điểm giao");
  });
});
