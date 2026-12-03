import { describe, expect, it } from "vitest";

import { productionStepOf, returnRequestMeta } from "../after-sales-labels";
import {
  MERGED_STATUS,
  conversationStatusMeta,
  conversationStatusOf,
  waitingOnText,
} from "../labels";
import { chatConversationDtoSchema } from "../schemas";
import { afterSalesLinksOf } from "../after-sales-links";
import { tooManyOpenDetailsSchema } from "../conversation-overhaul-schemas";
import { openConversationInputSchema } from "../open-conversation-input";
import { conversationJson } from "./fixtures";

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
      "Đang tìm Sale hỗ trợ",
      "Chờ Sale nhận",
      "Chờ Sale trả lời",
      "Đang trao đổi",
      "Chờ bạn phản hồi",
      "Sale đang hỏi bộ phận liên quan",
      "Quản lý đang xem xét",
      "Đã giải quyết",
      "Đã mở lại, chờ Sale trả lời",
      "Đã đóng (chưa nhận được phản hồi)",
      "Đã đóng",
    ]);
  });

  it("never shows staff jargon or the delivery word 'Đã giao' to a customer", () => {
    for (const status of STATUSES) {
      const { label } = conversationStatusMeta(status);
      expect(label).not.toMatch(/Đã giao|nội bộ|chuyển cấp|Đang được xử lý/);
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
    expect(waitingOnText("SALES")).toBe("Đang chờ Sale trả lời");
    expect(waitingOnText("INTERNAL")).toBe("Sale đang hỏi bộ phận liên quan");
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

  it("D2: fresh needs a subject of 3–120 characters and names no document", () => {
    expect(openConversationInputSchema.safeParse({ fresh: true }).success).toBe(false);
    expect(openConversationInputSchema.safeParse({ fresh: true, subject: "ab" }).success).toBe(
      false,
    );
    expect(
      openConversationInputSchema.safeParse({ fresh: true, subject: "x".repeat(121) }).success,
    ).toBe(false);
    expect(
      openConversationInputSchema.safeParse({
        fresh: true,
        subject: "Hỏi giá ly",
        contextKind: "ORDER",
        contextId: "o-1",
      }).success,
    ).toBe(false);
    expect(
      openConversationInputSchema.safeParse({ fresh: true, subject: "Hỏi giá ly" }).success,
    ).toBe(true);
    // Not fresh: no subject needed (the reuse of "Chat với Sale").
    expect(openConversationInputSchema.safeParse({}).success).toBe(true);
  });

  it("reads the cap's open conversation ids, an absent list as none", () => {
    expect(tooManyOpenDetailsSchema.parse({ openConversationIds: ["a", "b"] })).toEqual({
      openConversationIds: ["a", "b"],
    });
    expect(tooManyOpenDetailsSchema.parse({}).openConversationIds).toEqual([]);
  });
});

describe("D11.6 and after-sales helpers", () => {
  it("links each order the conversation is about to its help section, never a draft one", () => {
    expect(
      afterSalesLinksOf([
        { kind: "ORDER", refId: "o-1", label: "SO-1", status: "CONFIRMED" },
        { kind: "ORDER", refId: "o-2", label: "SO-2", status: "DRAFT" },
        { kind: "QUOTE", refId: "q-1", label: "BG-1", status: "SENT" },
      ]),
    ).toEqual([{ orderId: "o-1", label: "SO-1", href: "/account/orders/o-1#order-help-heading" }]);
  });

  it("a resolved return with nothing refunded never reads 'Đã hoàn tiền'", () => {
    expect(returnRequestMeta("RESOLVED", 0).label).not.toBe("Đã hoàn tiền");
    expect(returnRequestMeta("RESOLVED", 150_000).label).toBe("Đã hoàn tiền");
    expect(returnRequestMeta("SOMETHING_NEW", null).label).toBe("Đang cập nhật");
  });

  it("places the printing stepper, partly arrived on the last step still in progress", () => {
    expect(productionStepOf("ORDERED")).toEqual({ index: 0, done: false });
    expect(productionStepOf("PARTLY_ARRIVED")).toEqual({ index: 3, done: false });
    expect(productionStepOf("ARRIVED")).toEqual({ index: 3, done: true });
    expect(productionStepOf("STOPPED").index).toBe(-1);
  });
});
