import { describe, expect, it } from "vitest";

import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { askNote, asksOf, supplementsBeforeSigning } from "../asks";
import { chatMessageDtoSchema } from "../schemas";

import { cardMessageJson, quotePayload } from "./fixtures";

const paper = (
  id: string,
  seq: number,
  kind: string,
  payload: Record<string, unknown>,
  card: Record<string, unknown> = {},
) =>
  chatMessageDtoSchema.parse(
    cardMessageJson(kind, payload, card, { id, seq, deal: { key: "deal-1", label: "QT-1" } }),
  );

const quote = (id: string, seq: number, overrides = {}, card = {}) =>
  paper(id, seq, "QUOTE", quotePayload(overrides), {
    customerActions: ["ACCEPT", "REQUEST_CHANGES"],
    ...card,
  });

const contract = (id: string, seq: number, status = "SENT") =>
  paper(id, seq, "CONTRACT", {
    contractId: "c-1",
    orderId: "o-1",
    number: "HD-1",
    status,
    totalAmount: 1000,
    currency: "VND",
  });

const transfer = (id: string, seq: number, overrides = {}) =>
  paper(id, seq, "PAYMENT_INFO", {
    installmentId: "part-1",
    orderId: "o-1",
    seq: 1,
    status: "DUE",
    amount: 1000,
    installmentAmount: 1000,
    transferContent: "HD-1",
    currency: "VND",
    ...overrides,
  });

describe("what the papers of a talk ask of the customer", () => {
  const shortfall = (id: string, seq: number, chooseDueOn: string) =>
    paper(id, seq, "DELIVERY_SHORTFALL", { ...RAW_SHORTFALL, chooseDueOn });

  it("puts overdue money first, then the nearest day, and what has no day last", () => {
    const asks = asksOf(
      [
        contract("c", 5),
        shortfall("later", 4, "2099-12-28"),
        shortfall("sooner", 3, "2099-12-26"),
        transfer("t", 2, { overdue: true, dueDate: "2026-12-01" }),
        transfer("t2", 1, { installmentId: "part-2", seq: 2, dueDate: "2099-12-27" }),
      ],
      {},
    );
    expect(asks.map(({ messageId }) => messageId)).toEqual(["t", "sooner", "t2", "later", "c"]);
    expect(asks[0]).toMatchObject({ state: "Quá hạn thanh toán", label: "Chuyển khoản đợt 1" });
    expect(asks[1]).toMatchObject({ state: "Chờ Quý khách trả lời", deal: "deal-1" });
    expect(asks.map(askNote).at(1)).toBe("hạn 26/12/2099");
    expect(asks.map(askNote).at(-1)).toBeNull();
  });

  it("has the contract wait behind a supplementary quote of the same deal", () => {
    const supplement = quote("s", 2, { kind: "SUPPLEMENT" });
    const talk = [contract("c", 1), supplement];
    expect(asksOf(talk, {}).map(({ state }) => state)).toEqual(["Chờ trả lời báo giá bổ sung"]);
    expect(supplementsBeforeSigning(talk)).toEqual({ c: { id: "s", seq: 2 } });
    expect(supplementsBeforeSigning([contract("c", 1), quote("q", 2)])).toEqual({});
  });

  it("asks for returned goods to be sent, by the day the request ends", () => {
    const back = paper("r", 1, "RETURN_REQUEST", {
      orderId: "o-1",
      returnRequestId: "r-1",
      status: "AWAITING_RETURN",
      returnDeadline: "2099-01-04",
    });
    expect(asksOf([back], {})).toMatchObject([
      { label: "Gửi hàng trả về kho", state: "Chờ gửi hàng về", due: "2099-01-04" },
    ]);
  });

  it("asks once for an installment that was asked for twice", () => {
    const asks = asksOf([transfer("first", 1), transfer("reminder", 2)], {});
    expect(asks.map(({ messageId, label }) => [messageId, label])).toEqual([
      ["reminder", "Chuyển khoản đợt 1"],
    ]);
  });

  it("asks for nothing that is done, out of date, or on its way to us", () => {
    expect(asksOf([quote("q", 1, { validUntil: "2020-01-01T00:00:00Z" })], {})).toEqual([]);
    expect(asksOf([quote("q", 1, {}, { state: "ACTED" })], {})).toEqual([]);
    expect(asksOf([transfer("t", 1, { status: "PAID", amount: 0 })], {})).toEqual([]);
    expect(asksOf([contract("c", 1)], { c: "2026-12-01T00:00:00Z" })).toEqual([]);
  });
});
