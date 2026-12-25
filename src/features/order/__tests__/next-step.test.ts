import { describe, expect, it } from "vitest";

import { beInstallment, beOrderInstallments } from "@/lib/installments/__tests__/fixtures";
import { orderInstallmentsDtoSchema } from "@/lib/installments/schemas";

import { contractDtoSchema } from "../contract-schemas";
import { orderNextStep, payLabel, payStanding } from "../next-step";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

const order = (status: string, statusGroup: string, over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({ ...beOrder, status, statusGroup, ...over });
const toSign = (over: Record<string, unknown> = {}) =>
  order("PENDING_CONTRACT", "AWAITING_CONTRACT", over);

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
    ...over,
  });

const SUPPLEMENT = {
  quoteId: "5a1e0000-0000-4000-8000-000000000009",
  quoteNumber: "QT-20260905-9001-BS1",
  status: "SENT",
  visibleToCustomer: true,
};

const owed = (over: Record<string, unknown> = {}) =>
  orderInstallmentsDtoSchema.parse(
    beOrderInstallments({
      installments: [
        beInstallment({
          status: "DUE",
          paidAmount: 0,
          outstanding: 152_100,
          dueDate: "2099-11-26",
          paidAt: undefined,
          ...over,
        }),
      ],
    }),
  ).installments[0]!;

const NONE = { payable: null };

describe("what an order asks of its customer next", () => {
  it("is the supplementary quote first, then the signature, and only then the money (§6.4)", () => {
    const due = owed();
    expect(
      orderNextStep(toSign({ openSupplement: SUPPLEMENT }), contract(), { payable: due }),
    ).toEqual({
      kind: "supplement",
      quoteId: SUPPLEMENT.quoteId,
    });
    expect(orderNextStep(toSign(), contract(), { payable: due })).toEqual({ kind: "sign" });
    expect(
      orderNextStep(order("PENDING_PAYMENT", "AWAITING_PAYMENT"), contract({ status: "SIGNED" }), {
        payable: due,
      }),
    ).toEqual({ kind: "pay", installment: due });
  });

  it.each([
    ["it is still being drawn up", { status: "DRAFT" }],
    ["the customer has signed", { status: "CUSTOMER_SIGNED" }],
    ["the BE does not let it be signed", { canSign: false }],
    ["goods are being added to it", { mergeAskPending: true }],
    ["a supplementary quote is being written", { supplementInPreparation: true }],
    [
      "one is open that the customer cannot see",
      { openSupplement: { ...SUPPLEMENT, visibleToCustomer: false } },
    ],
  ])("is no signature while %s", (_, over) => {
    expect(orderNextStep(toSign(), contract(over), NONE)).toBeNull();
  });

  it("is what is still owed, also once the order has ended, and nothing else then", () => {
    const fee = owed({ milestone: "CANCELLATION_FEE" });
    const cancelled = order("CANCELLED", "CANCELLED", { openSupplement: SUPPLEMENT });
    expect(orderNextStep(cancelled, contract(), { payable: fee })).toEqual({
      kind: "pay",
      installment: fee,
    });
    expect(orderNextStep(cancelled, contract(), NONE)).toBeNull();
  });

  it("asks for what is late first, then for what has the nearest day", () => {
    const shipping = order("SHIPPED", "SHIPPING");
    const delivery = { delivery: 2, day: "2026-12-24", by: "2026-12-28" };
    const sendBack = { id: "r-1", amount: "2 thùng", by: "2026-12-27" };
    const late = owed({ dueDate: "2026-12-01", overdue: true });
    expect(orderNextStep(shipping, null, { payable: late, delivery, sendBack })?.kind).toBe("pay");
    expect(orderNextStep(shipping, null, { payable: owed(), delivery, sendBack })).toEqual({
      kind: "sendBack",
      request: sendBack,
    });
    expect(orderNextStep(shipping, null, { payable: owed(), delivery })).toEqual({
      kind: "answer",
      delivery: 2,
      day: "2026-12-24",
    });
  });

  it("asks how the money goes back once the order is cancelled and nothing is owed", () => {
    const cancelled = order("CANCELLED", "CANCELLED");
    expect(orderNextStep(cancelled, null, { payable: null, payableId: "p-1" })).toEqual({
      kind: "choose",
      payableId: "p-1",
    });
  });

  it("does not lead to goods on their way where their sheet lies open already", () => {
    expect(
      orderNextStep(order("SHIPPED", "SHIPPING", { deliveryState: "IN_TRANSIT" }), null, NONE),
    ).toBeNull();
  });

  // Their sheet is the one that lies open by then.
  it.each([
    ["DELIVERED", "DELIVERED"],
    ["RETURN_REQUESTED", "RETURN_REQUESTED"],
    ["COMPLETED", "DELIVERED"],
    ["RETURNED", "RETURNED"],
  ])("does not lead to goods that have come: %s", (status, group) => {
    expect(
      orderNextStep(order(status, group, { deliveryState: "DELIVERED" }), null, NONE),
    ).toBeNull();
  });

  it.each([
    ["CONFIRMED", "CONFIRMED"],
    ["IN_PRODUCTION", "IN_PRODUCTION"],
    ["PACKED", "PREPARING"],
  ])("is nothing while the work is ours: %s", (status, group) => {
    expect(orderNextStep(order(status, group), contract({ status: "SIGNED" }), NONE)).toBeNull();
  });
});

describe("how a payment is asked for", () => {
  it("names the installment and its amount; the sentence above has its day", () => {
    expect(payLabel(owed())).toMatch(/^Thanh toán đợt 1: 152\.100\s₫$/);
    expect(payStanding(order("PENDING_PAYMENT", "AWAITING_PAYMENT"), owed())).toEqual({
      says: "Đơn được làm tiếp sau khi Quý khách trả đợt 1. Hạn 26/11/2099.",
    });
  });

  it("says that the day has passed, and since when", () => {
    const late = owed({ dueDate: "2026-11-26", overdue: true });
    expect(
      payStanding(order("SHIPPED", "SHIPPING"), late, new Date("2026-12-25T03:00:00Z")),
    ).toEqual({
      state: "Đợt 1 quá hạn thanh toán",
      says: "Hạn 26/11/2026, đã quá 29 ngày.",
    });
  });

  it("calls a fee by its name, never by its number (WF-02 FE-7)", () => {
    expect(
      payLabel(owed({ seq: 21, name: "Cancellation fee", milestone: "CANCELLATION_FEE" })),
    ).toMatch(/^Thanh toán phí hủy đơn: /);
  });
});
