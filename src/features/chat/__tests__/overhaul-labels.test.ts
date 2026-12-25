import { describe, expect, it } from "vitest";

import { STORE_ROUTES } from "@/constants";

import { productionStepOf, returnRequestMeta } from "../after-sales-labels";
import { afterSalesLinkOf } from "../after-sales-links";
import {
  MERGED_STATUS,
  conversationStatusMeta,
  conversationStatusOf,
  waitingOnText,
} from "../labels";
import { openConversationInputSchema } from "../open-conversation-input";
import { chatConversationDtoSchema, chatMessageDtoSchema } from "../schemas";

import { cardMessageJson, conversationJson } from "./fixtures";

const STATUSES = [
  "NEW",
  "QUEUED",
  "ASSIGNED",
  "ACTIVE",
  "WAITING_ON_CUSTOMER",
  "WAITING_ON_INTERNAL",
  "ESCALATED",
  "RESOLVED",
  "REOPENED",
  "AUTO_CLOSED",
  "CLOSED",
] as const;

describe("chat overhaul D1: the customer's status words", () => {
  it("words every status as the contract's customer column says", () => {
    expect(STATUSES.map((status) => conversationStatusMeta(status).label)).toEqual([
      "Đang tìm người phụ trách",
      "Chờ người phụ trách",
      "Chờ chúng tôi trả lời",
      "Đang trao đổi",
      "Chờ Quý khách trả lời",
      "Đang hỏi thêm để trả lời Quý khách",
      "Quản lý đang xem xét",
      "Đã giải quyết",
      "Đã mở lại, chờ chúng tôi trả lời",
      "Đã đóng vì chưa nhận được trả lời",
      "Đã đóng",
    ]);
  });

  it("never shows staff jargon or the delivery word 'Đã giao' to a customer", () => {
    for (const status of STATUSES) {
      const { label } = conversationStatusMeta(status);
      expect(label).not.toMatch(/Đã giao|nội bộ|chuyển cấp|Đang được xử lý|Sale|bạn/);
    }
  });

  it("never alarms the customer: no status is red, only their own turn is amber", () => {
    for (const status of STATUSES) {
      expect(conversationStatusMeta(status).tone).not.toBe("danger");
    }
    expect(conversationStatusMeta("ESCALATED").tone).toBe("info");
    expect(conversationStatusMeta("WAITING_ON_INTERNAL").tone).toBe("info");
    expect(conversationStatusMeta("QUEUED").tone).toBe("info");
    const amber = STATUSES.filter((status) => conversationStatusMeta(status).tone === "warning");
    expect(amber).toEqual(["WAITING_ON_CUSTOMER"]);
  });

  it("reads a merged conversation as merged, whatever its stored status", () => {
    expect(conversationStatusOf({ status: "CLOSED", mergedIntoId: "x" })).toBe(MERGED_STATUS);
    expect(MERGED_STATUS.label).toBe("Đã gộp vào cuộc trò chuyện khác");
    expect(conversationStatusOf({ status: "CLOSED", mergedIntoId: null }).label).toBe("Đã đóng");
  });

  it("words who the conversation waits on, and nothing for NONE or an unknown value", () => {
    expect(waitingOnText("SALES")).toBe("Chờ chúng tôi trả lời");
    expect(waitingOnText("CUSTOMER")).toBe("Chờ Quý khách trả lời");
    expect(waitingOnText("INTERNAL")).toBe("Đang hỏi thêm để trả lời Quý khách");
    expect(waitingOnText("SUPERVISOR")).toBe("Quản lý đang xem xét");
    expect(waitingOnText("NONE")).toBeNull();
    expect(waitingOnText(undefined)).toBeNull();
  });
});

describe("chat overhaul schemas", () => {
  it("a BE without the overhaul still parses, with an empty mergedFrom", () => {
    const parsed = chatConversationDtoSchema.parse(conversationJson());
    expect(parsed.mergedFrom).toEqual([]);
    expect(parsed.mergedIntoId).toBeUndefined();
  });

  it("reads general, waitingOn, mergedIntoId, mergedFrom and reused", () => {
    const parsed = chatConversationDtoSchema.parse(
      conversationJson({
        general: true,
        waitingOn: "SALES",
        mergedIntoId: "target",
        mergedFrom: [{ id: "src", subject: "Giá ly 16oz", lastSeq: 4 }],
        reused: true,
      }),
    );
    expect(parsed).toMatchObject({ general: true, waitingOn: "SALES", reused: true });
    expect(parsed.mergedFrom[0]).toMatchObject({ id: "src", subject: "Giá ly 16oz" });
  });

  it("accepts legacy fresh flags while preserving context validation", () => {
    expect(openConversationInputSchema.safeParse({ fresh: true }).success).toBe(true);
    expect(
      openConversationInputSchema.safeParse({ fresh: true, contextKind: "ORDER", contextId: "o-1" })
        .success,
    ).toBe(true);
    expect(openConversationInputSchema.safeParse({ contextKind: "ORDER" }).success).toBe(false);
  });
});

describe("D11.6 and after-sales helpers", () => {
  it("offers of an order only what its page can take: a cancellation, a return, or nothing", () => {
    const link = (status: string) => afterSalesLinkOf({ id: "o-1", status }, []);
    expect(link("CONFIRMED")).toMatchObject({
      label: "Yêu cầu hủy đơn",
      href: "/account/orders/o-1#order-help-heading",
    });
    expect(link("DELIVERED")).toMatchObject({
      label: "Yêu cầu trả hàng",
      href: STORE_ROUTES.account.orders.newReturn("o-1"),
    });
    for (const status of ["PACKED", "SHIPPED", "CANCELLED", "CLOSED"]) {
      expect(link(status)).toBeNull();
    }
    expect(afterSalesLinkOf(null, [])).toBeNull();
  });

  it("leads to the return already asked for instead of asking for another", () => {
    const paper = chatMessageDtoSchema.parse(
      cardMessageJson("RETURN_REQUEST", {
        orderId: "o-1",
        returnRequestId: "r-1",
        rmaNumber: "RMA-1",
        status: "AWAITING_RETURN",
      }),
    );
    expect(afterSalesLinkOf({ id: "o-1", status: "DELIVERED" }, [paper])).toMatchObject({
      label: "Xem yêu cầu trả hàng",
      number: "RMA-1",
    });
  });

  it("a resolved return with nothing refunded never reads 'Được hoàn tiền'", () => {
    expect(returnRequestMeta("RESOLVED", 0).label).not.toBe("Được hoàn tiền");
    expect(returnRequestMeta("RESOLVED", 150_000).label).toBe("Được hoàn tiền");
    expect(returnRequestMeta("SOMETHING_NEW", null).label).toBe("Đang cập nhật");
  });

  it("places the printing stepper, partly arrived on the last step still in progress", () => {
    expect(productionStepOf("ORDERED")).toEqual({ index: 0, done: false });
    expect(productionStepOf("PARTLY_ARRIVED")).toEqual({ index: 3, done: false });
    expect(productionStepOf("ARRIVED")).toEqual({ index: 3, done: true });
    expect(productionStepOf("STOPPED").index).toBe(-1);
  });
});
